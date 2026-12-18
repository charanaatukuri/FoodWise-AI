"""Tier 2: ingredient names from Open Food Facts. Identity and category only, never health information."""

import json
import re
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from types import MappingProxyType
from typing import Iterator, Mapping

from .catalog import CatalogValidationError, IngredientCatalog, _normalize_name
from .parser import DESCRIPTORS, AdditiveCode

_MAX_FILE_BYTES = 5 * 1024 * 1024
_PATH = Path(__file__).with_name("off_taxonomy_v1.json")
_FIELDS = ["id", "names", "synonyms", "parent", "category", "code", "additive_classes", "allergens"]
_LETTERS = "abcdefghijklmnopqrstuvwxyz"
_MIN_SUGGESTED_LETTERS = 5
_DESCRIPTOR_WORDS = re.compile(rf"(?<!\w)(?:{DESCRIPTORS})(?!\w)", re.I)


@dataclass(frozen=True)
class RecognisedEntry:
    id: str
    names: Mapping[str, str]
    parent: str | None
    category: str
    code: str | None
    additive_classes: tuple[str, ...]
    allergens: tuple[str, ...]


@dataclass(frozen=True)
class RecognisedTier:
    attribution: str
    _names: Mapping[str, RecognisedEntry]
    _codes: Mapping[str, RecognisedEntry]

    def lookup_name(self, query: str) -> RecognisedEntry | None:
        """The exact name first, then without descriptors, then without a plural ending."""
        for key in name_forms(query):
            for form in (key, key.removesuffix("s"), key.removesuffix("es")):
                if entry := self._names.get(form):
                    return entry
        return None

    def lookup_code(self, code: AdditiveCode) -> RecognisedEntry | None:
        suffix = re.sub(r"[^a-z]", "", code.suffix or "")
        return self._codes.get(code.number + suffix) or self._codes.get(code.number)


def strip_descriptors(name: str) -> str:
    return " ".join(_DESCRIPTOR_WORDS.sub(" ", _normalize_name(name)).split())


def name_forms(query: str) -> tuple[str, ...]:
    return tuple(dict.fromkeys(key for key in (_normalize_name(query), strip_descriptors(query)) if key))


def _close(word: str) -> Iterator[str]:
    """Spellings one letter away: a missing, extra, wrong or swapped letter."""
    for index in range(len(word) + 1):
        head, tail = word[:index], word[index:]
        for letter in _LETTERS:
            yield head + letter + tail
            if tail:
                yield head + letter + tail[1:]
        if tail:
            yield head + tail[1:]
        if len(tail) > 1:
            yield head + tail[1] + tail[0] + tail[2:]


@lru_cache(maxsize=2048)
def _close_spellings(word: str) -> frozenset[str]:
    return frozenset(_close(word)) - {word}


def suggest(query: str, catalog: IngredientCatalog, tier: RecognisedTier) -> str | None:
    """One close Latin spelling, for the user to check. Two equally close identities give none."""
    for key in name_forms(query):
        # Digits are never guessed, and neither are names in scripts where one sign changes the word.
        if not 4 <= len(key) <= 60 or not key.isascii() or not key.replace(" ", "").isalpha():
            continue
        close = [word for word in _close_spellings(key) if sum(map(str.isalpha, word)) >= _MIN_SUGGESTED_LETTERS]
        for names in (catalog._names, tier._names):
            found = {}
            for word in sorted(word for word in close if word in names):
                match = names[word]
                found.setdefault(match[0].id if isinstance(match, tuple) else match.id, word)
            if len(found) == 1:
                return next(iter(found.values()))
            if found:
                return None
    return None


def load_recognised(path: Path = _PATH) -> RecognisedTier:
    with path.open("rb") as handle:
        payload = handle.read(_MAX_FILE_BYTES + 1)
    if len(payload) > _MAX_FILE_BYTES:
        raise CatalogValidationError("Recognised names exceed the size limit")
    try:
        data = json.loads(payload.decode("utf-8"))
        if data["schema_version"] != 1 or data["fields"] != _FIELDS:
            raise ValueError("unsupported schema")
        names: dict[str, RecognisedEntry] = {}
        codes: dict[str, RecognisedEntry] = {}
        synonyms = []
        for key, labels, others, parent, category, code, classes, allergens in data["entries"]:
            entry = RecognisedEntry(key, MappingProxyType(labels), parent, category, code, tuple(classes), tuple(allergens))
            for label in labels.values():
                names.setdefault(_normalize_name(label), entry)
            synonyms.append((entry, others))
            if code:
                codes[code] = entry
        for entry, others in synonyms:
            for label in others:
                names.setdefault(_normalize_name(label), entry)
        return RecognisedTier(data["attribution"], MappingProxyType(names), MappingProxyType(codes))
    except (ValueError, KeyError, TypeError, AttributeError, RecursionError) as exc:
        raise CatalogValidationError("Recognised names are not valid") from exc


@lru_cache(maxsize=1)
def recognised_tier() -> RecognisedTier | None:
    """The bundled names, read once. Without them the app falls back to the checked catalog."""
    try:
        return load_recognised()
    except (CatalogValidationError, OSError):
        return None
