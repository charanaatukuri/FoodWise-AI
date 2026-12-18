"""Compose existing parsers without interpreting label evidence as food safety."""

from collections.abc import Iterator, Mapping
from dataclasses import dataclass, fields, is_dataclass
from datetime import date
from decimal import Decimal
from typing import Generic, Literal, Never, TypeVar

from ingredients import (
    AllergenResult, CatalogValidationError, EnrichedIngredient, EnrichmentResult, IngredientCatalog,
    ParseResult, ParseWarning,
    enrich_ingredients, load_catalog, parse_allergen_declarations, parse_ingredients, recognised_tier,
)
from ingredients.parser import MAX_TEXT_LENGTH, _normalize
from nutrition import (
    ConsumptionQuantity, ConsumptionResult, NutrientTotal, NutritionResult, WholePacketResult,
    calculate_consumption, calculate_whole_packet, parse_nutrition,
)

AnalysisStatus = Literal["complete", "partial", "unavailable", "ambiguous"]
LabelSource = Literal["manual", "synthetic_fixture", "ocr"]
JsonValue = str | int | bool | None | list["JsonValue"] | dict[str, "JsonValue"]
T = TypeVar("T", covariant=True)
_TOTAL_CONFLICTS = {
    "conflicting_nutrition_values", "conflicting_package_measures", "conflicting_serving_counts",
    "unresolved_basis_conflict", "contradictory_package_unit",
}


@dataclass(frozen=True)
class AnalysisSection(Generic[T]):
    status: AnalysisStatus
    data: T | None


@dataclass(frozen=True)
class AnalysisResult:
    schema_version: Literal[1]
    status: AnalysisStatus
    source: LabelSource
    original_text: str | None
    normalized_text: str | None
    ingredients: AnalysisSection[EnrichmentResult | ParseResult]
    allergens: AnalysisSection[AllergenResult]
    nutrition: AnalysisSection[NutritionResult]
    whole_packet: AnalysisSection[WholePacketResult]
    consumption: AnalysisSection[ConsumptionResult] | None
    warnings: tuple[ParseWarning, ...]

    def to_dict(self) -> dict[str, JsonValue]:
        """Return JSON-ready data with Decimal values encoded as decimal strings."""
        return {field.name: _json_value(getattr(self, field.name)) for field in fields(self)}


def _json_value(value: object) -> JsonValue:
    if value is None or isinstance(value, (str, int, bool)):
        return value
    if isinstance(value, Decimal):
        if not value.is_finite():
            raise ValueError("Nonfinite decimals cannot be serialized as label quantities")
        return str(value)
    if isinstance(value, date):
        return value.isoformat()
    if is_dataclass(value) and not isinstance(value, type):
        return {field.name: _json_value(getattr(value, field.name)) for field in fields(value)}
    if isinstance(value, (tuple, list)):
        return [_json_value(item) for item in value]
    if isinstance(value, Mapping):
        return {key: _json_value(item) for key, item in value.items()}
    raise TypeError(f"Unsupported analysis value: {type(value).__name__}")


def _ingredient_nodes(nodes: tuple[EnrichedIngredient, ...]) -> Iterator[EnrichedIngredient]:
    for node in nodes:
        yield node
        yield from _ingredient_nodes(node.children)


def _ingredient_status(result: EnrichmentResult) -> AnalysisStatus:
    if not result.ingredients:
        return "unavailable"
    states = {node.status for node in _ingredient_nodes(result.ingredients)}
    if states & {"ambiguous", "conflict"}:
        return "ambiguous"
    return "partial" if states & {"unknown", "spelling"} or result.warnings else "complete"


def _allergen_status(result: AllergenResult) -> AnalysisStatus:
    if not result.statements:
        return "unavailable"
    if any(warning.code in {
        "ambiguous_allergen_statement", "ambiguous_allergen_alternatives", "conflicting_declarations",
    } for warning in result.warnings):
        return "ambiguous"
    return "partial" if any(warning.code == "empty_allergen_heading" for warning in result.warnings) else "complete"


def _nutrition_status(result: NutritionResult) -> AnalysisStatus:
    warning_codes = {warning.code for warning in result.warnings}
    if warning_codes & {"ambiguous_columns", "ambiguous_package_measure", "conflicting_values",
                        "contradictory_package_unit"}:
        return "ambiguous"
    amounts = [row.amount for row in result.values] + [item.amount for item in result.package_measures]
    if not any(amount.status in {"number", "trace"} for amount in amounts):
        return "unavailable"
    has_nutrient_quantity = any(row.kind == "nutrient" and row.amount.status == "number" for row in result.values)
    return "partial" if not has_nutrient_quantity or warning_codes or any(
        amount.status != "number" for amount in amounts
    ) else "complete"


