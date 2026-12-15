import json
from concurrent.futures import ThreadPoolExecutor
from threading import Event

import pytest
from fastapi.testclient import TestClient

import main

PATH = "/internal/v1/text-analysis"
TEXT = "సిట్రిక్ ఆమ్లం"
LABEL = f"పదార్థాలు: {TEXT}\nఅలెర్జీ సమాచారం: పాలు\nపోషక విలువలు: ప్రతి ప్యాకెట్\nప్రోటీన్ ౪.౨౫ గ్రా"
REQUEST_ID = "c319fea9-7d36-4189-b3c8-5239592e811a"


def assert_error(response, status, code):
    assert response.status_code == status
    body = response.json()
    assert body["error"]["code"] == code
    assert body["requestId"] == response.headers["X-Request-Id"]
    assert response.headers["Cache-Control"] == "no-store"
    assert "data" not in body


def test_manual_provenance_exact_decimals_and_evidence():
    with TestClient(main.app) as client:
        response = client.post(PATH, json={"text": LABEL, "consumption": {"amount": "0.5", "unit": "packets"}},
                               headers={"Accept-Language": "te", "X-Request-Id": REQUEST_ID})
    assert response.status_code == 200
    assert response.headers["Content-Language"] == "te"
    assert response.headers["Cache-Control"] == "no-store"
    assert response.json()["requestId"] == REQUEST_ID
    data = response.json()["data"]
    assert (data["schema_version"], data["source"], data["original_text"]) == (1, "manual", LABEL)
    assert data["consumption"]["data"]["nutrients"][0]["value"] == "2.125"
    node = data["ingredients"]["data"]["ingredients"][0]
    assert node["candidates"][0]["sources"][0]["url"].startswith("https://")
    assert LABEL[slice(*node["ingredient"]["span"])] == TEXT


@pytest.mark.parametrize(("statement", "package", "unit", "dimension"), [
    ("May contain milk or soy", "Net weight: 200 mL", "mL", "mass"),
    ("పాలు లేదా సోయా ఉండవచ్చు", "నికర బరువు: 200 mL", "mL", "mass"),
    ("दूध या सोया हो सकता है", "शुद्ध वजन: 200 mL", "mL", "mass"),
    ("May contain milk or soy", "Net volume: 200 g", "g", "volume"),
    ("పాలు లేదా సోయా ఉండవచ్చు", "నికర ఘనపరిమాణం: 200 g", "g", "volume"),
    ("दूध या सोया हो सकता है", "शुद्ध आयतन: 200 g", "g", "volume"),
])
def test_ambiguous_alternatives_and_package_units_survive_serialization(statement, package, unit, dimension):
    label = (f"{statement}\nNutrition Facts | Per 100 {unit} | Per packet\n"
             f"Protein | 4 g | 30 g\nSodium | — | 10 mg\n{package}")
    with TestClient(main.app) as client:
        response = client.post(PATH, json={"text": label, "consumption": {"amount": "1", "unit": "packets"}})
    assert response.status_code == 200
    data = response.json()["data"]
    assert data["allergens"]["status"] == data["nutrition"]["status"] == "ambiguous"
    allergy = data["allergens"]["data"]["statements"][0]
    assert allergy["kind"] == "precautionary"
    assert allergy["allergens"] == []
    assert allergy["alternative_groups"] == [{"allergens": ["milk", "soy"], "unresolved_terms": []}]
    assert label[slice(*allergy["span"])] == statement
    measure = data["nutrition"]["data"]["package_measures"][0]
    assert measure["expected_dimension"] == dimension
    assert label[slice(*measure["amount"]["span"])] == f"200 {unit}"
    assert {"code": "contradictory_package_unit", "span": measure["amount"]["span"]} in (
        data["nutrition"]["data"]["warnings"]
    )
    for section in ("whole_packet", "consumption"):
        assert data[section]["status"] == "ambiguous"
        protein, sodium = data[section]["data"]["nutrients"]
        assert protein["value"] is None and protein["conflicted"]
        assert (sodium["value"], sodium["unit"]) == ("0.010", "g")


