"""Validated, versioned local catalog of ingredient identities."""

import json
import re
import unicodedata
from dataclasses import dataclass
from datetime import date
from pathlib import Path
from types import MappingProxyType
from typing import Literal, Mapping
from urllib.parse import urlsplit

from .parser import AdditiveCode, _CODE

_MAX_FILE_BYTES = 256 * 1024
_MAX_LOOKUP_LENGTH = 256
_CATALOG_PATH = Path(__file__).with_name("catalog_v1.json")
_ID = re.compile(r"[a-z][a-z0-9]*(?:_[a-z0-9]+)*")
_VERSION = re.compile(r"[1-9][0-9]*\.(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)")
_LANGUAGES = {"en", "te", "hi"}
_FUNCTIONS = {
    "acidity_regulator", "anticaking_agent", "antioxidant", "colour", "emulsifier",
    "flavour_enhancer", "preservative", "raising_agent", "stabilizer", "sweetener", "thickener",
}
_DASHES = str.maketrans({"‐": "-", "‑": "-", "–": "-"})


class CatalogValidationError(ValueError):
    """Catalog data fails the versioned schema or identity constraints."""


@dataclass(frozen=True)
class SourceReference:
    id: str
    publisher: str
    title: str
    url: str
    jurisdiction: str
    version_or_date: str
    locator: str
    evidence_limitations: str


@dataclass(frozen=True)
class CatalogCode:
    scheme: Literal["INS", "E"]
    number: str
    suffix: str | None = None


@dataclass(frozen=True)
class IngredientRecord:
    id: str
    canonical_name: str
    aliases: Mapping[str, tuple[str, ...]]
    codes: tuple[CatalogCode, ...]
    functional_categories: tuple[str, ...]
    sources: tuple[SourceReference, ...]


@dataclass(frozen=True)
class CatalogMatch:
    status: Literal["matched", "ambiguous", "unknown", "invalid"]
    matches: tuple[IngredientRecord, ...] = ()

    @property
    def record(self) -> IngredientRecord | None:
        return self.matches[0] if self.status == "matched" else None


@dataclass(frozen=True)
class IngredientCatalog:
    schema_version: int
    catalog_version: str
    reviewed_on: date
    records: tuple[IngredientRecord, ...]
    _names: Mapping[str, tuple[IngredientRecord, ...]]
    _codes: Mapping[CatalogCode, IngredientRecord]

    def lookup_name(self, query: str) -> CatalogMatch:
        if len(query) > _MAX_LOOKUP_LENGTH or not (key := _normalize_name(query)):
            return CatalogMatch("invalid")
        matches = self._names.get(key, ())
        if len(matches) > 1:
            return CatalogMatch("ambiguous", matches)
        return CatalogMatch("matched", matches) if matches else CatalogMatch("unknown")

    def spelling_hints(self, query: str) -> tuple[str, ...]:
        """One common Latin OCR confusion in a longer name, for manual review only."""
        key = _normalize_name(query)
        if not 6 <= len(key) <= 64 or not key.isascii() or not key.replace(" ", "").isalpha():
            return ()
        names = set()
        for printed, possible in (("rn", "m"), ("m", "rn"), ("l", "i"), ("i", "l")):
            for occurrence in re.finditer(printed, key):
                variant = key[:occurrence.start()] + possible + key[occurrence.end():]
                names.update(record.canonical_name for record in self._names.get(variant, ()))
        return tuple(sorted(names))

    def lookup_code(self, query: str | AdditiveCode) -> CatalogMatch:
        if isinstance(query, AdditiveCode):
            query = f"{query.system} {query.number}{query.suffix or ''}"
        code = _parse_code(query)
        if code is None:
            return CatalogMatch("invalid")
        record = self._codes.get(code)
        return CatalogMatch("matched", (record,)) if record else CatalogMatch("unknown")


def _normalize_name(text: str) -> str:
    return " ".join(unicodedata.normalize("NFKC", text).translate(_DASHES).casefold().split())


def _parse_code(text: str) -> CatalogCode | None:
    if len(text) > _MAX_LOOKUP_LENGTH:
        return None
    key = _normalize_name(text)
    if key.count("-") > 1:
        return None
    key = re.sub(r"\(\s*([ivxlcdm]+)\s*\)", r"(\1)", key)
    match = _CODE.fullmatch(key)
    if match is None:
        return None
    suffix = match["suffix"]
    return CatalogCode("INS" if match["system"] == "ins" else "E", match["number"],
                       suffix.strip() if suffix else None)


def _object(value: object, fields: set[str], path: str) -> dict[str, object]:
    if not isinstance(value, dict) or value.keys() != fields:
        raise CatalogValidationError(f"{path} has missing or unexpected fields")
    return value


def _text(value: object, path: str) -> str:
    if (
        not isinstance(value, str) or not value.strip() or len(value) > 1000
        or any(unicodedata.category(character) == "Cc" for character in value)
    ):
        raise CatalogValidationError(f"{path} must be non-empty text without control characters")
    return value


def _list(value: object, path: str, *, allow_empty: bool = False) -> list[object]:
    if not isinstance(value, list) or (not value and not allow_empty):
        raise CatalogValidationError(f"{path} must be a valid list")
    return value


def _texts(value: object, path: str, *, allow_empty: bool = False) -> tuple[str, ...]:
    items = tuple(_text(item, path) for item in _list(value, path, allow_empty=allow_empty))
    if len(set(items)) != len(items):
        raise CatalogValidationError(f"{path} contains duplicate entries")
    return items


def _identifier(value: object, path: str) -> str:
    identifier = _text(value, path)
    if not _ID.fullmatch(identifier):
        raise CatalogValidationError(f"{path} is not a valid identifier")
    return identifier


