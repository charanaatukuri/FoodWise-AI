import asyncio
import json
import re
from decimal import Decimal
from typing import Literal
from uuid import UUID, uuid4

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field, ValidationError
from starlette.concurrency import run_in_threadpool
from starlette.datastructures import UploadFile
from starlette.formparsers import MultiPartParser
from starlette.requests import ClientDisconnect

from ocr.windows import MAX_FRAME, recognize, runtime_available
from analysis import analysis_payload, analyze_label
from ingredients.parser import MAX_TEXT_LENGTH
from nutrition import ConsumptionQuantity
from nutrition.consumption import MAX_MASS_OR_VOLUME, MAX_PACKET_OR_SERVING_COUNT
from products import LookupUnavailable, ProductLookup, ProductNotFound, normalize_barcode
from schemas import (
    Envelope, ErrorDetail, ErrorEnvelope, ExtractedField, FieldError,
    Health, Page, ProductResult, Readiness, ScanMetadata, ScanResult, Warning,
)

MAX_IMAGE = 5 * 1024 * 1024
MAX_REQUEST = 16 * 1024 * 1024
MAX_METADATA = 4096
MAX_TEXT_BODY = 128 * 1024
MAX_TEXT_RESPONSE = 4 * 1024 * 1024
TEXT_MEDIA = re.compile(r'application/json(?:\s*;\s*charset\s*=\s*(?:utf-8|"utf-8"))?', re.I)
AMOUNT_PATTERN = r"^(0|[1-9][0-9]{0,6})(\.[0-9]{1,6})?$"
text_admission = asyncio.Semaphore(2)
product_admission = asyncio.Semaphore(4)
product_lookup = ProductLookup()
# Keep this bounded fixture endpoint entirely in memory.
MultiPartParser.spool_max_size = MAX_REQUEST
MEDIA_SIGNATURES = {"image/webp": b"RIFF", "image/jpeg": b"\xff\xd8\xff", "image/png": b"\x89PNG\r\n\x1a\n"}

app = FastAPI(title="FoodWise AI private service", version="1.0.0")


class ApiError(Exception):
    def __init__(self, status, code, key, fields=(), *, retryable=False):
        self.status = status
        self.detail = ErrorDetail(code=code, messageKey=key, fieldErrors=list(fields), retryable=retryable)


def locale_for(header):
    supported = []
    for entry in header.split(","):
        tag, _, parameter = entry.strip().partition(";")
        language = tag.lower().split("-", 1)[0]
        try:
            weight = float(parameter.strip().removeprefix("q=")) if parameter else 1.0
        except ValueError:
            continue
        if language in {"en", "te", "hi"} and 0 < weight <= 1:
            supported.append((weight, language))
    return max(supported, key=lambda item: item[0])[1] if supported else "en"


def context(request):
    try:
        request_id = str(UUID(request.headers.get("x-request-id", "")))
    except ValueError:
        request_id = str(uuid4())
    return request_id, locale_for(request.headers.get("accept-language", ""))


@app.middleware("http")
async def response_headers(request, call_next):
    request.state.request_id, request.state.locale = context(request)
    response = await call_next(request)
    response.headers["X-Request-Id"] = request.state.request_id
    response.headers["Content-Language"] = request.state.locale
    response.headers["Vary"] = "Accept-Language"
    response.headers["Cache-Control"] = "no-store"
    return response


@app.exception_handler(ApiError)
async def api_error(request, exc):
    body = ErrorEnvelope(requestId=request.state.request_id, locale=request.state.locale,
                         error=exc.detail)
    return JSONResponse(body.model_dump(), status_code=exc.status)


def envelope(request, data, warnings=()):
    return {
        "requestId": request.state.request_id, "locale": request.state.locale,
        "warnings": list(warnings), "data": data,
    }


