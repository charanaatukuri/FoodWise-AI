import json
from decimal import Decimal, localcontext

import pytest

from analysis import analyze_label
from analysis import engine
from ingredients import load_catalog
from ingredients.parser import MAX_TEXT_LENGTH
from nutrition import ConsumptionQuantity


@pytest.mark.parametrize(("text", "identity", "allergen"), [
    (
        "Ingredients: Citric acid INS 330\nAllergens: milk\n"
        "Nutrition Facts | Per 100 g | %DV\nProtein | 4.25 g | 3%\nNet weight: 200 g",
        "citric_acid", "milk",
    ),
    (
        "పదార్థాలు: సిట్రిక్ ఆమ్లం\nఅలెర్జీ సమాచారం: పాలు\n"
        "పోషక విలువలు: ప్రతి ౧౦౦ గ్రా\nప్రోటీన్ ౪.౨౫ గ్రా\nనికర బరువు ౨౦౦ గ్రా",
        "citric_acid", "milk",
    ),
    (
        "सामग्री: सिट्रिक अम्ल\nएलर्जी सूचना: दूध\n"
        "पोषण जानकारी: प्रति १०० ग्राम\nप्रोटीन ४.२५ ग्राम\nशुद्ध मात्रा २०० ग्राम",
        "citric_acid", "milk",
    ),
])
def test_complete_multilingual_analysis(text, identity, allergen):
    result = analyze_label(text, consumption=ConsumptionQuantity(Decimal("0.5"), "packets"))
    assert result.status == "complete"
    assert result.schema_version == 1
    assert result.source == "manual"
    assert result.original_text == text
    assert result.ingredients.data.ingredients[0].record.id == identity
    assert result.allergens.data.statements[0].allergens == (allergen,)
    assert result.whole_packet.data.nutrients[0].value == Decimal("8.50")
    assert result.consumption.data.nutrients[0].value == Decimal("4.250")
    assert result.consumption.data.whole_packet is result.whole_packet.data


@pytest.mark.parametrize(("conjunction", "alternative"), [
    ("Contains milk and soy", "No milk or soy"),
    ("పాలు మరియు సోయా ఉంది", "పాలు లేదా సోయా లేదు"),
    ("दूध और सोया हैं", "दूध या सोया से मुक्त"),
])
def test_conjunction_and_alternative_absence_are_distinct(conjunction, alternative):
    result = analyze_label(f"{conjunction}\n{alternative}")
    assert result.allergens.status == "ambiguous"
    definite, uncertain = result.allergens.data.statements
    assert definite.allergens == ("milk", "soy")
    assert not definite.alternative_groups
    assert uncertain.kind == "absence_claim"
    assert not uncertain.allergens
    assert uncertain.alternative_groups[0].allergens == ("milk", "soy")
    assert uncertain.original_text == alternative
    assert "conflicting_declarations" not in {warning.code for warning in result.allergens.data.warnings}


def test_disputed_net_quantity_does_not_block_independent_custom_mass_calculation():
    result = analyze_label(
        "Nutrition Facts: Per 100 g\nProtein 4 g\nNet volume: 200 g\nNet quantity: 200 g",
        consumption=ConsumptionQuantity(Decimal("50"), "g"),
    )
    assert result.whole_packet.data.nutrients[0].value is None
    assert result.consumption.data.nutrients[0].value == Decimal("2")


@pytest.mark.parametrize("incorrect", ["200 kcal", "1,000 mL"])
def test_known_incorrect_units_block_package_scaling_even_with_another_net_quantity(incorrect):
    result = analyze_label(
        f"Nutrition Facts: Per 100 g\nProtein 4 g\nNet weight: {incorrect}\nNet quantity: 200 g",
        consumption=ConsumptionQuantity(Decimal("1"), "packets"),
    )
    assert any(warning.code == "contradictory_package_unit" for warning in result.nutrition.data.warnings)
    assert result.whole_packet.data.nutrients[0].value is None
    assert result.consumption.data.nutrients[0].value is None


