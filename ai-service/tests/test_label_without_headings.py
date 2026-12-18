"""Labels whose photo text has no ingredient or nutrition heading."""

import json
from pathlib import Path

import pytest

from analysis import analyze_label
from ingredients import parse_ingredients
from nutrition import parse_nutrition

# A stand-in until the text from the real carton photo is added. See the note in the file.
CARTON = json.loads((Path(__file__).parent / "fixtures" / "carton_without_headings.json").read_text(encoding="utf-8"))
TEXT = "\n".join(CARTON["lines"])


def names(text):
    return [item.name for item in parse_ingredients(text).ingredients]


def codes(result):
    return {warning.code for warning in result.warnings}


def test_carton_has_nutrition_and_no_ingredients():
    result = analyze_label(TEXT, source="ocr")
    assert result.ingredients.data.ingredients == ()
    assert result.ingredients.status == "unavailable"
    assert "no_ingredient_list" in codes(result.ingredients.data)
    nutrition = result.nutrition.data
    assert [row.nutrient for row in nutrition.values] == CARTON["nutrients"]
    assert {row.basis for row in nutrition.values} == {"unknown"}
    assert "unknown_basis" in codes(nutrition)
    assert [measure.name for measure in nutrition.package_measures] == ["net_quantity"]


@pytest.mark.parametrize("line", CARTON["lines"])
def test_no_carton_line_joins_a_real_list(line):
    expected = ["Water", "sugar", "mango pulp"]
    assert names(f"Water, sugar, mango pulp (19%)\nMRP Rs 20\n{line}") == expected
    # Product names have no marker, so under a printed heading only marked lines can be left out.
    if line not in {"MANGO DRINK", "ENJOY CHILLED", "PLOT NO 12, INDUSTRIAL AREA,"}:
        tail = "\nEnergy 59 kcal"
        assert names(f"INGREDIENTS: Water, sugar, mango pulp (19%)\n{line}{tail}") == expected


@pytest.mark.parametrize("line", [
    "MFG LIC 12", "Manufactured by ABC Foods", "Marketed by ABC", "Address: Plot 4", "FSSAI 123", "Lic. No. 4", "Contact us",
    "Consumer cell", "Helpline 12", "Customer care", "Batch A1", "M.R.P. Rs 20", "USP Rs 0.13/ml", "Expiry 12/27",
    "BESTBEFORE 6 months", "Net Wt. 100 g", "NETQUANTITY 150 ml", "Based on 2,000 kcal", "help@example.com",
    "+91 98765 43210", "040-23456789", "Pune 411001", "Pune - 411 001", "150 ml", "1.5 L", "शुद्ध मात्रा 150 ml", "నికర పరిమాణం 150 ml",
])
def test_notices_are_never_ingredients(line):
    assert names(line) == []
    assert names(f"Ingredients: Sugar, salt\n{line}") == ["Sugar", "salt"]


def test_a_list_without_a_heading_is_still_read():
    text = "MANGO DRINK\nEnergy 59 kcal\nWater, sugar, mango pulp (19%),\nacidity regulator (INS 330)\nMRP Rs 20\nPlot 4, Village Khed, Pune"
    assert names(text) == ["Water", "sugar", "mango pulp", "acidity regulator INS 330"]
    assert "no_ingredient_list" not in codes(parse_ingredients(text))
    assert "overlapping_section_evidence" not in codes(analyze_label(text))


@pytest.mark.parametrize(("text", "expected"), [
    # A notice on the same line or between two lines never removes an ingredient.
    ("Ingredients: Wheat flour, milk MFG BY ABC", ["Wheat flour", "milk"]),
    ("Ingredients: Wheat flour,\nsugar, milk. MRP Rs 20", ["Wheat flour", "sugar", "milk"]),
    ("Ingredients: Water, sugar,\nMRP Rs 20\nmilk solids, salt", ["Water", "sugar", "milk solids", "salt"]),
    ("Ingredients: Water, sugar\nMfd by: ABC Foods\nPlot 4, Pune\nmilk solids, salt", ["Water", "sugar", "milk solids", "salt"]),
    # Wrapped percentages and recipe amounts are ingredients, not nutrition rows.
    ("Ingredients: Wheat flour,\nsalt 2%, sugar 3%", ["Wheat flour", "salt", "sugar"]),
    ("Ingredients: Wheat flour,\nsalt 2%", ["Wheat flour", "salt"]),
    ("Ingredients: Licorice, caretaker spice", ["Licorice", "caretaker spice"]),
    ("Ingredients: Salt (INS 500, INS 501), INS 330", ["Salt", "INS 330"]),
])
def test_real_ingredients_are_kept(text, expected):
    assert names(text) == expected


def test_spans_still_index_the_original_text():
    text = "Ingredients: Water, sugar,\nMRP Rs 20\nmilk solids, salt"
    for item in parse_ingredients(text).ingredients:
        assert text[slice(*item.span)] == item.original_text


def test_rows_after_the_ingredient_list_are_nutrition():
    text = "Ingredients: Water, sugar\nEnergy 59 kcal\nSugar 14 g"
    assert names(text) == ["Water", "sugar"]
    assert [(row.nutrient, row.basis) for row in parse_nutrition(text).values] == [("energy", "unknown"), ("sugars", "unknown")]


def test_a_printed_pack_size_is_not_a_column():
    assert [row.basis for row in parse_nutrition("150 ml\nEnergy 59 kcal").values] == ["unknown"]
    assert [row.basis for row in parse_nutrition("Per 100 ml\nEnergy 59 kcal").values] == ["per_100_ml"]
