package com.foodwise;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import java.util.List;
import java.util.Map;

final class ApiContract {
    private ApiContract() {}

    record Envelope<T>(String requestId, String locale, List<Warning> warnings, T data) {}
    record Warning(String code, String messageKey) {}
    record ErrorEnvelope(String requestId, String locale, ErrorDetail error) {}
    record ErrorDetail(String code, String messageKey, boolean retryable, List<FieldError> fieldErrors) {}
    record FieldError(String path, String code, String messageKey) {}
    record Health(String status) {}
    record Readiness(String status, Map<String, String> capabilities) {}
    record ScanMetadata(@NotNull @Pattern(regexp = "auto|en|te|hi") String ocrLanguage) {}
    record ScanResult(String status, boolean mock, String messageKey, List<Page> pages, List<Field> fields) {}
    record Page(int imageIndex, String status, String rawText, List<String> qualityIssues, List<String> recognitionModels, tools.jackson.databind.JsonNode analysis) {}
    record Field(String path, String rawText, String value, Double confidence, int imageIndex,
                 List<Double> bounds, boolean requiresConfirmation) {}

    record Product(String barcode, String productName, String brands, String quantity, String labelText,
                   List<String> missing, List<String> omitted, String source, String savedOn) {}
}
