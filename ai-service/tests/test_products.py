"""Barcode lookups. Every Open Food Facts answer here is mocked."""

import asyncio
import json
from decimal import Decimal

import httpx
import pytest
from fastapi.testclient import TestClient

import main
from analysis import analyze_label
from products import LookupUnavailable, ProductLookup, ProductNotFound, lookup, normalize_barcode, to_product
from products.lookup import load_offline

CODE = "3017620422003"
RECORD = {
    "code": CODE, "product_name": "Hazel spread", "brands": "Example", "quantity": "400 g", "product_quantity": "400",
    "product_quantity_unit": "g", "ingredients_text": "Sugar, palm oil, _hazelnuts_ (13%), _milk_ powder, &quot;cocoa&quot;",
    "allergens_tags": ["en:milk", "en:nuts", "en:none"], "traces_tags": ["en:milk", "en:peanuts"],
    "nutriments": {"energy-kcal_100g": 539, "fat_100g": 30.9, "saturated-fat_100g": 10.6, "carbohydrates_100g": 57.5,
                   "sugars_100g": "56.3", "proteins_100g": 6.3, "salt_100g": 0.107, "sodium_100g": 0.0428},
}


def found(record=RECORD):
    return httpx.Response(200, json={"status": 1, "product": record})


def finder(handler, tmp_path):
    return ProductLookup(httpx.MockTransport(handler), tmp_path / "none.json")


def label(**changes):
    return to_product(CODE, RECORD | changes)


@pytest.mark.parametrize(("text", "code"), [
    (CODE, CODE), ("036000291452", "0036000291452"), ("90162602", "90162602"), ("3017620422004", None), ("123", None),
    ("٣٠١٧٦٢٠٤", None), ("30176204220030", None),
])
def test_barcode_check(text, code):
    assert normalize_barcode(text) == code


def test_the_record_reads_like_a_normal_label():
    product = label()
    assert (product.name, product.missing, product.omitted) == ("Hazel spread", (), ())
    result = analyze_label(product.label_text)
    assert [node.ingredient.name for node in result.ingredients.data.ingredients] == [
        "Sugar", "palm oil", "hazelnuts", "milk powder", '"cocoa"']
    assert [(item.kind, item.allergens) for item in result.allergens.data.statements] == [
        ("explicit", ("milk", "tree_nuts")), ("precautionary", ("peanut",))]
    values = {row.nutrient: (row.basis, str(row.amount.value)) for row in result.nutrition.data.values}
    assert values["sugars"] == ("per_100_g", "56.3")
    assert values["salt"] == ("per_100_g", "0.107")
    assert len(values) == 8
    assert not result.nutrition.data.warnings
    assert result.whole_packet.status == "complete"


@pytest.mark.parametrize(("unit", "quantity", "basis"), [
    ("ml", "600 ml", "per_100_ml"), (None, "1.5 L", "per_100_ml"), (None, "1 kg", "per_100_g"), (None, "5", "unknown"), (None, None, "unknown"),
])
def test_the_pack_quantity_decides_between_g_and_ml(unit, quantity, basis):
    text = label(product_quantity_unit=unit, quantity=quantity).label_text
    assert {row.basis for row in analyze_label(text).nutrition.data.values} == {basis}


def test_impossible_values_are_left_out_and_named():
    nutriments = RECORD["nutriments"] | {"energy-kcal_100g": 3.4, "salt_100g": 0, "sodium_100g": 0, "fat_100g": 30.9}
    product = label(nutriments=nutriments, ingredients_text="Flour, iodised salt")
    assert product.omitted == ("energy", "salt", "sodium")
    assert "Salt 0" not in product.label_text
    assert label(nutriments={"sugars_100g": 140, "fat_100g": -1, "salt_100g": "x"}).omitted == ("sugars", "fat")
    # Zero salt is kept when the ingredients do not name salt.
    assert "Salt 0 g" in label(nutriments={"salt_100g": 0}).label_text


def test_missing_parts_are_reported_and_never_read_as_none():
    product = label(ingredients_text="", allergens_tags=[], traces_tags=[], nutriments={})
    assert (product.label_text, product.missing) == ("", ("ingredients", "nutrition"))
    assert "llergen" not in label(allergens_tags=[], traces_tags=None).label_text
    assert to_product(CODE, {"product_name": 4, "nutriments": [], "allergens_tags": "x"}).name is None


def test_request_and_memory_cache(tmp_path):
    requests = []

    def handler(request):
        requests.append(request)
        return found()

    service = finder(handler, tmp_path)
    first = asyncio.run(service.find(CODE))
    assert asyncio.run(service.find(CODE)) is first
    [request] = requests
    assert request.url.path == f"/api/v2/product/{CODE}.json"
    assert request.headers["user-agent"] == "FoodWise-AI hackathon"
    assert first.saved_on is None


