from dataclasses import FrozenInstanceError, replace
from decimal import Decimal
from types import MappingProxyType

import pytest

from ingredients import enrich_ingredients, load_catalog, parse_ingredients


@pytest.fixture(scope="module")
def catalog():
    return load_catalog()


@pytest.mark.parametrize(("label", "identity"), [
    ("Citric ACID", "citric_acid"),
    ("సిట్రిక్ ఆమ్లం", "citric_acid"),
    ("सिट्रिक अम्ल", "citric_acid"),
    ("L‑Ascorbic acid", "l_ascorbic_acid"),
    ("Sodium bicarbonate", "sodium_hydrogen_carbonate"),
    ("INS 500(ii)", "sodium_hydrogen_carbonate"),
    ("E500(i)", "sodium_carbonate"),
    ("raising agent (INS 500(ii))", "sodium_hydrogen_carbonate"),
    ("Citric acid: INS 330", "citric_acid"),
    ("बेकिंग सोडा (INS 500(ii))", "sodium_hydrogen_carbonate"),
])
def test_confirmed_exact_names_and_suffix_specific_codes(catalog, label, identity):
    result = enrich_ingredients(parse_ingredients("Ingredients: " + label), catalog)
    item, = result.ingredients
    assert item.status == "confirmed"
    assert item.record.id == identity
    assert item.ingredient.original_text == label
    assert item.record.functional_categories
    assert all(reference.url and reference.evidence_limitations for reference in item.record.sources)
    assert result.catalog_version == "1.3.1"
    assert result.catalog_schema_version == 1
    assert result.catalog_reviewed_on == catalog.reviewed_on


def test_nested_text_percentages_offsets_and_warnings_stay_on_original_nodes(catalog):
    text = "Ingredients: మిశ్రమం (base (Citric acid 2%, बेकिंग सोडा), INS 500(i)) 20%, salt, ,"
    parsed = parse_ingredients(text)
    enriched = enrich_ingredients(parsed, catalog)
    parent, salt = enriched.ingredients
    base, carbonate = parent.children
    citric, baking_soda = base.children
    assert enriched.parsed is parsed
    assert enriched.warnings[:len(parsed.warnings)] == parsed.warnings
    assert [warning.code for warning in parsed.warnings] == ["empty_ingredient", "empty_ingredient"]
    assert parent.ingredient is parsed.ingredients[0]
    assert parent.ingredient.percentages == (Decimal("20"),)
    assert citric.ingredient.percentages == (Decimal("2"),)
    assert (parent.status, base.status, salt.record.id) == ("unknown", "unknown", "salt")
    assert [node.record.id for node in (citric, baking_soda, carbonate)] == [
        "citric_acid", "sodium_hydrogen_carbonate", "sodium_carbonate",
    ]
    for node in (parent, base, carbonate, citric, baking_soda, salt):
        assert text[slice(*node.ingredient.span)] == node.ingredient.original_text
    with pytest.raises(FrozenInstanceError):
        citric.status = "unknown"


@pytest.mark.parametrize(("label", "identities", "warning"), [
    ("Citric acid INS 500(ii)", ["citric_acid", "sodium_hydrogen_carbonate"], "name_code_conflict"),
    ("INS 500(i) E 500(ii)", ["sodium_carbonate", "sodium_hydrogen_carbonate"], "conflicting_additive_codes"),
])
def test_inconsistent_known_evidence_never_selects_an_identity(catalog, label, identities, warning):
    result = enrich_ingredients(parse_ingredients("Ingredients: " + label), catalog)
    item, = result.ingredients
    assert item.status == "conflict"
    assert item.record is None
    assert [candidate.id for candidate in item.candidates] == identities
    assert warning in {item.code for item in result.warnings}
    assert all(candidate.sources for candidate in item.candidates)


def test_multiple_agreeing_codes_are_preserved_and_deduplicated_by_identity(catalog):
    label = "Ingredients: citric acid / INS 330 / E330"
    item, = enrich_ingredients(parse_ingredients(label), catalog).ingredients
    assert item.status == "confirmed"
    assert item.name_query == "citric acid"
    assert len(item.candidates) == 1
    assert [evidence.code.original_text for evidence in item.code_matches] == ["INS 330", "E330"]
    assert all(evidence.match.record is item.record for evidence in item.code_matches)


@pytest.mark.parametrize(("label", "identities"), [
    ("Ingredients: Maida, preservative (INS 211), Curcumin E 100",
     ("refined_wheat_flour", "sodium_benzoate", "curcumin")),
    ("పదార్థాలు: శనగ పిండి, జీలకర్ర, పొటాషియం సోర్బేట్ INS 202",
     ("besan", "cumin", "potassium_sorbate")),
    ("सामग्री: सूजी, हल्दी, ज़ैंथन गम E 415",
     ("semolina", "turmeric", "xanthan_gum")),
])
def test_expanded_records_enrich_multilingual_labels(catalog, label, identities):
    result = enrich_ingredients(parse_ingredients(label), catalog)
    assert tuple(item.record.id for item in result.ingredients) == identities
    assert all(item.status == "confirmed" for item in result.ingredients)
    assert all(label[slice(*item.ingredient.span)] == item.ingredient.original_text
               for item in result.ingredients)
    assert result.ingredients[0].record.codes == ()


