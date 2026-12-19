from decimal import Decimal

import pytest

from ingredients import parse_ingredients
from ingredients.parser import MAX_NESTING, MAX_TEXT_LENGTH


def warning_codes(result):
    return [warning.code for warning in result.warnings]


@pytest.mark.parametrize(
    ("text", "names"),
    [
        ("Ingredients: Rice, Lentils; Nutrition Facts: Energy 300 kcal", ["Rice", "Lentils"]),
        ("పదార్థాలు：బియ్యం，ఉప్పు\nపోషక విలువలు: శక్తి 100", ["బియ్యం", "ఉప్పు"]),
        ("सामग्री\r\nचावल, नमक\r\nएलर्जी की जानकारी: दूध", ["चावल", "नमक"]),
        ("Allergens: Milk\nIngredients: Rice, Salt. May contain soy", ["Rice", "Salt"]),
        ("Ingredients: चावल, ఉప్పు. Contains: milk", ["चावल", "ఉప్పు"]),
        ("Ingredients: Rice, Salt\nNutrition Facts\nEnergy: 300", ["Rice", "Salt"]),
        ("పదార్థాలు: బియ్యం, ఉప్పు. సోయా ఉండవచ్చు.", ["బియ్యం", "ఉప్పు"]),
        ("सामग्री: चावल, नमक। इसमें दूध हो सकता है।", ["चावल", "नमक"]),
    ],
)
def test_multilingual_sections_exclude_other_declarations(text, names):
    result = parse_ingredients(text)
    assert [ingredient.name for ingredient in result.ingredients] == names
    assert not result.warnings
    assert result.original_text == text
    for ingredient in result.ingredients:
        start, end = ingredient.span
        assert text[start:end] == ingredient.original_text


def test_nested_ingredients_percentages_and_additive_suffixes_keep_order():
    result = parse_ingredients(
        "Ingredients: मसाला (జీలకర్ర, blend (salt, sugar 2.5%)) 10%, "
        "raising agent INS 500(ii), colour e150d, stabilizer E-415"
    )
    spice, raising_agent, colour, stabilizer = result.ingredients
    assert not result.warnings
    assert spice.name == "मसाला"
    assert spice.percentages == (Decimal("10"),)
    cumin, blend = spice.children
    assert cumin.name == "జీలకర్ర"
    assert [child.name for child in blend.children] == ["salt", "sugar"]
    assert blend.children[1].percentages == (Decimal("2.5"),)
    assert not blend.percentages
    assert not raising_agent.children
    code, = raising_agent.additive_codes
    assert (code.system, code.number, code.suffix, code.original_text) == ("INS", "500", "(ii)", "INS 500(ii)")
    assert result.original_text[slice(*code.span)] == code.original_text
    assert colour.additive_codes[0].suffix == "d"
    assert stabilizer.additive_codes[0].number == "415"


def test_parenthetical_percentages_and_unicode_normalization():
    text = "Ingredients： Cafe\u0301 （१२,५％）, तेल (2%)"
    result = parse_ingredients(text)
    assert result.original_text == text
    assert result.normalized_text == "Ingredients: Café (१२,५%), तेल (2%)"
    first, second = result.ingredients
    assert (first.name, first.percentages, first.children) == ("Café", (Decimal("12.5"),), ())
    assert second.percentages == (Decimal("2"),)


def test_parenthesized_additive_code_belongs_to_outer_ingredient():
    result = parse_ingredients("Ingredients: raising agent (INS 500(ii)), salt")
    agent, _ = result.ingredients
    assert agent.additive_codes[0].original_text == "INS 500(ii)"
    assert not agent.children
    assert not result.warnings


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("", "empty_input"),
        (" \n\t", "empty_input"),
        ("Ingredients: ", "empty_ingredient_section"),
        ("Nutrition: Calories 300", "empty_ingredient_section"),
        ("Ingredients: " + "(" * (MAX_NESTING + 1) + "salt" + ")" * (MAX_NESTING + 1), "nesting_limit"),
    ],
)
def test_empty_or_structurally_uncertain_input_returns_no_ingredients(text, expected):
    result = parse_ingredients(text)
    assert not result.ingredients
    assert expected in warning_codes(result)


