"""Isolated ingredient label parsing."""

from .parser import AdditiveCode, Ingredient, ParseResult, ParseWarning, parse_ingredients
from .allergens import AllergenResult, AllergenStatement, parse_allergen_declarations
from .catalog import (
    CatalogCode, CatalogMatch, CatalogValidationError, IngredientCatalog, IngredientRecord,
    SourceReference, load_catalog,
)
from .recognised import RecognisedEntry, RecognisedTier, load_recognised, recognised_tier
from .enrichment import CodeEvidence, EnrichedIngredient, EnrichmentResult, enrich_ingredients

__all__ = [
    "AdditiveCode", "AllergenResult", "AllergenStatement", "CatalogCode", "CatalogMatch",
    "CatalogValidationError", "CodeEvidence", "EnrichedIngredient", "EnrichmentResult", "Ingredient",
    "IngredientCatalog", "IngredientRecord", "ParseResult", "ParseWarning", "RecognisedEntry", "RecognisedTier",
    "SourceReference",
    "enrich_ingredients", "load_catalog", "load_recognised", "parse_allergen_declarations", "parse_ingredients",
    "recognised_tier",
]