def test_mixed_allergen_connectives_do_not_imply_definite_presence():
    result = analyze_label("Contains milk or soy and mystery powder")
    statement = result.allergens.data.statements[0]
    assert statement.allergens == ()
    assert statement.alternative_groups[0].allergens == ("milk", "soy")
    assert statement.alternative_groups[0].unresolved_terms == ("mystery powder",)


def test_json_precision_references_nested_evidence_formulas_bounds_and_provenance():
    text = (
        "Ingredients: zorbax mix (Citric acid 1.25%, baking soda)\nMay contain soy.\n"
        "Nutrition Facts | Per serving | %DV\nSodium | ≤0.250 mg | 2%\nServings per packet: 2"
    )
    catalog = load_catalog()
    result = analyze_label(
        text, source="synthetic_fixture",
        consumption=ConsumptionQuantity(Decimal("0.3333333333333333333333333333"), "servings"),
        catalog=catalog,
    )
    payload = json.loads(json.dumps(result.to_dict(), ensure_ascii=False, allow_nan=False))
    assert payload["source"] == "synthetic_fixture"
    assert payload["schema_version"] == 1
    assert payload["status"] == "partial"
    root = payload["ingredients"]["data"]["ingredients"][0]
    child = root["children"][0]
    start, end = child["ingredient"]["span"]
    assert text[start:end] == child["ingredient"]["original_text"] == "Citric acid 1.25%"
    assert child["ingredient"]["percentages"] == ["1.25"]
    assert child["candidates"][0]["sources"][0]["evidence_limitations"]
    assert payload["ingredients"]["data"]["catalog_reviewed_on"] == catalog.reviewed_on.isoformat()
    assert payload["allergens"]["data"]["statements"][0]["kind"] == "precautionary"
    assert payload["whole_packet"]["data"]["nutrients"][0]["upper"] == {"value": "0.000500", "inclusive": True}
    consumed = payload["consumption"]["data"]
    assert consumed["requested"]["amount"] == "0.3333333333333333333333333333"
    sodium = consumed["nutrients"][0]
    assert sodium["status"] == "bounded"
    assert sodium["value"] is None
    with localcontext() as context:
        context.prec = 60
        assert Decimal(sodium["upper"]["value"]) == Decimal("0.000250") * Decimal(consumed["requested"]["amount"])
    assert "consumed" in sodium["calculations"][0]["formula"]
    assert len(sodium["sources"]) == 1
    assert payload["nutrition"]["data"]["values"][1]["kind"] == "daily_value"


def test_partial_results_keep_other_sections_when_ingredients_are_malformed():
    result = analyze_label(
        "Ingredients: spice (broken\nAllergens: milk\n"
        "Nutrition Facts: per packet\nProtein 2 g",
        source="ocr",
    )
    assert result.source == "ocr"
    assert result.status == "partial"
    assert result.ingredients.status == "unavailable"
    assert "unclosed_parenthesis" in {item.code for item in result.ingredients.data.warnings}
    assert result.allergens.status == "complete"
    assert result.whole_packet.data.nutrients[0].value == Decimal("2")
    assert result.consumption is None


def test_partial_nutrition_does_not_remove_ingredients_or_allergens():
    result = analyze_label(
        "Ingredients: sodium bicarbonate\nAllergens: none\n"
        "Nutrition facts: per packet\nFat trace\nProtein 2 g\nSodium —"
    )
    assert result.status == "ambiguous"
    assert result.ingredients.status == "complete"
    assert result.allergens.status == "ambiguous"
    assert result.nutrition.status == result.whole_packet.status == "partial"
    assert [row.status for row in result.whole_packet.data.nutrients] == ["unknown", "value", "unknown"]