@pytest.mark.parametrize("payload", [
    {}, {"text": 3}, {"text": " \t"}, {"text": "a" * 16385}, {"text": TEXT, "source": "ocr"},
    {"text": TEXT, "consumption": {"amount": 1, "unit": "g"}},
    {"text": TEXT, "consumption": {"amount": "1e2", "unit": "g"}},
    {"text": TEXT, "consumption": {"amount": "0.1234567", "unit": "g"}},
    {"text": TEXT, "consumption": {"amount": "-1", "unit": "g"}},
    {"text": TEXT, "consumption": {"amount": "10001", "unit": "servings"}},
    {"text": TEXT, "consumption": {"amount": "1000001", "unit": "g"}},
    {"text": TEXT, "consumption": {"amount": "1", "unit": "kg"}},
    {"text": TEXT, "consumption": {"amount": "1", "unit": "g", "source": "ocr"}},
])
def test_rejects_invalid_input_without_echo(payload):
    with TestClient(main.app) as client:
        response = client.post(PATH, json=payload)
    assert_error(response, 422, "INVALID_INPUT")
    assert TEXT not in response.text


@pytest.mark.parametrize("body", [
    b"{}", b"", b'{"text":"a","text":"b"}', b'{"text":"a"}{}',
    b'{"text":"\\ud800"}', b'{"text":"\xff"}', b'{"text":NaN}',
])
def test_malformed_json_is_sanitized(body):
    with TestClient(main.app) as client:
        response = client.post(PATH, content=body, headers={"Content-Type": "application/json"})
    assert_error(response, 422 if body == b"{}" else 400,
                 "INVALID_INPUT" if body == b"{}" else "MALFORMED_REQUEST")


def test_media_body_limits_and_unicode_code_points():
    with TestClient(main.app) as client:
        for headers in (
            {"Content-Type": "text/plain"}, {"Content-Type": "application/json", "Content-Encoding": "gzip"},
            {"Content-Type": "application/json; charset=latin1"},
        ):
            assert_error(client.post(PATH, content=b"{}", headers=headers), 415, "UNSUPPORTED_MEDIA_TYPE")
        headers = {"Content-Type": "application/json"}
        assert_error(client.post(PATH, content=b" " * (main.MAX_TEXT_BODY + 1), headers=headers),
                     413, "REQUEST_TOO_LARGE")
        response = client.post(PATH, content=iter([b" " * main.MAX_TEXT_BODY, b"x"]), headers=headers)
        assert_error(response, 413, "REQUEST_TOO_LARGE")
        payload = json.dumps({"text": "𑀓" * 16384, "consumption": None}, ensure_ascii=False).encode()
        assert client.post(PATH, content=payload, headers=headers).status_code == 200


def test_admission_does_not_block_health_and_recovers(monkeypatch):
    analyze = main.analyze_label
    first, second, release = Event(), Event(), Event()

    def held(text, **kwargs):
        (first if text == "first" else second).set()
        assert release.wait(5)
        return analyze(text, **kwargs)

    monkeypatch.setattr(main, "analyze_label", held)
    with TestClient(main.app) as client, ThreadPoolExecutor(max_workers=2) as pool:
        one = pool.submit(client.post, PATH, json={"text": "first"})
        two = pool.submit(client.post, PATH, json={"text": "second"})
        try:
            assert first.wait(3) and second.wait(3)
            assert_error(client.post(PATH, json={"text": "third"}), 429, "TOO_MANY_REQUESTS")
            assert client.get("/health/live").status_code == 200
        finally:
            release.set()
        assert one.result().status_code == two.result().status_code == 200
        assert client.post(PATH, json={"text": "third"}).status_code == 200


def test_engine_failure_is_sanitized_and_permit_released(monkeypatch):
    analyze = main.analyze_label

    def fail(*_args, **_kwargs):
        raise RuntimeError(TEXT)

    with TestClient(main.app) as client:
        monkeypatch.setattr(main, "analyze_label", fail)
        response = client.post(PATH, json={"text": TEXT})
        assert_error(response, 503, "ANALYSIS_UNAVAILABLE")
        assert TEXT not in response.text
        monkeypatch.setattr(main, "analyze_label", analyze)
        assert client.post(PATH, json={"text": TEXT}).status_code == 200


def test_response_budget_has_a_sanitized_error(monkeypatch):
    monkeypatch.setattr(main, "MAX_TEXT_RESPONSE", 500)
    with TestClient(main.app) as client:
        response = client.post(PATH, json={"text": LABEL})
    assert_error(response, 422, "ANALYSIS_RESULT_TOO_LARGE")
    assert TEXT not in response.text
