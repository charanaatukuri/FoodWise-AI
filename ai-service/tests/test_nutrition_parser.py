from decimal import Decimal

import pytest

from ingredients.parser import MAX_TEXT_LENGTH
from nutrition import parse_nutrition


def test_multicolumn_table_preserves_nutrients_and_separate_daily_values():
    text = (
        "Nutrition Facts | Per 100 g | Per serving | %DV\n"
        "| Energy | 125 kcal | 100 kJ | 5% |\n"
        "| Protein (g) | 8 | 2 | 4 |\n"
        "| Sodium | 400 mg | 100 mg | — |"
    )
    result = parse_nutrition(text)
    assert not result.warnings
    assert result.original_text == text
    assert [(row.basis, row.kind, row.column) for row in result.values[:3]] == [
        ("per_100_g", "nutrient", 0), ("per_serving", "nutrient", 1),
        ("unknown", "daily_value", 2),
    ]
    assert [row.amount.normalized_value for row in result.values] == [
        Decimal("523.000"), Decimal("100"), Decimal("5"), Decimal("8"),
        Decimal("2"), Decimal("4"), Decimal("0.400"), Decimal("0.100"), None,
    ]
    for row in result.values:
        assert text[slice(*row.name_span)] == row.original_name
        assert text[slice(*row.amount.span)] == row.amount.original_text
        assert text[slice(*row.basis_span)] in {"Per 100 g", "Per serving", "%DV"}
    assert result.values[-1].amount.status == "missing"


@pytest.mark.parametrize(("text", "basis", "expected"), [
    (
        "పోషక విలువలు: ప్రతి ౧౦౦ గ్రా\nశక్తి ౧౦౦ కిలోకేలరీలు\n"
        "కార్బోహైడ్రేట్లు ౧౨ గ్రా\nచక్కెరలు ౭ గ్రా\nజోడించిన చక్కెరలు ౨ గ్రా\nపీచు ౧ గ్రా",
        "per_100_g", ["energy", "carbohydrates", "sugars", "added_sugars", "fibre"],
    ),
    (
        "पोषण संबंधी जानकारी (प्रति १०० मिलीलीटर)\nकुल वसा २ ग्राम\n"
        "संतृप्त वसा १ ग्राम\nट्रांस वसा ० ग्राम\nसोडियम ३० मिलीग्राम\nकोलेस्ट्रॉल १ मिलीग्राम",
        "per_100_ml", ["fat", "saturated_fat", "trans_fat", "sodium", "cholesterol"],
    ),
    ("Nutrition Information: Per packet\nProtein: 4 g", "per_packet", ["protein"]),
    ("పోషక సమాచారం: ప్రతి సర్వింగ్\nప్రోటీన్ २ గ్రా", "per_serving", ["protein"]),
    ("पोषण जानकारी: प्रति पैकेट\nप्रोटीन ४ ग्राम", "per_packet", ["protein"]),
])
def test_multilingual_nutrients_and_bases(text, basis, expected):
    result = parse_nutrition(text)
    assert not result.warnings
    assert [row.nutrient for row in result.values] == expected
    assert all(row.basis == basis and row.amount.status == "number" for row in result.values)


def test_package_measures_keep_mass_volume_and_counts_separate():
    result = parse_nutrition(
        "Serving size: 0.025 kg\nशुद्ध मात्रा: 1 लीटर\n"
        "ప్యాకెట్‌కు సర్వింగులు: 4\nपरोसने का आकार 25 ग्राम"
    )
    assert [entry.name for entry in result.package_measures] == [
        "serving_size", "net_quantity", "servings_per_packet", "serving_size",
    ]
    assert [(entry.amount.dimension, entry.amount.normalized_value) for entry in result.package_measures] == [
        ("mass", Decimal("25")), ("volume", Decimal("1000")),
        ("count", Decimal("4")), ("mass", Decimal("25")),
    ]
    assert not result.warnings


