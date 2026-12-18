import pytest

from ingredients.allergen_inference import detect_ingredient_allergens
from ingredients.catalog import load_catalog
from ingredients.parser import MAX_TEXT_LENGTH


@pytest.mark.parametrize(("label", "expected"), [
    ("Ingredients: Milk powder, soy lecithin, egg white", ["milk", "soy", "egg"]),
    ("పదార్థాలు: గోధుమ పిండి, వే ప్రోటీన్, వేరుశెనగ", ["wheat", "milk", "peanut"]),
    ("सामग्री: गेहूँ का आटा, दूध पाउडर, अंडे की सफेदी", ["wheat", "milk", "egg"]),
])
def test_exact_multilingual_matches_preserve_source_evidence(label, expected):
    result = detect_ingredient_allergens(label)
    assert result.original_text == label
    assert [item.kind for item in result.ingredient_evidence] == ["ingredient_derived"] * 3
    assert [item.candidates[0].allergen for item in result.ingredient_evidence] == expected
    for item in result.ingredient_evidence:
        assert item.original_text == label[slice(*item.span)]
        assert item.candidates[0].reference.url.startswith("https://")
        assert item.candidates[0].reference.scope


def test_nested_and_source_qualified_derivatives():
    result = detect_ingredient_allergens(
        "Ingredients: filling (sugar, cream mix (whey, salt)), lecithin (soy), flour (wheat)"
    )
    assert [(item.original_text, item.candidates[0].allergen) for item in result.ingredient_evidence
            if item.kind == "ingredient_derived"] == [
        ("whey", "milk"), ("lecithin (soy)", "soy"), ("flour (wheat)", "wheat"),
    ]


@pytest.mark.parametrize("alternatives", ["milk or soy", "పాలు లేదా సోయా", "दूध या सोया", "milk/soy"])
def test_alternatives_are_candidates_only(alternatives):
    result = detect_ingredient_allergens(f"Ingredients: {alternatives}, salt")
    item = result.ingredient_evidence[0]
    assert item.kind == "ambiguous"
    assert [candidate.allergen for candidate in item.candidates] == ["milk", "soy"]


def test_printed_claims_and_cross_contact_stay_separate():
    result = detect_ingredient_allergens(
        "Ingredients: whey, wheat flour. Contains: wheat. May contain soy or egg. "
        "Made in a facility that processes peanuts. Milk-free."
    )
    assert result.declared[0].allergens == ("wheat",)
    assert [item.kind for item in result.precautionary] == ["precautionary", "shared_facility"]
    assert result.precautionary[0].alternative_groups[0].allergens == ("soy", "egg")
    assert result.printed_uncertainty[-1].kind == "absence_claim"
    assert [item.kind for item in result.ingredient_evidence] == ["ambiguous", "ingredient_derived"]
    assert "ingredient_allergen_conflicts_with_absence_claim" in {w.code for w in result.warnings}


def test_additive_codes_and_source_neutral_terms_do_not_establish_allergens():
    result = detect_ingredient_allergens(
        "Ingredients: coconut milk, lecithin, INS 322, maltodextrin, almond flavour, milk INS 500(ii)"
    )
    assert [item.kind for item in result.ingredient_evidence] == ["unknown"] * 5 + ["ambiguous"]
    assert result.ingredient_evidence[-1].candidates[0].allergen == "milk"


def test_unqualified_single_parenthetical_is_ambiguous():
    result = detect_ingredient_allergens("Ingredients: flavouring (milk), salt")
    assert [item.kind for item in result.ingredient_evidence] == ["unknown", "ambiguous", "unknown"]


@pytest.mark.parametrize("terms", ["milk and soy", "పాలు మరియు సోయా", "दूध और सोया"])
def test_only_fully_recognized_conjunctions_supply_positive_evidence(terms):
    item = detect_ingredient_allergens(f"Ingredients: {terms}").ingredient_evidence[0]
    assert item.kind == "ingredient_derived"
    assert [candidate.allergen for candidate in item.candidates] == ["milk", "soy"]


@pytest.mark.parametrize("label", [
    "milk, salt",
    "Ingredients: milk and unidentified powder",
    "Ingredients: non-dairy milk-free blend (milk, salt)",
    "Ingredients: milk and/or soy",
])
def test_context_uncertainty_cannot_supply_positive_evidence(label):
    evidence = detect_ingredient_allergens(label).ingredient_evidence
    assert any(item.kind == "ambiguous" for item in evidence)
    assert all(item.kind != "ingredient_derived" for item in evidence)


def test_contradictory_whey_source_is_retained_as_uncertain():
    result = detect_ingredient_allergens("Ingredients: whey (soy), salt")
    assert [item.kind for item in result.ingredient_evidence] == ["ambiguous", "ambiguous", "unknown"]
    assert "conflicting_ingredient_source_qualifier" in {warning.code for warning in result.warnings}


