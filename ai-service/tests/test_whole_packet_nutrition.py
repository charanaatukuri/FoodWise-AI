from dataclasses import replace
from decimal import Decimal

import pytest

from nutrition import Bound, calculate_whole_packet, parse_nutrition


def calculate(text):
    return calculate_whole_packet(parse_nutrition(text))


@pytest.mark.parametrize(("text", "value", "unit", "basis"), [
    ("Net weight: 250 g\nPer 100 g\nProtein 4 g", "10", "g", "per_100_g"),
    ("Net quantity: 0.75 L\nPer 100 mL\nEnergy 20 kJ", "150", "kJ", "per_100_ml"),
    ("Servings per packet: 3\nPer serving\nSodium 50 mg", "0.150", "g", "per_serving"),
    ("Net weight: 125 g\nServing size: 25 g\nPer serving\nProtein 3 g", "15", "g", "per_serving"),
    ("Net quantity: 1 L\nServing size: 250 mL\nPer serving\nFat 2 g", "8", "g", "per_serving"),
    ("Per packet\nProtein 5 g", "5", "g", "per_packet"),
    ("శుద్ధి\nనికర బరువు ౨౦౦ గ్రా\nప్రతి ౧౦౦ గ్రా\nప్రోటీన్ ౪ గ్రా", "8", "g", "per_100_g"),
    ("शुद्ध मात्रा ५०० मिलीलीटर\nप्रति १०० मिलीलीटर\nसोडियम ५० मिलीग्राम", "0.25", "g", "per_100_ml"),
])
def test_calculation_and_provenance(text, value, unit, basis):
    result = calculate(text)
    nutrient, = result.nutrients
    candidate = nutrient.calculations[nutrient.selected_calculation]
    assert (nutrient.status, nutrient.value, nutrient.unit) == ("value", Decimal(value), unit)
    assert candidate.source.basis == basis
    assert candidate.formula
    assert candidate.package_sources or basis == "per_packet"
    assert text[slice(*candidate.source.amount.span)] == candidate.source.amount.original_text


def test_declared_count_validated_with_explicit_quantities_and_rounding():
    result = calculate("Net weight: 100 g\nServing size: 33 g\nServings per packet: 3\nPer serving\nProtein 4 g")
    protein, = result.nutrients
    calculation, = protein.calculations
    assert protein.value == Decimal("12")
    assert calculation.multiplier == 3
    assert [measure.name for measure in calculation.package_sources] == [
        "servings_per_packet", "net_quantity", "serving_size",
    ]
    assert not result.warnings


@pytest.mark.parametrize(("text", "warning"), [
    ("Net weight: 150 g\nServing size: 25 g\nServings per packet: 4\nPer serving\nProtein 3 g",
     "conflicting_serving_counts"),
    ("Servings per packet: 2\nServings per packet: 3\nPer serving\nProtein 3 g",
     "conflicting_package_measures"),
    ("Net quantity: 100 g\nNet quantity: 200 g\nPer 100 g\nProtein 3 g",
     "conflicting_package_measures"),
    ("Net quantity: 100 g\nNet quantity: 100 mL\nPer 100 mL\nProtein 3 g",
     "conflicting_package_measures"),
    ("Net quantity: 200 mL\nServing size: 20 g\nPer serving\nProtein 3 g",
     "incompatible_serving_quantities"),
    ("Net quantity: 200 mL\nPer 100 g\nProtein 3 g", "unusable_nutrition_basis"),
    ("Per 100 g\nProtein 3 g", "unusable_nutrition_basis"),
    ("Serving size: 20 g\nPer serving\nProtein 3 g", "unusable_nutrition_basis"),
    ("Net quantity: 200 g\nProtein 3 g", "unusable_nutrition_basis"),
])
def test_conflicting_and_missing_scaling_evidence_remain_unknown(text, warning):
    result = calculate(text)
    nutrient, = result.nutrients
    assert nutrient.status == "unknown"
    assert nutrient.value is None
    assert warning in {item.code for item in result.warnings}


@pytest.mark.parametrize("quantity", ["0 g", "-1 g", "NaN g", "Infinity g", "<100 g", "100", "100 mg/mL"])
def test_rejects_invalid_packet_quantities(quantity):
    result = calculate(f"Net quantity: {quantity}\nPer 100 g\nProtein 2 g")
    assert result.nutrients[0].status == "unknown"
    assert "invalid_package_measure" in {item.code for item in result.warnings}


