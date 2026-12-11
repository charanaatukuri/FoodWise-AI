package com.foodwise;

final class ApiFailure extends RuntimeException {
    final int status;
    final String code;
    final String messageKey;
    final boolean retryable;

    ApiFailure(int status, String code, String messageKey, boolean retryable) {
        super(code);
        this.status = status;
        this.code = code;
        this.messageKey = messageKey;
        this.retryable = retryable;
    }

    static ApiFailure invalidImage() {
        return new ApiFailure(422, "INVALID_IMAGE", "ocr.invalidImage", false);
    }

    static ApiFailure unavailable() {
        return new ApiFailure(503, "OCR_UNAVAILABLE", "errors.analysisUnavailable", true);
    }
}