def _source(value: object, path: str) -> SourceReference:
    fields = (
        "id", "publisher", "title", "url", "jurisdiction", "version_or_date", "locator", "evidence_limitations",
    )
    data = _object(value, set(fields), path)
    source = SourceReference(*(_text(data[key], f"{path}.{key}") for key in fields))
    _identifier(source.id, f"{path}.id")
    try:
        url = urlsplit(source.url)
        if (
            url.scheme != "https" or not url.hostname or "." not in url.hostname or url.username is not None
            or url.port not in {None, 443} or any(character.isspace() for character in source.url)
        ):
            raise ValueError
    except ValueError as exc:
        raise CatalogValidationError(f"{path}.url must be a public HTTPS reference") from exc
    return source


def _record(value: object, sources: Mapping[str, SourceReference], path: str) -> IngredientRecord:
    data = _object(value, {"id", "canonical_name", "aliases", "codes", "functional_categories", "source_ids"}, path)
    identifier = _identifier(data["id"], f"{path}.id")
    canonical = _text(data["canonical_name"], f"{path}.canonical_name")
    aliases = _object(data["aliases"], _LANGUAGES, f"{path}.aliases")
    names = {language: _texts(items, f"{path}.aliases.{language}", allow_empty=True)
             for language, items in aliases.items()}
    for language, items in names.items():
        keys = [_normalize_name(item) for item in items]
        if len(set(keys)) != len(keys) or (language == "en" and _normalize_name(canonical) in keys):
            raise CatalogValidationError(f"{path}.aliases.{language} contains duplicate normalized names")
    all_names = (canonical, *(name for items in names.values() for name in items))
    if any(len(name) > _MAX_LOOKUP_LENGTH for name in all_names):
        raise CatalogValidationError(f"{path} contains a name longer than the lookup limit")
    codes: list[CatalogCode] = []
    for raw in _texts(data["codes"], f"{path}.codes", allow_empty=True):
        code = _parse_code(raw)
        if code is None or code in codes:
            raise CatalogValidationError(f"{path}.codes contains an invalid or duplicate code")
        codes.append(code)
    functions = _texts(data["functional_categories"], f"{path}.functional_categories", allow_empty=True)
    if set(functions) - _FUNCTIONS:
        raise CatalogValidationError(f"{path}.functional_categories contains an unknown category")
    refs = _texts(data["source_ids"], f"{path}.source_ids")
    if set(refs) - sources.keys():
        raise CatalogValidationError(f"{path}.source_ids contains an unknown reference")
    return IngredientRecord(identifier, canonical, MappingProxyType(names), tuple(codes), functions,
                            tuple(sources[ref] for ref in refs))


def _unique_pairs(pairs: list[tuple[str, object]]) -> dict[str, object]:
    result: dict[str, object] = {}
    for key, value in pairs:
        if key in result:
            raise CatalogValidationError(f"Duplicate JSON field: {key}")
        result[key] = value
    return result


def load_catalog(path: Path = _CATALOG_PATH) -> IngredientCatalog:
    """Load and validate the complete UTF-8 snapshot before exposing any lookups."""
    with path.open("rb") as handle:
        payload = handle.read(_MAX_FILE_BYTES + 1)
    if len(payload) > _MAX_FILE_BYTES:
        raise CatalogValidationError("Catalog exceeds the size limit")
    try:
        raw = json.loads(payload.decode("utf-8"), object_pairs_hook=_unique_pairs)
    except (UnicodeDecodeError, json.JSONDecodeError, RecursionError) as exc:
        raise CatalogValidationError("Catalog must contain valid UTF-8 JSON") from exc
    data = _object(raw, {"schema_version", "catalog_version", "reviewed_on", "sources", "records"}, "catalog")
    if type(data["schema_version"]) is not int or data["schema_version"] != 1:
        raise CatalogValidationError("Unsupported catalog schema version")
    version = _text(data["catalog_version"], "catalog_version")
    if not _VERSION.fullmatch(version):
        raise CatalogValidationError("Invalid catalog version")
    try:
        review_text = _text(data["reviewed_on"], "reviewed_on")
        reviewed = date.fromisoformat(review_text)
        if reviewed.isoformat() != review_text:
            raise ValueError
    except ValueError as exc:
        raise CatalogValidationError("reviewed_on must be an ISO calendar date") from exc

    sources: dict[str, SourceReference] = {}
    for index, value in enumerate(_list(data["sources"], "sources")):
        source = _source(value, f"sources[{index}]")
        if source.id in sources:
            raise CatalogValidationError(f"Duplicate source ID: {source.id}")
        sources[source.id] = source

    records: dict[str, IngredientRecord] = {}
    canonical_keys: set[str] = set()
    names: dict[str, list[IngredientRecord]] = {}
    codes: dict[CatalogCode, IngredientRecord] = {}
    for index, value in enumerate(_list(data["records"], "records")):
        record = _record(value, sources, f"records[{index}]")
        canonical_key = _normalize_name(record.canonical_name)
        if record.id in records or canonical_key in canonical_keys:
            raise CatalogValidationError(f"Duplicate ingredient ID or canonical name: {record.id}")
        records[record.id] = record
        canonical_keys.add(canonical_key)
        keys = dict.fromkeys([canonical_key, *(_normalize_name(alias) for group in record.aliases.values()
                                               for alias in group)])
        for key in keys:
            names.setdefault(key, []).append(record)
        for code in record.codes:
            if code in codes:
                raise CatalogValidationError(f"Duplicate additive code: {code.scheme} {code.number}{code.suffix or ''}")
            codes[code] = record
    return IngredientCatalog(
        1, version, reviewed, tuple(records.values()),
        MappingProxyType({key: tuple(matches) for key, matches in names.items()}), MappingProxyType(codes),
    )