class TextConsumption(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    amount: str = Field(pattern=AMOUNT_PATTERN, max_length=14)
    unit: Literal["packets", "servings", "g", "mL"]


class TextAnalysisRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    text: str = Field(min_length=1, max_length=MAX_TEXT_LENGTH)
    consumption: TextConsumption | None = None


def unique_json_fields(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError("Duplicate JSON field")
        result[key] = value
    return result


def reject_json_constant(_value):
    raise ValueError("Nonfinite JSON constant")


async def read_text_request(request):
    body = bytearray()
    async for chunk in request.stream():
        if len(body) + len(chunk) > MAX_TEXT_BODY:
            raise ApiError(413, "REQUEST_TOO_LARGE", "errors.invalidInput")
        body.extend(chunk)
    raw = json.loads(body.decode("utf-8"), object_pairs_hook=unique_json_fields,
                     parse_constant=reject_json_constant)
    if isinstance(raw, dict) and isinstance(raw.get("text"), str):
        raw["text"].encode("utf-8")  # JSON escapes can encode lone surrogates.
    return TextAnalysisRequest.model_validate(raw)


@app.post(
    "/internal/v1/text-analysis", response_model=Envelope[dict],
    responses={code: {"model": ErrorEnvelope} for code in (400, 413, 415, 422, 429, 503)},
    openapi_extra={"requestBody": {"required": True, "content": {
        "application/json": {"schema": {
            "type": "object", "required": ["text"], "additionalProperties": False,
            "properties": {
                "text": {"type": "string", "minLength": 1, "maxLength": MAX_TEXT_LENGTH},
                "consumption": {"anyOf": [TextConsumption.model_json_schema(), {"type": "null"}]},
            },
        }},
    }}},
)
async def text_analysis(request: Request):
    media = request.headers.get("content-type", "").strip()
    encoding = request.headers.get("content-encoding", "identity").strip().lower()
    if not TEXT_MEDIA.fullmatch(media) or encoding != "identity":
        raise ApiError(415, "UNSUPPORTED_MEDIA_TYPE", "errors.invalidInput")
    length = request.headers.get("content-length")
    if length is not None and (not length.isascii() or not length.isdecimal()):
        raise ApiError(400, "MALFORMED_REQUEST", "errors.invalidInput")
    if length is not None and (len(length) > 18 or int(length) > MAX_TEXT_BODY):
        raise ApiError(413, "REQUEST_TOO_LARGE", "errors.invalidInput")
    if text_admission.locked():
        raise ApiError(429, "TOO_MANY_REQUESTS", "errors.tryAgain", retryable=True)
    async with text_admission:
        try:
            payload = await read_text_request(request)
        except ValidationError:
            raise ApiError(422, "INVALID_INPUT", "errors.invalidInput") from None
        except (ValueError, RecursionError, ClientDisconnect):
            raise ApiError(400, "MALFORMED_REQUEST", "errors.invalidInput") from None
        if not payload.text.strip():
            raise ApiError(422, "INVALID_INPUT", "errors.invalidInput")
        quantity = None
        if payload.consumption is not None:
            amount = Decimal(payload.consumption.amount)
            unit = payload.consumption.unit
            maximum = MAX_PACKET_OR_SERVING_COUNT if unit in {"packets", "servings"} else MAX_MASS_OR_VOLUME
            if amount > maximum:
                raise ApiError(422, "INVALID_INPUT", "errors.invalidInput")
            quantity = ConsumptionQuantity(amount, unit)
        try:
            result = await run_in_threadpool(analyze_label, payload.text, source="manual", consumption=quantity)
            response = JSONResponse(envelope(request, analysis_payload(result, request.state.locale)))
        except Exception:
            # Do not send or log errors that might contain caller text.
            raise ApiError(503, "ANALYSIS_UNAVAILABLE", "errors.analysisUnavailable", retryable=True) from None
        if len(response.body) > MAX_TEXT_RESPONSE:
            raise ApiError(422, "ANALYSIS_RESULT_TOO_LARGE", "errors.invalidInput")
        return response


@app.get(
    "/internal/v1/barcode/{code}", response_model=Envelope[ProductResult],
    responses={status: {"model": ErrorEnvelope} for status in (404, 422, 429, 503)},
)
async def barcode(request: Request, code: str):
    barcode_number = normalize_barcode(code)
    if barcode_number is None:
        raise ApiError(422, "INVALID_BARCODE", "errors.invalidInput")
    if product_admission.locked():
        raise ApiError(429, "TOO_MANY_REQUESTS", "errors.tryAgain", retryable=True)
    async with product_admission:
        try:
            found = await product_lookup.find(barcode_number)
        except ProductNotFound:
            raise ApiError(404, "PRODUCT_NOT_FOUND", "errors.productNotFound") from None
        except LookupUnavailable:
            raise ApiError(503, "PRODUCT_LOOKUP_UNAVAILABLE", "errors.productNotFound", retryable=True) from None
    product = found.product
    return envelope(request, ProductResult(
        barcode=product.barcode, productName=product.name, brands=product.brands, quantity=product.quantity,
        labelText=product.label_text, missing=list(product.missing), omitted=list(product.omitted), savedOn=found.saved_on,
    ))


@app.get("/health/live", response_model=Envelope[Health])
async def live(request: Request):
    return envelope(request, Health(status="up"))


@app.get("/health/ready", response_model=Envelope[Readiness])
async def ready(request: Request):
    available = "ready" if runtime_available() else "disabled"
    return envelope(request, Readiness(status="ready", capabilities={
        "ocr": available, "realOcr": available, "freshness": "disabled", "weather": "disabled",
    }))


def too_large():
    return ApiError(413, "IMAGE_TOO_LARGE", "ocr.imageTooLarge")


async def read_parts(request):
    if request.headers.get("content-type", "").split(";", 1)[0].lower() != "multipart/form-data":
        raise ApiError(415, "UNSUPPORTED_IMAGE_TYPE", "ocr.unsupportedImage")

    async def bounded_stream():
        received = 0
        async for chunk in request.stream():
            received += len(chunk)
            if received > MAX_REQUEST:
                raise too_large()
            yield chunk

    parser = MultiPartParser(request.headers, bounded_stream(), max_files=4, max_fields=1,
                             max_part_size=MAX_METADATA)
    try:
        return await parser.parse()
    except Exception as exc:
        # Abort paths can occur before FormData exists. Close any partial uploads.
        for upload in parser.items:
            if isinstance(upload[1], UploadFile):
                await upload[1].close()
        if isinstance(exc, ApiError):
            raise
        raise ApiError(400, "MALFORMED_REQUEST", "errors.invalidInput") from None


async def validate_parts(form):
    metadata = form.getlist("metadata")
    images = form.getlist("images")
    if set(form) != {"metadata", "images"} or len(metadata) != 1:
        raise ApiError(400, "MALFORMED_REQUEST", "errors.invalidInput")
    if not 1 <= len(images) <= 3:
        raise ApiError(422, "INVALID_IMAGE_COUNT", "ocr.invalidImageCount")

    value = metadata[0]
    if isinstance(value, UploadFile):
        if value.content_type != "application/json":
            raise ApiError(400, "MALFORMED_REQUEST", "errors.invalidInput")
        value = await value.read(MAX_METADATA + 1)
    if len(value) > MAX_METADATA:
        raise ApiError(400, "MALFORMED_REQUEST", "errors.invalidInput")
    try:
        ScanMetadata.model_validate(json.loads(value))
    except (json.JSONDecodeError, UnicodeDecodeError):
        raise ApiError(400, "MALFORMED_REQUEST", "errors.invalidInput") from None
    except ValidationError as exc:
        fields = [
            FieldError(path="/metadata/" + "/".join(map(str, item["loc"])),
                       code="INVALID_VALUE", messageKey="errors.invalidInput")
            for item in exc.errors(include_input=False)
        ]
        raise ApiError(422, "INVALID_INPUT", "errors.invalidInput", fields) from None

    for image in images:
        if not isinstance(image, UploadFile) or image.content_type not in MEDIA_SIGNATURES:
            raise ApiError(415, "UNSUPPORTED_IMAGE_TYPE", "ocr.unsupportedImage")
        if image.size is not None and image.size > MAX_IMAGE:
            raise too_large()
        signature = MEDIA_SIGNATURES[image.content_type]
        prefix = await image.read(12)
        if not prefix.startswith(signature) or (image.content_type == "image/webp" and prefix[8:12] != b"WEBP"):
            raise ApiError(415, "UNSUPPORTED_IMAGE_TYPE", "ocr.unsupportedImage")
    return len(images)


@app.post(
    "/internal/v1/ocr", response_model=Envelope[ScanResult],
    responses={code: {"model": ErrorEnvelope} for code in (400, 413, 415, 422)},
    openapi_extra={"requestBody": {"required": True, "content": {"multipart/form-data": {
        "schema": {"type": "object", "required": ["images", "metadata"], "properties": {
            "images": {"type": "array", "minItems": 1, "maxItems": 3,
                       "items": {"type": "string", "format": "binary"}},
            "metadata": ScanMetadata.model_json_schema(),
        }},
        "encoding": {"metadata": {"contentType": "application/json"}},
    }}}},
)
async def scan(request: Request):
    form = await read_parts(request)
    try:
        count = await validate_parts(form)
    finally:
        await form.close()

    # This fixture is constant and independent of the uploaded image content.
    fixture = ScanResult(
        status="review_required",
        pages=[Page(imageIndex=index, rawText="MOCK FIXTURE · Example snack",
                    qualityIssues=[]) for index in range(count)],
        fields=[ExtractedField(path="/label/productName", rawText="Example snack",
                               value="Example snack", confidence=None, imageIndex=0, bounds=None,
                               requiresConfirmation=True)],
    )
    return envelope(request, fixture, [Warning(code="MOCK_OCR", messageKey="ocr.mockResult")])

raster_admission = asyncio.Semaphore(1)
OCR_LANGUAGES = {"auto": ("eng", "hin", "tel"), "en": ("eng",), "hi": ("hin",), "te": ("tel",)}


@app.post("/internal/ocr/raster", response_model=Envelope[dict])
async def raster_ocr(request: Request, ocrLanguage: str = "auto"):
    if ocrLanguage not in OCR_LANGUAGES:
        raise ApiError(422, "INVALID_OCR_LANGUAGE", "errors.invalidInput")
    if (request.headers.get("content-type") != "application/octet-stream"
            or request.headers.get("content-encoding", "identity") != "identity"):
        raise ApiError(415, "UNSUPPORTED_MEDIA_TYPE", "errors.invalidInput")
    if raster_admission.locked():
        raise ApiError(429, "TOO_MANY_REQUESTS", "errors.tryAgain", retryable=True)
    async with raster_admission:
        frame = bytearray()
        try:
            async with asyncio.timeout(10):
                async for chunk in request.stream():
                    if len(frame) + len(chunk) > MAX_FRAME:
                        raise too_large()
                    frame.extend(chunk)
        except (TimeoutError, ClientDisconnect):
            raise ApiError(400, "INCOMPLETE_RASTER", "errors.invalidInput") from None
        result = await run_in_threadpool(recognize, bytes(frame), OCR_LANGUAGES[ocrLanguage])
        if result.error:
            status = {"invalid_raster": 422, "recognition_timeout": 504,
                      "recognition_failed": 502, "output_limit": 502,
                      "invalid_output_encoding": 502}.get(result.error, 503)
            raise ApiError(status, "OCR_" + result.error.upper(), "ocr.invalidImage" if status == 422
                           else "ocr.unavailable", retryable=status in (502, 504))
        issues = list(result.warnings)
        data = {"rawText": result.text, "recognitionModels": result.recognition_models,
                "status": "recognized" if result.text.strip() else "no_text",
                "mock": False, "qualityIssues": issues, "analysis": None}
        body = envelope(request, data)
        if result.text.strip():
            if len(result.text) <= MAX_TEXT_LENGTH:
                try:
                    parsed = await run_in_threadpool(analyze_label, result.text, source="ocr")
                    data["analysis"] = parsed.to_dict()
                    response = JSONResponse(body)
                    if len(response.body) <= MAX_TEXT_RESPONSE:
                        return response
                except Exception:
                    # Recognition succeeded independently of the optional analysis.
                    pass
            data["analysis"] = None
            issues.append("analysis_unavailable")
        return body
