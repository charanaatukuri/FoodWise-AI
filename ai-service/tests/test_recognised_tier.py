"""Tier 2 names from Open Food Facts: matching order, codes, spelling and allergens."""

import pytest

from analysis import analysis_payload, analyze_label
from ingredients import load_catalog, parse_allergen_declarations, parse_ingredients, recognised_tier
from ingredients.allergen_inference import detect_ingredient_allergens
from ingredients.recognised import strip_descriptors, suggest


def nodes(text, locale="en"):
    def walk(items):
        for item in items:
            yield item
            yield from walk(item["children"])
    return list(walk(analysis_payload(analyze_label("Ingredients: " + text), locale)["ingredients"]["data"]["ingredients"]))


def statuses(text):
    return [node["status"] for node in nodes(text)]


def allergens(text):
    evidence = detect_ingredient_allergens("Ingredients: " + text, recognised_tier()).ingredient_evidence
    return {candidate.allergen for item in evidence for candidate in item.candidates}


def test_descriptors_are_removed_only_around_a_name():
    assert strip_descriptors("Refined edible Palm Oil") == "palm oil"
    assert strip_descriptors("dried") == ""
    assert strip_descriptors("unrefined sugar") == "unrefined sugar"
    assert strip_descriptors("सूखा प्याज") == "प्याज"


@pytest.mark.parametrize("text", ["Edible refined sunflower oil", "Sunflower oil (refined)", "Natural sugar", "Added sugar"])
def test_descriptors_do_not_hide_a_checked_ingredient(text):
    assert statuses(text) == ["confirmed"]


@pytest.mark.parametrize("text", ["INS 471", "INS471", "INS-471", "INS No. 471", "E471", "E 471", "E-471", "e471", "471",
                                  "Emulsifier (471)", "Emulsifier 471", "Emulsifier (INS 471)", "Emulsifier: E471"])
def test_additive_codes_match_in_any_format(text):
    [node] = nodes(text)
    assert [code["number"] for code in node["ingredient"]["additive_codes"]] == ["471"]
    assert node["status"] == "confirmed"


def test_code_lists_and_suffixes():
    assert statuses("Raising agents [500(ii), 503(ii)]")[1:] == ["confirmed", "confirmed"]
    [node] = nodes("Colour 150d")
    assert node["ingredient"]["additive_codes"][0]["suffix"] == "d"
    assert node["status"] in {"confirmed", "recognised"}
    [node] = nodes("Flavour enhancers 627 & 631")
    assert [code["number"] for code in node["ingredient"]["additive_codes"]] == ["627", "631"]


@pytest.mark.parametrize("text", ["Energy 471 kcal", "Salt 200 mg", "Vitamin B12 100 mcg", "Colour 100 mg", "Water 471 ml"])
def test_quantities_are_not_codes(text):
    assert all(not node["ingredient"]["additive_codes"] for node in nodes(text))


def test_checked_catalog_comes_first_then_open_food_facts_then_unknown():
    assert recognised_tier().lookup_name("sugar")
    assert statuses("Sugar, tomato powder, zorbax extract") == ["confirmed", "recognised", "unknown"]
    recognised = nodes("Tomato powder")[0]["recognised"]
    assert recognised["category"] == "vegetable"
    assert nodes("Sugar")[0]["recognised"] is None
    assert nodes("Seasoning")[0]["recognised"]["names"]["en"] == "seasoning"


@pytest.mark.parametrize("printed,expected", [("Sugr", "sugar"), ("Refned wheat flour", "refined wheat flour"),
                                             ("Tomto powder", "tomato powder")])
def test_close_spelling_is_a_question_not_a_match(printed, expected):
    [node] = nodes(printed)
    assert (node["status"], node["suggestion"]) == ("spelling", expected)
    assert node["candidates"] == [] and node["recognised"] is None and node["health"] is None


@pytest.mark.parametrize("printed", ["INS 4710", "E47l", "Vitamin B1l", "mlk", "sat", "చక్కెఱ"])
def test_numbers_short_words_and_indian_scripts_are_never_guessed(printed):
    assert suggest(printed, load_catalog(), recognised_tier()) is None


def test_an_additive_class_alone_is_shown_as_that_class():
    assert nodes("Emulsifier")[0]["recognised"]["additive_classes"] == ["emulsifier"]


def test_close_spelling_never_reports_an_allergen():
    assert allergens("Refned wheat flour") == set()
    assert allergens("Peanutt, casheew, mustrad") == set()
    assert "wheat" in allergens("Refined wheat flour")


def test_open_food_facts_tags_reach_the_allergen_evidence():
    assert allergens("Tempeh") == {"soy"}
    assert allergens("Celery salt, squid") == {"celery", "mollusc"}
    assert "wheat" in allergens("Wheat starch")
    evidence = detect_ingredient_allergens("Ingredients: Tempeh", recognised_tier()).ingredient_evidence
    assert evidence[0].candidates[0].reference.authority == "Open Food Facts"


def test_names_that_only_sound_like_allergens_are_not_tagged():
    assert allergens("Gluten-free wheat starch, buckwheat, coconut milk, cocoa butter, nutmeg, milk substitute, INS 322") == set()