@pytest.mark.parametrize(("label", "identities"), [
    ("Refined wheat flour, Sugar, Edible vegetable oil, Milk solids, Salt, Emulsifier (INS 322), Raising agent (INS 500(ii))",
     ["refined_wheat_flour", "white_sugar", "edible_vegetable_oil", "milk_solids", "salt", "lecithin",
      "sodium_hydrogen_carbonate"]),
    ("Rice flour, Palmolein, Peanuts, Black salt, Spices and condiments",
     ["rice_flour", "palmolein", "peanut", "black_salt", "spices_condiments"]),
    ("Lecithin (INS 322), Soya lecithin (INS 322), Sodium metabisulphite (INS 223), Spices & condiments",
     ["lecithin", "lecithin", "sodium_metabisulphite", "spices_condiments"]),
])
def test_common_packet_labels_match_completely(catalog, label, identities):
    result = enrich_ingredients(parse_ingredients("Ingredients: " + label), catalog)
    assert [item.record and item.record.id for item in result.ingredients] == identities


def test_new_cited_identities_with_conflicting_name_and_code_stay_unresolved(catalog):
    result = enrich_ingredients(parse_ingredients("Ingredients: Turmeric INS 100(i)"), catalog)
    item, = result.ingredients
    assert item.status == "conflict" and item.record is None
    assert {candidate.id for candidate in item.candidates} == {"turmeric", "curcumin"}


@pytest.mark.parametrize(("label", "status"), [
    ("Citrik acid", "unknown"),
    ("extra citric acid", "unknown"),
    ("E 500", "unknown"),
    ("INS 500(iii)", "unknown"),
    ("Citric acid E999", "ambiguous"),
    ("INS 330 E999", "ambiguous"),
])
def test_no_fuzzy_group_or_unresolved_code_fallback(catalog, label, status):
    result = enrich_ingredients(parse_ingredients("Ingredients: " + label), catalog)
    item, = result.ingredients
    assert item.status == status
    assert item.record is None
    for evidence in item.code_matches:
        if evidence.match.status == "unknown":
            assert any(warning.code == "unresolved_additive_code" and warning.span == evidence.code.span
                       for warning in result.warnings)


@pytest.mark.parametrize(("suffix", "expected"), [
    ("", "ambiguous"),
    (" INS 500(ii)", "ambiguous"),
    (" INS 330", "conflict"),
])
def test_synthetic_alias_collision_keeps_both_name_candidates(catalog, suffix, expected):
    # Synthetic alias only. The loaded snapshot is unchanged.
    indices = dict(catalog._names)
    indices["synthetic label"] = (catalog.lookup_code("E500(i)").record, catalog.lookup_code("E500(ii)").record)
    alternative = replace(catalog, _names=MappingProxyType(indices))
    result = enrich_ingredients(parse_ingredients("Ingredients: synthetic label" + suffix), alternative)
    item, = result.ingredients
    assert item.status == expected
    assert item.record is None
    assert item.name_match.status == "ambiguous"
    assert len(item.name_match.matches) == 2


def test_code_identity_can_confirm_when_printed_term_is_not_a_catalog_alias(catalog):
    result = enrich_ingredients(parse_ingredients("Ingredients: raising agent INS 500(ii)"), catalog)
    item, = result.ingredients
    assert item.status == "confirmed"
    assert item.name_match.status == "unknown"
    assert item.code_matches[0].match.record is item.record


@pytest.mark.parametrize("text", ["", "Ingredients: " + "(" * 9 + "salt" + ")" * 9, "x" * 16385])
def test_parser_failure_and_empty_results_stay_empty(catalog, text):
    parsed = parse_ingredients(text)
    result = enrich_ingredients(parsed, catalog)
    assert result.parsed is parsed
    assert not result.ingredients
    assert result.warnings == parsed.warnings


@pytest.mark.parametrize("heading", ["Composition", "పదార్థాల జాబితా", "घटक सूची", "lngredients"])
def test_unseen_product_list_boundaries(catalog, heading):
    label = f"Unseen packet\n{heading}: Wheat flour (45%); Sugar • INS 415 · Mystery XYZ\nAllergy Advice: contains milk"
    parsed = enrich_ingredients(parse_ingredients(label), catalog)
    assert [node.record.id if node.record else None for node in parsed.ingredients] == [
        "wheat_flour_atta", "white_sugar", "xanthan_gum", None,
    ]
    for node in parsed.ingredients:
        assert label[slice(*node.ingredient.span)] == node.ingredient.original_text
    assert parsed.ingredients[-1].status == "unknown"


def test_shared_prefix_with_suffixes_and_pectin(catalog):
    label = "Ingredients: raising agents [INS 503(ii), 500(ii)], Pectin · novel flavour"
    result = enrich_ingredients(parse_ingredients(label), catalog)
    children = result.ingredients[0].children
    assert [child.record.id for child in children] == ["ammonium_hydrogen_carbonate", "sodium_hydrogen_carbonate"]
    assert children[1].ingredient.original_text == "500(ii)"
    assert result.ingredients[1].record.id == "pectins"
    assert result.ingredients[2].status == "unknown"


def test_spelling_hint_does_not_assign_an_identity(catalog):
    node = enrich_ingredients(parse_ingredients("Ingredients: citrlc acid"), catalog).ingredients[0]
    assert node.spelling_hints == ("Citric acid",)
    assert node.status == "unknown" and node.record is None and not node.candidates
    assert node.ingredient.original_text == "citrlc acid"
