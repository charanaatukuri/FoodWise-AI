"""Attach exact catalog identity evidence to parsed ingredient trees."""

import re
from collections import Counter
from dataclasses import dataclass
from datetime import date
from typing import Literal

from .catalog import CatalogMatch, IngredientCatalog, IngredientRecord
from .parser import AdditiveCode, Ingredient, ParseResult, ParseWarning, _CODE, _normalize
from .recognised import RecognisedEntry, RecognisedTier, strip_descriptors, suggest

IdentityStatus = Literal["confirmed", "recognised", "spelling", "ambiguous", "unknown", "conflict"]
# Enough for any real label. It bounds the work for a label full of unreadable words.
_MAX_SUGGESTIONS = 60


@dataclass(frozen=True)
class CodeEvidence:
    code: AdditiveCode
    match: CatalogMatch


@dataclass(frozen=True)
class EnrichedIngredient:
    ingredient: Ingredient
    status: IdentityStatus
    name_query: str
    name_match: CatalogMatch | None
    code_matches: tuple[CodeEvidence, ...]
    candidates: tuple[IngredientRecord, ...]
    children: tuple["EnrichedIngredient", ...]

    spelling_hints: tuple[str, ...] = ()
    # Tier 2 identity, set only for "recognised". It never carries health information.
    recognised: RecognisedEntry | None = None
    # A close spelling for the user to check, set only for "spelling".
    suggestion: str | None = None

    @property
    def record(self) -> IngredientRecord | None:
        """Expose a single identity only when supported by the catalog evidence."""
        return self.candidates[0] if self.status == "confirmed" else None


@dataclass(frozen=True)
class EnrichmentResult:
    parsed: ParseResult
    catalog_version: str
    catalog_schema_version: int
    catalog_reviewed_on: date
    ingredients: tuple[EnrichedIngredient, ...]
    warnings: tuple[ParseWarning, ...]


def _name_query(ingredient: Ingredient) -> str:
    """Remove only code tokens already identified on this node by the parser."""
    tokens = Counter(_normalize(code.original_text) for code in ingredient.additive_codes)
    if not tokens:
        return ingredient.name
    bare = [token for token in tokens if token[0].isdigit()]
    if bare:
        name = ingredient.name
        for token in bare:
            name = re.sub(rf"(?<!\w){re.escape(token)}(?!\w)", " ", name)
        return _normalize(re.sub(r"(?:\s(?:&|/|and|మరియు|और))+\s*$", "", _normalize(name))).strip(" :;/‐‑–—-").strip()
    fragments = []
    start = 0
    for match in _CODE.finditer(ingredient.name):
        token = match.group()
        if tokens[token] > 0:
            fragments.append(ingredient.name[start:match.start()])
            start = match.end()
            tokens[token] -= 1
    if start == 0:
        return ingredient.name
    fragments.append(ingredient.name[start:])
    # Label separators left at the edges are not part of the name lookup.
    return _normalize(" ".join(fragments)).strip(" :;/‐‑–—-").strip()


def _enrich_node(
    ingredient: Ingredient, catalog: IngredientCatalog, warnings: list[ParseWarning],
    tier: RecognisedTier | None, budget: list[int],
) -> EnrichedIngredient:
    query = _name_query(ingredient)
    name_match = catalog.lookup_name(query) if query else None
    if name_match and name_match.status == "unknown" and (plain := strip_descriptors(query)):
        name_match = catalog.lookup_name(plain)
    codes = tuple(CodeEvidence(code, catalog.lookup_code(code)) for code in ingredient.additive_codes)
    names = {record.id: record for record in name_match.matches} if name_match else {}
    coded = {record.id: record for item in codes for record in item.match.matches}
    candidates = tuple((names | coded).values())
    unresolved_codes = [item for item in codes if item.match.status != "matched"]
    # Tier 2 is asked only where the checked catalog has no answer.
    tier_codes = {item.code: tier.lookup_code(item.code) for item in unresolved_codes} if tier else {}
    for item in unresolved_codes:
        if tier_codes.get(item.code):
            continue
        warnings.append(ParseWarning("unresolved_additive_code", item.code.span))

    name_code_conflict = bool(names and coded.keys() - names.keys())
    code_conflict = len(coded) > 1
    if name_code_conflict:
        warnings.append(ParseWarning("name_code_conflict", ingredient.span))
    if code_conflict:
        warnings.append(ParseWarning("conflicting_additive_codes", ingredient.span))

    status: IdentityStatus
    if name_code_conflict or code_conflict:
        status = "conflict"
    elif len(candidates) > 1 or (candidates and unresolved_codes):
        status = "ambiguous"
    elif candidates:
        status = "confirmed"
    else:
        status = "unknown"
    entry = suggestion = None
    hints = catalog.spelling_hints(query) if status == "unknown" and not codes else ()
    if status == "unknown" and tier:
        named = tier.lookup_name(query) if query else None
        coded_entries = {item.id: item for item in tier_codes.values() if item}
        # A printed additive name must agree with the printed code.
        if len(coded_entries) > 1 or (coded_entries and named and named.code
                                      and not {_digits(named.code)} & {_digits(i.code) for i in coded_entries.values()}):
            status = "conflict"
            warnings.append(ParseWarning("name_code_conflict" if len(coded_entries) == 1 else "conflicting_additive_codes",
                                         ingredient.span))
        elif entry := next(iter(coded_entries.values()), None) or (named if not codes else None):
            status = "recognised"
        elif query and not codes and budget[0] > 0:
            budget[0] -= 1
            suggestion = suggest(query, catalog, tier) or (hints[0] if len(hints) == 1 else None)
            if suggestion:
                status = "spelling"
    children = tuple(_enrich_node(child, catalog, warnings, tier, budget) for child in ingredient.children)
    return EnrichedIngredient(ingredient, status, query, name_match, codes, candidates, children, hints, entry, suggestion)


def _digits(code: str) -> str:
    return re.match(r"[0-9]*", code).group()


def enrich_ingredients(
    parsed: ParseResult, catalog: IngredientCatalog, tier: RecognisedTier | None = None,
) -> EnrichmentResult:
    """Enrich an existing parse without changing its text, tree or warnings."""
    warnings = list(parsed.warnings)
    budget = [_MAX_SUGGESTIONS]
    ingredients = tuple(_enrich_node(node, catalog, warnings, tier, budget) for node in parsed.ingredients)
    return EnrichmentResult(
        parsed, catalog.catalog_version, catalog.schema_version, catalog.reviewed_on,
        ingredients, tuple(warnings),
    )
