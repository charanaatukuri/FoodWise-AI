import json

import pytest

from analysis import analysis_payload, analyze_label, engine
from ingredients.catalog import CatalogValidationError

LABEL = (
    "Ingredients: Refined wheat flour, Sugar, Milk powder, Colour (INS 102), mystery powder\n"
    "Contains: Wheat\nNutrition Information (per 100 g)\nEnergy 480 kcal\n"
    "MFG: 10/10/2026\nBest before 6 months from manufacture"
)


def payload(text=LABEL, locale="en"):
    return json.loads(json.dumps(analysis_payload(analyze_label(text), locale), allow_nan=False))


def test_confirmed_ingredients_carry_sourced_explanations_and_others_do_not():
    nodes = payload()["ingredients"]["data"]["ingredients"]
    by_text = {node["ingredient"]["original_text"]: node["health"] for node in nodes}
    assert by_text["Colour (INS 102)"]["ingredient_id"] == "tartrazine"
    finding = by_text["Colour (INS 102)"]["findings"][0]
    assert finding["explanation"] and finding["limitations"] and finding["sources"][0]["url"]
    assert by_text["mystery powder"] is None


@pytest.mark.parametrize(("locale", "first", "last"), [("te", "\u0c00", "\u0c7f"), ("hi", "\u0900", "\u097f")])
def test_explanations_follow_the_locale(locale, first, last):
    node = payload(locale=locale)["ingredients"]["data"]["ingredients"][1]
    assert any(first <= char <= last for char in node["health"]["findings"][0]["explanation"])


def test_derived_allergens_stay_separate_from_printed_declarations():
    data = payload()["allergens"]["data"]
    assert [item["allergens"] for item in data["statements"]] == [["wheat"]]
    derived = {found["allergen"] for item in data["ingredient_evidence"] for found in item["candidates"]}
    assert derived == {"wheat", "milk"}


@pytest.mark.parametrize("name", ["Refined wheat flour", "Whole wheat flour", "Maida", "మైదా", "मैदा"])
def test_wheat_flours_are_flagged_without_a_printed_declaration(name):
    evidence = payload(f"Ingredients: {name}")["allergens"]["data"]["ingredient_evidence"]
    assert [item["candidates"][0]["allergen"] for item in evidence] == ["wheat"]


def test_dates_are_iso_strings():
    dates = payload()["nutrition"]["data"]["printed_dates"]
    assert {item["kind"]: item["date"] for item in dates} == {
        "manufactured": "2026-10-10", "best_before": "2027-04-10",
    }


def test_additions_keep_the_gateway_contract():
    result = analyze_label(LABEL)
    before, after = result.to_dict(), analysis_payload(result, "en")
    assert before.keys() == after.keys()
    assert after["schema_version"] == 1
    for name in ("ingredients", "allergens", "nutrition", "whole_packet"):
        assert after[name].keys() == {"status", "data"}
        assert after[name]["status"] == before[name]["status"]


def test_nested_ingredients_are_explained():
    root = payload("Ingredients: spice mix (turmeric, sugar)")["ingredients"]["data"]["ingredients"][0]
    assert [child["health"]["ingredient_id"] for child in root["children"]] == ["turmeric", "white_sugar"]


def test_missing_catalog_and_empty_text_are_handled(monkeypatch):
    assert analysis_payload(analyze_label("  "), "en")["ingredients"]["data"] is None

    def fail():
        raise CatalogValidationError("unavailable")
    monkeypatch.setattr(engine, "load_catalog", fail)
    assert "health" not in payload()["ingredients"]["data"]["ingredients"][0]
