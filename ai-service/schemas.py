from typing import Generic, Literal, TypeVar

from pydantic import BaseModel, ConfigDict, Field

Locale = Literal["en", "te", "hi"]
Payload = TypeVar("Payload")


class Warning(BaseModel):
    code: str
    messageKey: str


class Envelope(BaseModel, Generic[Payload]):
    requestId: str
    locale: Locale
    warnings: list[Warning] = Field(default_factory=list)
    data: Payload


class ProductResult(BaseModel):
    barcode: str
    productName: str | None
    brands: str | None
    quantity: str | None
    labelText: str
    missing: list[Literal["ingredients", "nutrition"]]
    omitted: list[str]
    source: Literal["open_food_facts"] = "open_food_facts"
    savedOn: str | None


class FieldError(BaseModel):
    path: str
    code: str
    messageKey: str


class ErrorDetail(BaseModel):
    code: str
    messageKey: str
    retryable: bool = False
    fieldErrors: list[FieldError] = Field(default_factory=list)


class ErrorEnvelope(BaseModel):
    requestId: str
    locale: Locale
    error: ErrorDetail


class Health(BaseModel):
    status: Literal["up"]


class Readiness(BaseModel):
    status: Literal["ready"]
    capabilities: dict[str, Literal["ready", "disabled"]]


class ScanMetadata(BaseModel):
    model_config = ConfigDict(extra="forbid")
    ocrLanguage: Literal["auto", "en", "te", "hi"]


class Page(BaseModel):
    imageIndex: int
    rawText: str
    qualityIssues: list[str]


class ExtractedField(BaseModel):
    path: str
    rawText: str
    value: str
    confidence: float | None
    imageIndex: int
    bounds: list[float] | None
    requiresConfirmation: bool


class ScanResult(BaseModel):
    status: Literal["review_required"]
    mock: Literal[True] = True
    messageKey: Literal["ocr.mockResult"] = "ocr.mockResult"
    pages: list[Page]
    fields: list[ExtractedField]