@pytest.mark.parametrize(("line", "status", "qualifier", "normalized"), [
    ("Sodium < 5 mg", "number", "<", Decimal("0.005")),
    ("Sodium ≤ 5 mg", "number", "≤", Decimal("0.005")),
    ("Sodium >= 5 µg", "number", ">=", Decimal("0.000005")),
    ("Sodium 0 mg", "number", None, Decimal("0")),
    ("Sodium 0,25 mg", "number", None, Decimal("0.00025")),
    ("Sodium 1,234 mg", "invalid", None, None),
    ("Sodium 1.2.3 mg", "invalid", None, None),
    ("Sodium -1 mg", "invalid", None, None),
    ("Sodium 1e3 mg", "invalid", None, None),
    ("Sodium 12 mL", "invalid", None, None),
    ("Sodium 12%", "invalid", None, None),
    ("Sodium 12", "invalid", None, None),
    ("Sodium trace", "trace", None, None),
    ("Sodium —", "missing", None, None),
    ("Sodium", "missing", None, None),
])
def test_value_states_and_exact_precision(line, status, qualifier, normalized):
    result = parse_nutrition("Per 100 g\n" + line)
    row, = result.values
    assert (row.amount.status, row.amount.qualifier, row.amount.normalized_value) == (
        status, qualifier, normalized,
    )


def test_ambiguous_rows_do_not_shift_values_or_reuse_unsupported_header():
    result = parse_nutrition(
        "Nutrient | Per 100 g | Per serving\n"
        "Protein | 5 g\nFat | | 1 g\n"
        "Per 50 g\nSodium 3 mg\n"
        "Per 100 g\n100 mL\nSodium 2 mg\n"
        "Per 100 g | Per 100 g\nSugars | 8 g | 9 g"
    )
    assert [(row.nutrient, row.basis, row.amount.status) for row in result.values] == [
        ("fat", "per_100_g", "missing"), ("fat", "per_serving", "number"),
    ]
    assert [warning.code for warning in result.warnings] == ["ambiguous_columns"] * 7


def test_tabs_and_trailing_empty_column_remain_positional():
    result = parse_nutrition("Nutrient\tPer 100 mL\tPer serving\nFat\t3 g\t")
    assert [(row.basis, row.amount.status) for row in result.values] == [
        ("per_100_ml", "number"), ("per_serving", "missing"),
    ]


def test_conflicts_keep_both_values_and_do_not_compare_different_bases():
    result = parse_nutrition(
        "Protein: 4 g\nPer 100 g\nProtein 5 g\nProtein 5000 mg\nProtein 6 g\n"
        "Per serving\nProtein 2 g\nNet quantity 100 g\nNet quantity 100 mL"
    )
    assert [row.basis for row in result.values] == ["unknown", "per_100_g", "per_100_g", "per_100_g", "per_serving"]
    assert [warning.code for warning in result.warnings] == [
        "unknown_basis", "conflicting_values", "conflicting_values",
    ]


@pytest.mark.parametrize("name", ["Salt", "ఉప్పు", "नमक"])
def test_printed_salt_stays_separate_from_sodium(name):
    result = parse_nutrition(f"Nutrition Facts: per 100 g\n{name} 1.2 g\nSodium 400 mg")
    assert [(row.nutrient, row.amount.normalized_value) for row in result.values] == [
        ("salt", Decimal("1.2")), ("sodium", Decimal("0.4")),
    ]


def test_salt_in_an_ingredient_list_is_not_a_nutrient():
    assert not parse_nutrition("Ingredients:\nSugar\nSalt\nSalt (2%)").values


def test_ignores_other_sections_but_keeps_package_measures():
    result = parse_nutrition(
        "Ingredients: flour\nProtein 3 g\nNet weight: 100 g\n"
        "Nutrition Facts: Amount per serving\nProtein 2 g\nAllergen information: milk\nProtein 7 g"
    )
    assert len(result.package_measures) == 1
    value, = result.values
    assert value.amount.value == Decimal("2")
    assert value.basis == "per_serving"


@pytest.mark.parametrize(("text", "warning"), [
    (" \t", "empty_input"),
    ("x" * (MAX_TEXT_LENGTH + 1), "input_too_long"),
    ("some text", "no_nutrition_values"),
])
def test_empty_oversized_and_unrecognized_inputs(text, warning):
    result = parse_nutrition(text)
    assert not result.values and not result.package_measures
    assert result.warnings[0].code == warning


def test_indian_packet_count_and_daily_value_column():
    result = parse_nutrition("No. of servings per pack: 4\nNutrition Information\n"
                             "Nutrient | Per 100 g | % RDA per serving\nAdded sugars | 2 g | 3%")
    assert result.package_measures[0].name == "servings_per_packet"
    assert [(v.nutrient, v.kind, v.basis) for v in result.values] == [
        ("added_sugars", "nutrient", "per_100_g"), ("added_sugars", "daily_value", "unknown")]
