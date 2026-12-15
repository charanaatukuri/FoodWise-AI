from decimal import Decimal

import pytest

from nutrition import Bound, ConsumptionQuantity, calculate_consumption, parse_nutrition


def calculate(text, quantity, unit):
    return calculate_consumption(parse_nutrition(text), ConsumptionQuantity(Decimal(quantity), unit))


@pytest.mark.parametrize(("text", "amount", "unit", "expected", "normalized_unit"), [
    ("Per packet\nProtein 8 g", "0.5", "packets", "4", "packets"),
    ("Per packet\nProtein 8 g", "2.5", "packets", "20", "packets"),
    ("Per serving\nProtein 3 g", "1.5", "servings", "4.5", "servings"),
    ("Per 100 g\nProtein 4 g", "0.075", "kg", "3", "g"),
    ("Per 100 mL\nSodium 40 mg", "0.25", "L", "0.100", "mL"),
    ("Net quantity 200 g\nPer packet\nProtein 8 g", "50", "g", "2", "g"),
    ("Net quantity 500 mL\nPer packet\nProtein 10 g", "125", "mL", "2.5", "mL"),
    ("Servings per packet 4\nPer packet\nProtein 12 g", "2", "servings", "6", "servings"),
    ("Net weight 100 g\nPer 100 g\nProtein 6 g", "2", "packets", "12", "packets"),
    ("Serving size 25 g\nPer serving\nProtein 2 g", "80", "g", "6.4", "g"),
    ("Serving size 25 g\nPer 100 g\nProtein 8 g", "2", "servings", "4", "servings"),
    ("Serving size 125 mL\nPer serving\nSodium 20 mg", "0.25", "L", "0.040", "mL"),
])
def test_modes_and_conversions(text, amount, unit, expected, normalized_unit):
    result = calculate(text, amount, unit)
    nutrient, = result.nutrients
    calculation = nutrient.calculations[nutrient.selected_calculation]
    assert (nutrient.status, nutrient.value) == ("value", Decimal(expected))
    assert result.normalized_unit == normalized_unit
    assert result.requested.amount == Decimal(amount)
    assert text[slice(*calculation.source.amount.span)] == calculation.source.amount.original_text
    assert calculation.formula


def test_consumed_amount_and_packet_evidence_are_separate():
    result = calculate("Net quantity 200 g\nPer packet\nProtein 8 g", "50", "g")
    assert result.normalized_amount == Decimal("50")
    assert result.whole_packet.nutrients[0].value == Decimal("8")
    calculation, = result.nutrients[0].calculations
    assert calculation.package_sources[0].amount.normalized_value == Decimal("200")
    assert calculation.multiplier == Decimal("0.25")


def test_direct_calculation_works_without_a_whole_packet_total():
    result = calculate("Per serving\nProtein 2 g", "3", "servings")
    assert result.whole_packet.nutrients[0].status == "unknown"
    assert result.nutrients[0].value == Decimal("6")
    assert not result.nutrients[0].calculations[0].package_sources


@pytest.mark.parametrize(("text", "amount", "unit"), [
    ("Net quantity 200 g\nNutrient | Per 100 g | Per packet\nProtein | 5 g | 20 g", "30", "g"),
    ("Net quantity 200 g\nNutrient | Per 100 g | Per packet\nProtein | 5 g | 20 g", "0", "packets"),
    ("Per serving\nProtein 5 g\nProtein 20 g", "2", "servings"),
    ("Per serving\nProtein 5 g\nProtein 20 g\nPer 100 g\nProtein 2 g", "100", "g"),
    ("Serving size 50 g\nPer serving\nProtein 5 g\nPer 100 g\nProtein 20 g", "0", "g"),
    ("Serving size 50 g\nPer serving\nProtein 5 g\nPer 100 g\nProtein 20 g", "0.5", "packets"),
])
def test_unresolved_conflicts_never_fall_back_to_a_numeric_total(text, amount, unit):
    result = calculate(text, amount, unit)
    item, = result.nutrients
    assert item.conflicted
    assert item.status == "unknown"
    assert item.value is None
    assert "conflicting_nutrition_values" in {warning.code for warning in result.warnings}


@pytest.mark.parametrize(("text", "unit"), [
    ("Per 100 g\nProtein 8 g", "mL"),
    ("Per 100 mL\nProtein 8 g", "g"),
    ("Net quantity 200 g\nServing size 100 mL\nServings per packet 2\nPer 100 mL\nProtein 8 g", "g"),
    ("Net quantity 200 mL\nServing size 100 g\nServings per packet 2\nPer 100 g\nProtein 8 g", "mL"),
    ("Nutrient | Per 100 g | Per serving\nProtein | 4 g\nPer 100 g\nFat trace", "g"),
])
def test_incompatible_or_ambiguous_evidence_is_not_converted(text, unit):
    result = calculate(text, "50", unit)
    assert all(item.status == "unknown" for item in result.nutrients)


@pytest.mark.parametrize(("quantity", "unit"), [
    ("-1", "g"), ("NaN", "servings"), ("sNaN", "g"), ("Infinity", "packets"),
    ("10001", "packets"), ("10001", "servings"), ("1001", "kg"), ("1001", "L"),
    ("1", "cup"), ("1", "g or mL"), ("1", ""), ("1E-5000", "g"),
])
def test_invalid_requests_raise_value_error(quantity, unit):
    with pytest.raises(ValueError):
        calculate("Per packet\nProtein 1 g", quantity, unit)


def test_requires_decimal_and_does_not_guess_units():
    parsed = parse_nutrition("Per packet\nProtein 1 g")
    with pytest.raises(ValueError):
        calculate_consumption(parsed, ConsumptionQuantity(1.0, "packets"))
    with pytest.raises(ValueError):
        calculate_consumption(parsed, ConsumptionQuantity(Decimal("1"), None))


def test_conflicting_packet_counts_block_unreconciled_serving_and_packet_values():
    result = calculate(
        "Net weight 100 g\nServing size 25 g\nServings per packet 2\n"
        "Nutrient | Per serving | Per packet\nProtein | 2 g | 8 g",
        "1", "servings",
    )
    assert result.nutrients[0].status == "unknown"
    assert "unresolved_basis_conflict" in {warning.code for warning in result.warnings}


@pytest.mark.parametrize("unit", ["packets", "servings", "g", "mL"])
def test_zero_consumption_without_converting_unknown_or_trace_values(unit):
    result = calculate("Per packet\nProtein <2 g\nFat trace\nSodium —", "0", unit)
    protein, fat, sodium = result.nutrients
    assert (protein.status, protein.value, protein.upper) == ("value", Decimal(0), None)
    assert protein.calculations[0].qualifier == "<"
    assert fat.status == sodium.status == "unknown"


def test_direct_and_indirect_inequalities_preserve_strictness():
    direct = calculate("Per 100 g\nProtein ≤4 g", "150", "g")
    assert direct.nutrients[0].upper == Bound(Decimal("6"), True)
    indirect = calculate("Net quantity 150 g\nPer packet\nProtein >4 g", "50", "g")
    nutrient, = indirect.nutrients
    assert nutrient.value is None
    assert nutrient.lower is not None and not nutrient.lower.inclusive
    assert Decimal("1.333333333333333333333333333") < nutrient.lower.value < Decimal("1.334")


def test_daily_values_are_never_in_consumed_results():
    result = calculate("Nutrient | Per serving | %DV\nSodium | 10 mg | 2%", "2", "servings")
    sodium, = result.nutrients
    assert sodium.value == Decimal("0.020")
    assert all(source.kind == "nutrient" for source in sodium.sources)
