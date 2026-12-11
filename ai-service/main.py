import json
from uuid import UUID, uuid4

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from pydantic import ValidationError
from starlette.datastructures import UploadFile
from starlette.formparsers import MultiPartParser

from schemas import (
    Envelope, ErrorDetail, ErrorEnvelope, ExtractedField, FieldError,
    Health, Page, Readiness, ScanMetadata, ScanResult, Warning,
)

MAX_IMAGE = 5 * 1024 * 1024
MAX_REQUEST = 16 * 1024 * 1024
MAX_METADATA = 4096
# Keep this bounded fixture endpoint entirely in memory.
MultiPartParser.spool_max_size = MAX_REQUEST
MEDIA_SIGNATURES = {"image/webp": b"RIFF", "image/jpeg": b"\xff\xd8\xff", "image/png": b"\x89PNG\r\n\x1a\n"}

app = FastAPI(title="FoodWise AI private fixture service", version="1.0.0")


class ApiError(Exception):
    def __init__(self, status, code, key, fields=()):
        self.status = status
        self.detail = ErrorDetail(code=code, messageKey=key, fieldErrors=list(fields))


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


@app.get("/health/live", response_model=Envelope[Health])
async def live(request: Request):
    return envelope(request, Health(status="up"))


@app.get("/health/ready", response_model=Envelope[Readiness])
async def ready(request: Request):
    return envelope(request, Readiness(status="ready", capabilities={
        "ocr": "ready", "realOcr": "disabled", "freshness": "disabled", "weather": "disabled",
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