@pytest.mark.parametrize(("text", "names", "expected"), [
    ("Ingredients: flour (salt, sugar", ["flour", "salt", "sugar"], "unclosed_parenthesis"),
    ("Ingredients: flour), salt", ["flour", "salt"], "unmatched_closing_parenthesis"),
    ("Ingredients: flour) milk, salt", ["flour", "milk", "salt"], "unmatched_closing_parenthesis"),
    ("Ingredients: (flour, salt", ["flour", "salt"], "unclosed_parenthesis"),
    ("Ingredients: spices (chilli, [cumin), peanut", ["spices", "chilli", "cumin", "peanut"], "unmatched_closing_parenthesis"),
])
def test_a_bracket_without_a_partner_loses_no_ingredient(text, names, expected):
    result = parse_ingredients(text)
    assert [item.name for item in result.ingredients] == names
    assert expected in warning_codes(result)
    for item in result.ingredients:
        assert text[slice(*item.span)] == item.original_text


def test_the_roman_numeral_of_a_bare_code_is_not_an_ingredient():
    result = parse_ingredients("Ingredients: sugar, acidity regulators (330, 331(iii), stabilizer (466)")
    assert all(not item.children for item in result.ingredients)
    codes = [(code.number, code.suffix) for item in result.ingredients for code in item.additive_codes]
    assert codes == [("330", None), ("331", "(iii)"), ("466", None)]


def test_limits_and_valid_maximum_depth():
    rejected = parse_ingredients("x" * (MAX_TEXT_LENGTH + 1))
    assert warning_codes(rejected) == ["input_too_long"]
    assert rejected.original_text is None
    assert rejected.normalized_text is None
    assert parse_ingredients("x" * MAX_TEXT_LENGTH).ingredients
    nested = parse_ingredients("Ingredients: " + "mix (" * MAX_NESTING + "salt" + ")" * MAX_NESTING)
    assert nested.ingredients
    assert "nesting_limit" not in warning_codes(nested)


def test_unheaded_manual_text_and_ambiguous_tokens():
    result = parse_ingredients("బియ్యం, , तेल (refined), नमक 110%, water 1% 2%")
    assert [item.name for item in result.ingredients] == ["బియ్యం", "तेल", "नमक", "water"]
    assert warning_codes(result) == [
        "missing_ingredient_heading", "empty_ingredient",
        "invalid_percentage", "multiple_percentages",
    ]
    assert result.ingredients[2].percentages == ()


def test_multiple_sections_keep_first_with_warning():
    result = parse_ingredients("Ingredients: rice\nसामग्री: नमक")
    assert [item.name for item in result.ingredients] == ["rice"]
    assert warning_codes(result) == ["multiple_ingredient_sections"]


def test_does_not_infer_codes_or_percentages_from_plain_numbers():
    result = parse_ingredients("Ingredients: powder grade 500, XE123, E12345, INS 123abc, salt −3%")
    assert all(not item.additive_codes and not item.percentages for item in result.ingredients)
    assert warning_codes(result) == ["invalid_percentage"]


@pytest.mark.parametrize(("text", "names"), [
    ("Ingredients: Sugar, whey. No milk.", ["Sugar", "whey"]),
    ("Ingredients: Sugar, whey\nMilk-free", ["Sugar", "whey"]),
    ("Ingredients: Sugar, whey. No milk. No egg.", ["Sugar", "whey"]),
    ("Ingredients: Sugar, whey. Free from gluten", ["Sugar", "whey"]),
    ("Ingredients: Sugar, whey. Does not contain egg", ["Sugar", "whey"]),
    ("Ingredients: Sugar, whey\nపాలు లేదు", ["Sugar", "whey"]),
    ("सामग्री: चीनी, मट्ठा। दूध नहीं है।", ["चीनी", "मट्ठा"]),
    # Nothing printed after the claim is lost.
    ("Ingredients: Sugar, whey\nNo added colour\nPeanuts, salt", ["Sugar", "whey", "Peanuts", "salt"]),
    ("Ingredients: Sugar, whey\nGluten-free, peanuts", ["Sugar", "whey", "peanuts"]),
    ("Ingredients: Mix (whey. No milk), salt", ["Mix", "salt"]),
    # These are ingredients, not claims.
    ("Ingredients: Sugar,\ngluten-free oats, whey", ["Sugar", "gluten-free oats", "whey"]),
    ("Ingredients: Gluten-free oats, whey", ["Gluten-free oats", "whey"]),
])
def test_free_from_claim_after_the_list_does_not_swallow_an_ingredient(text, names):
    assert [item.name for item in parse_ingredients(text).ingredients] == names
