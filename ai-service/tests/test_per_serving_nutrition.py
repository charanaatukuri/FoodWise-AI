"""US-style panels, and per 100 g or 100 mL values calculated from one serving."""

from decimal import Decimal

import pytest

from analysis import analysis_payload, analyze_label
from nutrition import calculate_per_hundred, parse_nutrition

TWO_COLUMNS = """Nutrition Facts
2 servings per container
Serving size 1 cup (255g)
Per serving Per container
Calories 220 440
% DV* % DV*
Total Fat 5g 6% 10g 13%
Saturated Fat 2g 10% 4g 20%
Sodium 240mg 10% 480mg 21%
Total Sugars 7g 14g
Includes 4g Added Sugars 8% 8g 16%
Protein 9g 18g"""


def per_hundred(text):
    result = calculate_per_hundred(parse_nutrition(text))
    return result and {item.source.nutrient: item.value for item in result.values}


def test_two_column_panel_keeps_serving_and_container_apart():
    result = parse_nutrition(TWO_COLUMNS)
    assert not result.warnings
    found = {(row.nutrient, row.basis): row.amount.original_text for row in result.values}
    assert found[("fat", "per_serving")] == "5g" and found[("fat", "per_packet")] == "10g"
    assert found[("energy", "per_serving")] == "220" and found[("energy", "per_packet")] == "440"
    assert {row.kind for row in result.values} == {"nutrient"}
    for row in result.values:
        assert TWO_COLUMNS[slice(*row.amount.span)] == row.amount.original_text


def test_two_column_panel_uses_the_serving_column():
    values = per_hundred(TWO_COLUMNS)
    assert values["fat"].quantize(Decimal("0.01")) == Decimal("1.96")
    assert values["sugars"].quantize(Decimal("0.01")) == Decimal("2.75")
    assert values["sodium"].quantize(Decimal("0.0001")) == Decimal("0.0941")


@pytest.mark.parametrize("header", ["Per serving Per container", "Per container Per serving",
                                    "Per serving % DV* Per container % DV*", "Per serving | Per container"])
def test_column_order_follows_the_printed_header(header):
    row = "Total Fat | 5g | 10g" if "|" in header else "Total Fat 5g 6% 10g 13%"
    if header.startswith("Per container"):
        row = "Total Fat 10g 13% 5g 6%"
    assert per_hundred(f"Nutrition Facts\nServing size 50g\n{header}\n{row}") == {"fat": Decimal(10)}


def test_single_column_panel_keeps_its_daily_value():
    text = "Nutrition Facts\nServing size 2/3 cup (55g)\nAmount per serving\n% Daily Value*\nTotal Fat 11g 14%"
    assert [(row.kind, row.amount.original_text) for row in parse_nutrition(text).values] == [
        ("nutrient", "11g"), ("daily_value", "14%")]
    assert per_hundred(text) == {"fat": Decimal(20)}


@pytest.mark.parametrize("serving,basis,fat", [
    ("8 fl oz (240 mL)", "per_100_ml", "5"), ("1 cup (240g)", "per_100_g", "5"),
    ("30 g (about 2 biscuits)", "per_100_g", "40"), ("0.24 L", "per_100_ml", "5"),
])
def test_serving_printed_in_grams_or_millilitres(serving, basis, fat):
    result = calculate_per_hundred(parse_nutrition(f"Serving size {serving}\nPer serving\nFat 12 g"))
    assert (result.basis, result.values[0].value) == (basis, Decimal(fat))


@pytest.mark.parametrize("serving", [
    "", "Serving size 1 cup\n", "Serving size 2 biscuits\n", "Serving size 1 cup (2559)\n", "Serving size 0 g\n",
    "Serving size 1 cup (228g / 240mL)\n", "Serving size 20-30 g\n", "Serving size 30 g\nServing size 50 g\n",
    "Net weight 100 g\nServings per container 4\n",
])
def test_a_serving_weight_is_never_guessed(serving):
    assert per_hundred(f"{serving}Per serving\nFat 5 g") is None


def test_printed_per_100_values_and_packet_only_values_are_left_alone():
    assert per_hundred("Serving size 30 g\nPer 100 g | Per serving\nFat | 10 g | 3 g") is None
    assert per_hundred("Serving size 30 g\nPer container\nFat 10 g") is None


def test_unclear_columns_are_not_used():
    # One amount for two columns, and two amounts for one column.
    assert per_hundred("Serving size 50 g\nPer serving Per container\nFat 5g 6%") is None
    assert per_hundred("Serving size 50 g\nPer serving\nFat 5g 10g") is None


def test_rounding_range_is_reported():
    [value] = calculate_per_hundred(parse_nutrition("Serving size 1 g\nPer serving\nSugars 0 g")).values
    assert value.value == 0 and value.upper >= 50


def test_payload_carries_the_calculation_and_its_source():
    data = analysis_payload(analyze_label(TWO_COLUMNS), "en")["nutrition"]["data"]["per_100"]
    assert data["basis"] == "per_100_g" and data["serving_size"]["amount"]["original_text"] == "255g"
    assert all(item["source"]["basis"] == "per_serving" for item in data["values"])
    assert analysis_payload(analyze_label("Per 100 g\nFat 5 g"), "en")["nutrition"]["data"]["per_100"] is None