def _totals_status(
    totals: tuple[NutrientTotal, ...], warnings: tuple[ParseWarning, ...],
) -> AnalysisStatus:
    if any(item.conflicted for item in totals) or any(warning.code in _TOTAL_CONFLICTS for warning in warnings):
        return "ambiguous"
    usable = sum(item.status != "unknown" for item in totals)
    if not usable:
        return "unavailable"
    return "complete" if usable == len(totals) else "partial"


def _overall_status(states: list[AnalysisStatus]) -> AnalysisStatus:
    if "ambiguous" in states:
        return "ambiguous"
    if all(state == "complete" for state in states):
        return "complete"
    return "partial" if any(state in {"complete", "partial"} for state in states) else "unavailable"


def analyze_label(
    text: str, *, source: LabelSource = "manual", consumption: ConsumptionQuantity | None = None,
    catalog: IngredientCatalog | None = None,
) -> AnalysisResult:
    """Analyze caller-supplied text. Input provenance is declared by the caller."""
    if source not in {"manual", "synthetic_fixture", "ocr"}:
        raise ValueError("Unsupported label source")
    if len(text) > MAX_TEXT_LENGTH or not text.strip():
        oversize = len(text) > MAX_TEXT_LENGTH
        missing: AnalysisSection[Never] = AnalysisSection("unavailable", None)
        warning = ParseWarning("input_too_long" if oversize else "empty_input", (0, len(text)))
        return AnalysisResult(
            1, "unavailable", source, None if oversize else text, None if oversize else "",
            missing, missing, missing, missing, missing if consumption is not None else None, (warning,),
        )

    parsed = parse_ingredients(text)
    warnings: list[ParseWarning] = []
    ingredients: EnrichmentResult | ParseResult = parsed
    try:
        catalog = catalog if catalog is not None else load_catalog()
    except (CatalogValidationError, OSError):
        warnings.append(ParseWarning("ingredient_catalog_unavailable", parsed.section_span or (0, 0)))
        ingredient_status: AnalysisStatus = "partial" if parsed.ingredients else "unavailable"
    else:
        ingredients = enrich_ingredients(parsed, catalog, recognised_tier())
        ingredient_status = _ingredient_status(ingredients)
    allergens = parse_allergen_declarations(text)
    nutrition = parse_nutrition(text)
    if parsed.ingredients and parsed.section_span is not None:
        start, end = parsed.section_span
        statement_spans = [statement.span for statement in allergens.statements]
        # Nutrition rows between ingredient lines are already left out of the list, so compare them item by item.
        nutrition_spans = [item.name_span for item in (*nutrition.values, *nutrition.package_measures)]
        if any(start < other_end and other_start < end for other_start, other_end in statement_spans) or any(
            node.span[0] < other_end and other_start < node.span[1]
            for node in parsed.ingredients for other_start, other_end in nutrition_spans
        ):
            ingredient_status = "ambiguous"
            warnings.append(ParseWarning("overlapping_section_evidence", parsed.section_span))

    consumed: AnalysisSection[ConsumptionResult] | None = None
    if consumption is not None:
        try:
            calculated = calculate_consumption(nutrition, consumption)
        except ValueError:
            warnings.append(ParseWarning("invalid_consumption_request", (0, 0)))
            consumed = AnalysisSection("unavailable", None)
            packet = calculate_whole_packet(nutrition)
        else:
            consumed = AnalysisSection(_totals_status(calculated.nutrients, calculated.warnings), calculated)
            packet = calculated.whole_packet
    else:
        packet = calculate_whole_packet(nutrition)

    allergy_status = _allergen_status(allergens)
    nutrition_status = _nutrition_status(nutrition)
    packet_status = _totals_status(packet.nutrients, packet.warnings)
    states = [ingredient_status, allergy_status, nutrition_status, packet_status]
    if consumed is not None:
        states.append(consumed.status)
    return AnalysisResult(
        1, _overall_status(states), source, text, parsed.normalized_text or _normalize(text),
        AnalysisSection(ingredient_status, ingredients), AnalysisSection(allergy_status, allergens),
        AnalysisSection(nutrition_status, nutrition), AnalysisSection(packet_status, packet),
        consumed, tuple(warnings),
    )