@pytest.mark.parametrize("text,expected", [
    ("Malt", "gluten"), ("Malt extract", "gluten"), ("Malt flour", "gluten"), ("Malt extract (barley)", "gluten"),
    ("Barley malt", "barley"), ("Oats", "oats"), ("Oat flour", "oats"), ("Oat fibre", "oats"),
])
def test_malt_and_oats_flag_a_gluten_source(text, expected):
    evidence = detect_ingredient_allergens("Ingredients: " + text, recognised_tier()).ingredient_evidence
    assert evidence[0].kind == "ingredient_derived"
    assert [item.allergen for item in evidence[0].candidates] == [expected]
    assert evidence[0].candidates[0].reference.authority in {"FDA", "FSSAI"}


def test_malt_rule_does_not_reach_other_names():
    assert allergens("Maltodextrin, maltitol, malt (ragi)") == set()


@pytest.mark.parametrize("text", ["Hing", "Asafoetida", "Compounded asafoetida", "Hing powder", "हींग", "ఇంగువ"])
def test_asafoetida_may_contain_wheat_and_asks_for_a_check(text):
    evidence = detect_ingredient_allergens("Ingredients: " + text, recognised_tier()).ingredient_evidence
    assert evidence[0].kind == "ambiguous"
    assert [item.allergen for item in evidence[0].candidates] == ["wheat"]


@pytest.mark.parametrize("text,record", [
    ("Jeera", "cumin"), ("Haldi", "turmeric"), ("Kali mirch", "black_pepper"), ("Kaju", "cashew"), ("Badam", "almond"),
    ("Mungphali", "peanut"), ("Besan", "besan"), ("Maida", "refined_wheat_flour"), ("Sooji", "semolina"),
])
def test_indian_names_reach_the_checked_record(text, record):
    [node] = nodes(text)
    assert (node["status"], node["candidates"][0]["id"]) == ("confirmed", record)


@pytest.mark.parametrize("text,entry", [
    ("Dhaniya", "en:coriander"), ("Mirchi", "en:chili-pepper"), ("Saunf", "en:fennel-seed"), ("Methi", "en:fenugreek"),
    ("Kasuri methi", "en:fenugreek-leaf"), ("Til", "en:sesame-seeds"), ("Ajwain", "en:ajwain"), ("Amchur", "en:amchur"),
    ("Hing", "en:asafoetida"), ("Chana dal", "en:dried-chickpea"), ("Moong dal", "en:mung-dal"),
    ("Dehydrated vegetables", "en:vegetable"),
])
def test_indian_names_are_recognised_without_health_text(text, entry):
    [node] = nodes(text)
    assert (node["status"], node["recognised"]["id"], node["health"]) == ("recognised", entry, None)


def test_indian_names_keep_their_allergens():
    assert allergens("Kaju, badam, mungphali, til, maida, sooji") == {"cashew", "almond", "peanut", "sesame", "wheat"}


def test_tier_two_never_carries_health_information():
    for locale in ("en", "te", "hi"):
        found = nodes("Amylase, tomato powder, yeast, malt extract, Sugr", locale)
        assert {node["status"] for node in found} == {"recognised", "spelling"}
        assert all(node["health"] is None and node["candidates"] == [] for node in found)
    fields = set(recognised_tier().lookup_name("yeast").__dataclass_fields__)
    assert fields == {"id", "names", "parent", "category", "code", "additive_classes", "allergens"}


@pytest.mark.parametrize("text,expected", [("Contains: Crustaceans", "crustacean"), ("Contains squid", "mollusc"),
                                           ("Contains celery", "celery"), ("Contains lupin", "lupin"),
                                           ("Contains shellfish", "shellfish")])
def test_new_allergens_are_read_from_printed_statements(text, expected):
    assert parse_allergen_declarations(text).statements[0].allergens == (expected,)


def test_app_still_works_without_the_names_file(monkeypatch):
    monkeypatch.setattr("analysis.engine.recognised_tier", lambda: None)
    monkeypatch.setattr("analysis.insights.recognised_tier", lambda: None)
    assert statuses("Sugar, tomato powder") == ["confirmed", "unknown"]


def test_offline_file_is_small_and_credited():
    from ingredients.recognised import _PATH
    assert _PATH.stat().st_size < 5_000_000
    assert recognised_tier().attribution == "Ingredient names from Open Food Facts, ODbL"


@pytest.mark.parametrize("label,expected", [
    ("Wheat flour, sugar, palmolein, amylase, xanthan gum, emulsifier (E471)", {"confirmed": 5, "recognised": 1}),
    ("Refned wheat flour, Sugr, Iodized salt, Malt extract, Yeast", {"confirmed": 1, "recognised": 2, "spelling": 2}),
    ("Potato, sunflower oil, seasoning (onion powder, tomato powder, citric acid, INS 627, INS 631)",
     {"confirmed": 6, "recognised": 2}),
])
def test_coverage_on_the_reference_labels(label, expected):
    found = statuses(label)
    assert {status: found.count(status) for status in set(found)} == expected
    assert len(parse_ingredients(label).ingredients) > 1