def test_nonfinite_typed_measure_rejected_before_arithmetic():
    parsed = parse_nutrition("Net quantity: 100 g\nPer 100 g\nProtein 2 g")
    measure, = parsed.package_measures
    measure = replace(measure, amount=replace(measure.amount, normalized_value=Decimal("sNaN")))
    result = calculate_whole_packet(replace(parsed, package_measures=(measure,)))
    assert result.nutrients[0].status == "unknown"
    assert "invalid_package_measure" in {item.code for item in result.warnings}


def test_rounded_cross_basis_values_agree_and_prefer_direct_declaration():
    result = calculate(
        "Net weight: 250 g\nServings per packet: 2\nNutrient | Per 100 g | Per serving | Per packet\n"
        "Protein | 3 g | 4 g | 8 g"
    )
    item, = result.nutrients
    assert item.value == Decimal("8")
    assert item.selected_calculation == 2
    assert len(item.calculations) == 3
    assert not result.warnings


def test_cross_basis_conflict_retains_candidates_but_has_no_selected_value():
    result = calculate("Net weight: 250 g\nNutrient | Per 100 g | Per packet\nProtein | 3.0 g | 11 g")
    item, = result.nutrients
    assert item.status == "unknown"
    assert [candidate.value for candidate in item.calculations] == [Decimal("7.5"), Decimal("11")]
    assert item.selected_calculation is None
    assert "conflicting_nutrition_values" in {item.code for item in result.warnings}


def test_same_basis_conflict_cannot_be_hidden_by_a_shared_rounded_package_size():
    result = calculate("Net weight: 1 g\nPer 100 g\nProtein 3 g\nProtein 6 g")
    assert result.nutrients[0].status == "unknown"
    assert "conflicting_nutrition_values" in {item.code for item in result.warnings}


@pytest.mark.parametrize(("qualifier", "lower", "upper"), [
    ("<", None, Bound(Decimal("0.010"), False)),
    ("≤", None, Bound(Decimal("0.010"), True)),
    (">", Bound(Decimal("0.010"), False), None),
    (">=", Bound(Decimal("0.010"), True), None),
])
def test_scales_inequalities_as_bounds(qualifier, lower, upper):
    result = calculate(f"Net quantity: 200 g\nPer 100 g\nSodium {qualifier}5 mg")
    nutrient, = result.nutrients
    assert (nutrient.status, nutrient.value, nutrient.lower, nutrient.upper) == ("bounded", None, lower, upper)
    assert nutrient.calculations[0].qualifier == qualifier


def test_bounds_intersect_without_inventing_an_exact_result():
    result = calculate(
        "Servings per packet: 2\nNutrient | Per serving | Per packet\n"
        "Protein | >1 g | ≤3 g"
    )
    nutrient, = result.nutrients
    assert (nutrient.status, nutrient.lower, nutrient.upper) == (
        "bounded", Bound(Decimal("2"), False), Bound(Decimal("3"), True),
    )
    assert nutrient.value is None


def test_rounded_number_on_excluded_bound_keeps_only_bound():
    result = calculate("Servings per packet: 2\nNutrient | Per serving | Per packet\nFat | <1 g | 2 g")
    nutrient, = result.nutrients
    assert nutrient.status == "bounded"
    assert nutrient.upper == Bound(Decimal("2"), False)
    assert "rounded_value_outside_bound" in {item.code for item in result.warnings}


def test_contradictory_bounds_are_unknown():
    result = calculate("Servings per packet: 2\nNutrient | Per serving | Per packet\nFat | <1 g | ≥2 g")
    assert result.nutrients[0].status == "unknown"
    assert "conflicting_nutrition_values" in {item.code for item in result.warnings}


def test_missing_trace_approximate_invalid_and_daily_values_never_become_totals():
    result = calculate(
        "Net quantity: 100 g\nNutrient | Per 100 g | %DV\n"
        "Protein | — | 5%\nFat | trace | 1%\nSodium | ~2 mg | 3%\nEnergy | 8 g | 2%"
    )
    assert [item.status for item in result.nutrients] == ["unknown"] * 4
    assert all(len(item.sources) == 1 and not item.calculations for item in result.nutrients)


def test_direct_packet_value_can_be_used_without_valid_independent_basis():
    result = calculate("Net quantity: 0 g\nNutrient | Per 100 g | Per packet\nProtein | 7 g | 8 g")
    assert result.nutrients[0].value == Decimal("8")
    assert "invalid_package_measure" in {item.code for item in result.warnings}