def test_independent_conflicts_and_usable_values_are_all_retained():
    result = analyze_label(
        "Ingredients: Citric acid INS 500(ii), soda ash\nContains milk. Milk-free.\n"
        "Nutrition Facts: per packet\nProtein 2 g\nProtein 5 g\nFat 1 g",
        consumption=ConsumptionQuantity(Decimal(2), "packets"),
    )
    assert result.status == "ambiguous"
    assert [section.status for section in (
        result.ingredients, result.allergens, result.nutrition, result.whole_packet, result.consumption,
    )] == ["ambiguous"] * 5
    assert result.ingredients.data.ingredients[0].record is None
    assert result.ingredients.data.ingredients[1].record.id == "sodium_carbonate"
    assert "conflicting_declarations" in {item.code for item in result.allergens.data.warnings}
    protein, fat = result.consumption.data.nutrients
    assert protein.conflicted and protein.value is None
    assert fat.value == Decimal(2)


def test_unknown_ingredients_are_not_inferred_as_allergens():
    result = analyze_label("Ingredients: milk drink blend, unknown spice")
    assert result.status == "partial"
    assert result.ingredients.status == "partial"
    assert [item.status for item in result.ingredients.data.ingredients] == ["unknown", "unknown"]
    assert result.allergens.status == "unavailable"
    assert not result.allergens.data.statements


def test_absence_claim_is_retained_as_a_claim():
    result = analyze_label("Ingredients: Citric acid.\nMilk-free.")
    assert result.allergens.data.statements[0].kind == "absence_claim"
    assert "overlapping_section_evidence" in {item.code for item in result.warnings}
    assert result.ingredients.status == "ambiguous"


def test_direct_consumption_without_packet_keeps_overall_partial():
    result = analyze_label(
        "Nutrition Facts: per 100 mL\nSodium 40 mg",
        consumption=ConsumptionQuantity(Decimal(250), "mL"),
    )
    assert result.status == "partial"
    assert result.whole_packet.status == "unavailable"
    assert result.consumption.status == "complete"
    assert result.consumption.data.nutrients[0].value == Decimal("0.100")


@pytest.mark.parametrize(("text", "code"), [
    (" \n\t", "empty_input"),
    ("x" * (MAX_TEXT_LENGTH + 1), "input_too_long"),
])
def test_empty_or_unbounded_input_returns_explicit_unavailability(text, code):
    result = analyze_label(text, consumption=ConsumptionQuantity(Decimal(1), "g"))
    assert result.status == "unavailable"
    assert result.warnings[0].code == code
    if code == "input_too_long":
        assert result.original_text is None
    assert result.consumption.status == "unavailable"
    assert result.ingredients.data is None


@pytest.mark.parametrize("amount", [Decimal("-1"), Decimal("NaN"), Decimal("10001")])
def test_invalid_optional_consumption_does_not_remove_packet_results(amount):
    result = analyze_label(
        "Ingredients: Citric acid\nAllergens: milk\nNutrition Facts: per packet\nProtein 2 g",
        consumption=ConsumptionQuantity(amount, "packets"),
    )
    assert result.status == "partial"
    assert result.whole_packet.status == "complete"
    assert result.consumption.status == "unavailable"
    assert result.consumption.data is None
    assert result.warnings[0].code == "invalid_consumption_request"
    json.dumps(result.to_dict(), allow_nan=False)


def test_invalid_source_is_rejected():
    with pytest.raises(ValueError, match="Unsupported label source"):
        analyze_label("Some text", source="camera")


def test_missing_catalog_preserves_unenriched_ingredients_and_other_sections(monkeypatch):
    def unavailable():
        raise FileNotFoundError

    monkeypatch.setattr(engine, "load_catalog", unavailable)
    result = analyze_label("Ingredients: citric acid\nNutrition Facts: per packet\nProtein 2 g")
    assert result.ingredients.status == "partial"
    assert result.ingredients.data.ingredients[0].name == "citric acid"
    assert result.whole_packet.data.nutrients[0].value == Decimal("2")
    assert result.warnings[0].code == "ingredient_catalog_unavailable"