def test_cereals_and_crustaceans_are_specific_and_sesame_has_us_reference():
    result = detect_ingredient_allergens(
        "Ingredients: rye, బార్లీ, ओट्स, spelt, crustaceans, shrimp, నువ్వులు, wheat based glucose syrup"
    )
    assert result.ingredient_evidence[-1].kind == "unknown"
    candidates = [item.candidates[0] for item in result.ingredient_evidence[:-1]]
    assert [candidate.allergen for candidate in candidates] == [
        "rye", "barley", "oats", "spelt", "crustacean", "crustacean", "sesame",
    ]
    assert candidates[4].reference.jurisdiction == "India"
    assert candidates[5].reference.jurisdiction == candidates[6].reference.jurisdiction == "United States"


@pytest.mark.parametrize("label", ["", "Ingredients: " + "(" * 9 + "milk" + ")" * 9, "milk" * MAX_TEXT_LENGTH])
def test_empty_malformed_and_oversize_never_produce_positive_evidence(label):
    result = detect_ingredient_allergens(label)
    assert not result.ingredient_evidence
    assert result.warnings


def test_a_bracket_without_a_partner_still_finds_allergens_but_is_never_definite():
    result = detect_ingredient_allergens("Ingredients: blend (milk, soy")
    found = [(item.kind, item.candidates[0].allergen) for item in result.ingredient_evidence if item.candidates]
    assert found == [("ambiguous", "milk"), ("ambiguous", "soy")]
    assert "unclosed_parenthesis" in {item.code for item in result.warnings}


def _found(label):
    return [(item.kind, [found.allergen for found in item.candidates])
            for item in detect_ingredient_allergens("Ingredients: " + label).ingredient_evidence if item.candidates]


_SOURCES = {
    "milk_solids": "milk", "milk_powder": "milk", "whey_powder": "milk", "butter": "milk", "ghee": "milk",
    "cheese_powder": "milk", "peanut": "peanut", "groundnut_oil": "peanut", "cashew": "cashew", "almond": "almond",
    "wheat_flour_atta": "wheat", "refined_wheat_flour": "wheat", "semolina": "wheat",
    **{identity: "sulphite" for identity in (
        "sulphur_dioxide", "sodium_sulphite", "sodium_hydrogen_sulphite", "sodium_metabisulphite",
        "potassium_metabisulphite", "potassium_sulphite", "calcium_sulphite", "calcium_hydrogen_sulphite",
        "potassium_hydrogen_sulphite")},
}


@pytest.mark.parametrize(("identity", "allergen"), _SOURCES.items())
def test_every_catalog_name_of_an_allergen_source_is_detected(identity, allergen):
    record = next(item for item in load_catalog().records if item.id == identity)
    for name in (record.canonical_name, *(alias for group in record.aliases.values() for alias in group)):
        kinds = _found(name)
        assert kinds and all(found == [allergen] for _, found in kinds), name


@pytest.mark.parametrize("label", ["atta", "suji", "rawa", "rava", "semolina", "wheat rava", "సూజీ", "सूजी", "suji (wheat)"])
def test_plain_wheat_names_are_wheat(label):
    assert _found(label)[0][1] == ["wheat"]


@pytest.mark.parametrize("label", [
    "rice rava", "corn rava", "rice suji", "bajra atta", "rice-rava", "suji (rice)", "atta (bajra)", "atta (ragi flour)",
    "రవ్వ (బియ్యం)", "आटा (बाजरा)", "बाजरे का आटा",
])
def test_names_with_another_grain_are_not_wheat(label):
    assert all("wheat" not in found for _, found in _found(label))


@pytest.mark.parametrize("label", ["INS 322", "Emulsifier (INS 322)", "E 322", "Lecithin (INS 322)", "Emulsifier INS 322(i)"])
def test_lecithin_code_alone_never_names_an_allergen(label):
    assert _found(label) == []


@pytest.mark.parametrize("label", [
    "soya lecithin", "Soy lecithin (INS 322)", "Emulsifier (INS 322, soya lecithin)", "सोया लेसिथिन (INS 322)",
])
def test_soy_is_found_when_the_label_names_it(label):
    assert _found(label) == [("ingredient_derived", ["soy"])]


@pytest.mark.parametrize("code", range(220, 229))
def test_sulphite_codes_are_detected(code):
    assert _found(f"Preservative (INS {code})") == [("ingredient_derived", ["sulphite"])]
    assert _found(f"E {code}") == [("ingredient_derived", ["sulphite"])]


def test_sulphite_names_claims_and_neighbouring_codes():
    assert _found("Sodium metabisulphite (INS 223)") == [("ingredient_derived", ["sulphite"])]
    assert _found("INS 202, INS 211, INS 150d") == []
    result = detect_ingredient_allergens("Ingredients: potato, INS 223. Contains sulphites.")
    assert result.declared[0].allergens == ("sulphite",)
    conflict = detect_ingredient_allergens("No sulphites.\nIngredients: potato, INS 223")
    assert conflict.ingredient_evidence[-1].kind == "ambiguous"


@pytest.mark.parametrize("claim", [". No milk.", "\nMilk-free", "\nపాలు లేదు", "। दूध नहीं है"])
def test_free_from_claim_after_the_list_does_not_hide_the_last_ingredient(claim):
    result = detect_ingredient_allergens(f"Ingredients: Sugar, whey{claim}")
    assert [item.allergen for row in result.ingredient_evidence for item in row.candidates] == ["milk"]
