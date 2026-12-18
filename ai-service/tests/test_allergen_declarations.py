import pytest

from ingredients import parse_allergen_declarations
from ingredients.parser import MAX_TEXT_LENGTH


@pytest.mark.parametrize(("text", "kind", "allergens"), [
    ("Contains: Milk, Eggs.", "explicit", ("milk", "egg")),
    ("అలెర్జీ సమాచారం： పాలు మరియు గుడ్లు", "explicit", ("milk", "egg")),
    ("एलर्जी सूचना:\r\nदूध और अंडे", "explicit", ("milk", "egg")),
    ("పాలు కలిగి ఉంది", "explicit", ("milk",)),
    ("दूध शामिल हैं।", "explicit", ("milk",)),
    ("May contain traces of soy and peanuts", "precautionary", ("soy", "peanut")),
    ("సోయా ఉండవచ్చు", "precautionary", ("soy",)),
    ("मूँगफली हो सकती है", "precautionary", ("peanut",)),
    ("सोया और मूँगफली हो सकते हैं।", "precautionary", ("soy", "peanut")),
    ("Manufactured in the same facility that also handles wheat", "shared_facility", ("wheat",)),
    ("గోధుమ ప్రాసెస్ చేసే సదుపాయంలో తయారు చేయబడింది", "shared_facility", ("wheat",)),
    ("गेहूँ संसाधित करने वाली सुविधा में निर्मित", "shared_facility", ("wheat",)),
    ("Does not contain wheat", "absence_claim", ("wheat",)),
    ("Gluten-free", "absence_claim", ("gluten",)),
    ("పాలు లేదు", "absence_claim", ("milk",)),
    ("दूध नहीं है।", "absence_claim", ("milk",)),
    ("दूध से मुक्त।", "absence_claim", ("milk",)),
])
def test_multilingual_statement_types_and_evidence(text, kind, allergens):
    result = parse_allergen_declarations(text)
    statement, = result.statements
    assert (statement.kind, statement.allergens) == (kind, allergens)
    assert statement.original_text == text[slice(*statement.span)]
    assert result.original_text == text


def test_statement_order_duplicates_and_conflicts_preserve_evidence():
    text = "Ingredients: milk powder. Contains milk, milk; दूध नहीं है। May contain दूध."
    result = parse_allergen_declarations(text)
    assert [entry.kind for entry in result.statements] == ["explicit", "absence_claim", "precautionary"]
    assert [entry.allergens for entry in result.statements] == [("milk",)] * 3
    assert [warning.code for warning in result.warnings] == [
        "duplicate_declaration", "conflicting_declarations", "conflicting_declarations",
    ]
    assert [entry.original_text for entry in result.statements] == [
        "Contains milk, milk", "दूध नहीं है", "May contain दूध",
    ]


@pytest.mark.parametrize("text", [
    "Contains no milk and soy",
    "May contain not milk",
    "Contains:",
    "Contains milk (unclosed",
    "Contains milk, (soy",
    "Contains almondmilk and peanutish",
    "Cannot guarantee this is milk-free",
    "Allergens: none",
])
def test_ambiguous_or_malformed_claims_do_not_assert_presence(text):
    result = parse_allergen_declarations(text)
    assert result.status == "unknown"
    assert not any(statement.allergens for statement in result.statements)
    assert result.warnings


def test_no_ingredient_inference_or_embedded_alias_matching():
    result = parse_allergen_declarations("Ingredients: milk, peanut butter, soybean oil. wheatgrass")
    assert result.status == "unknown"
    assert not result.statements
    assert result.warnings[0].code == "no_allergen_statements"


def test_unknown_terms_and_partial_declaration_preserved():
    result = parse_allergen_declarations("Contains: milk, peanutish, nuts")
    statement, = result.statements
    assert statement.allergens == ("milk",)
    assert statement.unresolved_terms == ("peanutish", "nuts")
    assert result.warnings[0].code == "ambiguous_allergen_statement"


def test_empty_heading_cannot_consume_nutrition_section():
    result = parse_allergen_declarations("Allergens:\nNutrition Facts: Milk")
    assert not result.statements
    assert [warning.code for warning in result.warnings] == [
        "empty_allergen_heading", "no_allergen_statements",
    ]


@pytest.mark.parametrize(("text", "warning"), [(" \n", "empty_input"), ("x" * (MAX_TEXT_LENGTH + 1), "input_too_long")])
def test_empty_and_oversized_inputs(text, warning):
    result = parse_allergen_declarations(text)
    assert result.status == "unknown"
    assert not result.statements
    assert result.warnings[0].code == warning
    if warning == "input_too_long":
        assert result.original_text is None


@pytest.mark.parametrize("name", ["groundnut", "Groundnuts"])
def test_groundnut_is_a_printed_name_for_peanut(name):
    statement, = parse_allergen_declarations(f"Contains {name}").statements
    assert (statement.kind, statement.allergens) == ("explicit", ("peanut",))
