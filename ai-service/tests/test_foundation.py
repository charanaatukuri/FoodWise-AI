import base64

from fastapi.testclient import TestClient

from main import MAX_IMAGE, app
from schemas import Envelope, ScanResult

client = TestClient(app)
PNG = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2ZkAAAAASUVORK5CYII="
)


def upload(image=PNG, content_type="image/png", metadata=b'{"ocrLanguage":"auto"}'):
    return client.post("/internal/v1/ocr", files=[
        ("images", ("label.png", image, content_type)),
        ("metadata", ("meta.json", metadata, "application/json")),
    ], headers={"Accept-Language": "fr, te-IN;q=0.9, en;q=0.5",
                "X-Request-Id": "89f17bec-09e4-4170-9f11-af1cd519871f"})


def test_health_and_openapi():
    assert client.get("/health/live").json()["data"]["status"] == "up"
    assert client.get("/health/ready").json()["data"]["capabilities"]["realOcr"] == "disabled"
    paths = client.get("/openapi.json").json()["paths"]
    assert "/internal/v1/ocr" in paths


def test_mock_is_explicit_and_preserves_context():
    response = upload()
    assert response.status_code == 200
    parsed = Envelope[ScanResult].model_validate(response.json())
    assert parsed.data.mock
    assert parsed.warnings[0].code == "MOCK_OCR"
    assert parsed.requestId == response.headers["x-request-id"]
    assert parsed.locale == response.headers["content-language"] == "te"


def test_rejects_invalid_media_and_metadata():
    assert upload(b"not an image").status_code == 415
    assert upload(metadata=b'{"ocrLanguage":"invalid"}').status_code == 422
    assert upload(metadata=b"{").status_code == 400


def test_rejects_large_image():
    assert upload(PNG + b"0" * MAX_IMAGE).status_code == 413
