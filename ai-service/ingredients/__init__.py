"""Isolated ingredient label parsing."""

from .parser import AdditiveCode, Ingredient, ParseResult, ParseWarning, parse_ingredients
from .allergens import AllergenResult, AllergenStatement, parse_allergen_declarations
from .catalog import (
    CatalogCode, CatalogMatch, CatalogValidationError, IngredientCatalog, IngredientRecord,
    SourceReference, load_catalog,
)
from .enrichment import CodeEvidence, EnrichedIngredient, EnrichmentResult, enrich_ingredients

__all__ = [
    "AdditiveCode", "AllergenResult", "AllergenStatement", "CatalogCode", "CatalogMatch",
    "CatalogValidationError", "CodeEvidence", "EnrichedIngredient", "EnrichmentResult", "Ingredient",
    "IngredientCatalog", "IngredientRecord", "ParseResult", "ParseWarning", "SourceReference",
    "enrich_ingredients", "load_catalog", "parse_allergen_declarations", "parse_ingredients",
]
