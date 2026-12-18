"""Nutrition rows with the mistakes that photo text makes."""

import json
from pathlib import Path

import pytest

from nutrition import parse_nutrition

CARTON = json.loads((Path(__file__).parent / "fixtures" / "carton_nutrition_ocr.json").read_text(encoding="utf-8"))


def codes(result):
    return [warning.code for warning in result.warnings]


@pytest.mark.parametrize("header", ["", "Per 100 ml\n"])
def test_carton_lines(header):
    text = header + "\n".join(CARTON["lines"])
    result = parse_nutrition(text)
    assert [{"nutrient": row.nutrient, "value": str(row.amount.value), "unit": row.amount.original_unit,
             "needs_check": row.amount.needs_check} for row in result.values] == CARTON["expected"]
    assert codes(result).count("check_this_number") == 2
    # Only the header shows that the values are for 100 ml of a drink.
    assert codes(result).count("check_number_on_pack") == bool(header)
    for row in result.values:
        assert text[slice(*row.amount.span)] == row.amount.original_text
        assert text[slice(*row.name_span)] == row.original_name


@pytest.mark.parametrize("name,nutrient", [
    ("TOTALEAT", "fat"), ("T0TAL FAT", "fat"), ("TOTALFAT", "fat"), ("ADDEDSUGARS", "added_sugars"), ("| SODIUM", "sodium"),
    ("- Protien", "protein"), ("SATURATEDFAT", "saturated_fat"), ("TRANSFAT", "trans_fat"), ("Carbohydrale", "carbohydrates"),
])
def test_close_row_names(name, nutrient):
    [row] = parse_nutrition(f"Per 100 g\n{name} 2 g").values
    assert (row.nutrient, str(row.amount.value)) == (nutrient, "2")


@pytest.mark.parametrize("line", [
    "Unsaturated fat 2 g", "Polyunsaturated fat 2 g", "Potassium 2 mg", "Calcium 2 mg", "Iodine 2 mg", "Fit 2 g", "Sale 2 g",
    "Best before 12 months", "Total weight 20 g", "Vitamin 2 mg",
])
def test_other_rows_are_not_mistaken_for_nutrients(line):
    assert not parse_nutrition("Per 100 g\n" + line).values


def test_close_names_are_not_used_for_package_lines_or_ingredients():
    assert not parse_nutrition("Servingsize 30 g").package_measures
    assert not parse_nutrition("Ingredients:\nTOTALEAT 2 g").values


@pytest.mark.parametrize("line,value,unit,check", [
    ("Sugars 14.89", "14.8", "g", True), ("Sugars 14.89 g", "14.89", "g", False), ("Sugars (g) 14.89", "14.89", "g", False),
    ("Sugars 14.9", None, None, False), ("Sugars 149", None, None, False), ("Sugars 14.85", None, None, False),
])
def test_a_final_9_becomes_g_only_without_a_unit(line, value, unit, check):
    [row] = parse_nutrition("Per 100 g\n" + line).values
    assert (str(row.amount.value) if value else row.amount.value, row.amount.needs_check) == (value, check)
    assert value is None or row.amount.original_unit == unit


def test_stray_letters_after_two_columns():
    result = parse_nutrition("Per 100 ml | Per serving\nFat | 1 g t | 2 g q")
    assert [str(row.amount.value) for row in result.values] == ["1", "2"]


@pytest.mark.parametrize("text,warned", [
    ("Per 100 ml\nSodium 226 mg", True), ("Per 100 ml\nSodium 200 mg", False), ("Per 100 g\nSodium 900 mg", False),
    ("Per serving\nSodium 226 mg", False),
])
def test_high_sodium_in_a_drink_is_questioned_and_never_changed(text, warned):
    result = parse_nutrition(text)
    assert ("check_number_on_pack" in codes(result)) is warned
    assert str(result.values[0].amount.value) == text.split()[-2]
