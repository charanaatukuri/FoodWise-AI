"""Attach exact catalog identity evidence to parsed ingredient trees."""

from collections import Counter
from dataclasses import dataclass
from datetime import date
from typing import Literal

from .catalog import CatalogMatch, IngredientCatalog, IngredientRecord
from .parser import AdditiveCode, Ingredient, ParseResult, ParseWarning, _CODE, _normalize

IdentityStatus = Literal["confirmed", "ambiguous", "unknown", "conflict"]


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
) -> EnrichedIngredient:
    query = _name_query(ingredient)
    name_match = catalog.lookup_name(query) if query else None
    codes = tuple(CodeEvidence(code, catalog.lookup_code(code)) for code in ingredient.additive_codes)
    names = {record.id: record for record in name_match.matches} if name_match else {}
    coded = {record.id: record for item in codes for record in item.match.matches}
    candidates = tuple((names | coded).values())
    unresolved_codes = [item for item in codes if item.match.status != "matched"]
    for item in unresolved_codes:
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
    children = tuple(_enrich_node(child, catalog, warnings) for child in ingredient.children)
    hints = catalog.spelling_hints(query) if status == "unknown" and not codes else ()
    return EnrichedIngredient(ingredient, status, query, name_match, codes, candidates, children, hints)


def enrich_ingredients(parsed: ParseResult, catalog: IngredientCatalog) -> EnrichmentResult:
    """Enrich an existing parse without changing its text, tree or warnings."""
    warnings = list(parsed.warnings)
    ingredients = tuple(_enrich_node(node, catalog, warnings) for node in parsed.ingredients)
    return EnrichmentResult(
        parsed, catalog.catalog_version, catalog.schema_version, catalog.reviewed_on,
        ingredients, tuple(warnings),
    )