@pytest.mark.parametrize(("response", "error"), [
    (httpx.Response(404, json={"status": 0}), ProductNotFound), (httpx.Response(200, json={"status": 0}), ProductNotFound),
    (httpx.Response(404, text="<html>"), LookupUnavailable), (httpx.Response(500, json={"status": 0}), LookupUnavailable),
    (httpx.Response(302, headers={"location": "http://venue.example/login"}), LookupUnavailable),
    (httpx.Response(200, json=[1]), LookupUnavailable), (found({"code": "8901764092206"}), LookupUnavailable),
    (httpx.Response(200, content=b" " * (1024 * 1024 + 1)), LookupUnavailable),
])
def test_bad_answers_are_not_remembered(response, error, tmp_path):
    answers = [response, found()]
    service = finder(lambda _request: answers.pop(0), tmp_path)
    with pytest.raises(error):
        asyncio.run(service.find(CODE))
    assert asyncio.run(service.find(CODE)).product.name == "Hazel spread"


def test_no_internet_and_the_time_limit(tmp_path, monkeypatch):
    def offline(request):
        raise httpx.ConnectError("offline", request=request)

    async def slow(_request):
        await asyncio.sleep(5)

    with pytest.raises(LookupUnavailable):
        asyncio.run(finder(offline, tmp_path).find(CODE))
    assert lookup._TIMEOUT == 5
    monkeypatch.setattr(lookup, "_TIMEOUT", 0.05)
    with pytest.raises(LookupUnavailable):
        asyncio.run(finder(slow, tmp_path).find(CODE))


def test_five_saved_products_work_without_internet():
    def offline(request):
        raise AssertionError("No request is expected")

    saved_on, records = load_offline()
    assert len(records) == 5
    service = ProductLookup(httpx.MockTransport(offline))
    for code in records:
        assert normalize_barcode(code) == code
        item = asyncio.run(service.find(code))
        result = analyze_label(item.product.label_text)
        assert item.saved_on == saved_on and item.product.name and not item.product.missing
        assert result.ingredients.data.ingredients and result.nutrition.data.values


# The Open Food Facts record of barcode 8901764175022, read on 2026-12-19. A bracket is missing after "331(iii)".
MAAZA = {
    "code": "8901764175022", "product_name": "Maaza Refresh Mango Drink", "quantity": "150 ml",
    "product_quantity": 150, "product_quantity_unit": "ml", "allergens_tags": [], "traces_tags": [],
    "ingredients_text": "WATER, MANGO PULP (11.3%), SUGAR ACIDITY REGULATORS (330, 331(iii), STABILIZER (466),\n"
                        "ANTIOXIDANT (300) SWEETENER (960), COLOUR(110),\n"
                        "MANGO FLAVOUR (NATURE-IDENTICAL & ARTIFICIAL FLAVOURING SUBSTANCES).",
    "nutriments": {"energy-kcal_100g": 60, "proteins_100g": 0, "carbohydrates_100g": 15, "sugars_100g": 10.7,
                   "fat_100g": 0, "salt_100g": 0.06, "sodium_100g": 0.0221},
}


def test_a_drink_with_a_missing_bracket_keeps_its_ingredients_and_packet_totals():
    result = analyze_label(to_product("8901764175022", MAAZA).label_text)
    names = [item.ingredient.name for item in result.ingredients.data.ingredients]
    assert names[:2] == ["WATER", "MANGO PULP"] and any("STABILIZER" in name for name in names)
    assert {row.basis for row in result.nutrition.data.values} == {"per_100_ml"}
    totals = {item.nutrient: (item.value, item.unit) for item in result.whole_packet.data.nutrients if item.status == "value"}
    assert totals["sugars"] == (Decimal("16.05"), "g") and totals["sodium"] == (Decimal("0.03315"), "g")


def test_route(monkeypatch, tmp_path):
    answers = [found(), httpx.Response(404, json={"status": 0}), httpx.Response(500)]
    monkeypatch.setattr(main, "product_lookup", finder(lambda _request: answers.pop(0), tmp_path))
    with TestClient(main.app) as client:
        response = client.get(f"/internal/v1/barcode/{CODE}", headers={"Accept-Language": "te"})
        assert response.status_code == 200
        body = json.loads(response.text)
        assert (body["locale"], body["data"]["productName"], body["data"]["source"]) == ("te", "Hazel spread", "open_food_facts")
        for code, status, error in [("90162602", 404, "PRODUCT_NOT_FOUND"), ("90162602", 503, "PRODUCT_LOOKUP_UNAVAILABLE"),
                                    ("90162603", 422, "INVALID_BARCODE")]:
            response = client.get(f"/internal/v1/barcode/{code}")
            assert (response.status_code, response.json()["error"]["code"]) == (status, error)
