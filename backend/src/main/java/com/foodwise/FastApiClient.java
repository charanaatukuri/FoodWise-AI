package com.foodwise;

import java.net.http.HttpClient;
import java.net.http.HttpTimeoutException;
import java.net.SocketTimeoutException;
import java.time.Duration;
import java.util.ArrayDeque;
import java.util.List;
import java.util.Set;
import java.util.regex.Pattern;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@Component
class FastApiClient {
    private static final int MAX_TEXT_RESPONSE = 4 * 1024 * 1024;
    private static final int MAX_PRODUCT_RESPONSE = 256 * 1024;
    private static final Duration TEXT_TIMEOUT = Duration.ofSeconds(10);
    private static final Set<String> ANALYSIS_STATUSES = Set.of("complete", "partial", "unavailable", "ambiguous");
    private static final Set<String> ANALYSIS_FIELDS = Set.of("schema_version", "status", "source",
        "original_text", "normalized_text", "ingredients", "allergens", "nutrition", "whole_packet",
        "consumption", "warnings");
    private static final Set<String> DECIMAL_FIELDS = Set.of("value", "normalized_value", "normalized_amount", "multiplier");
    private static final Pattern DECIMAL = Pattern.compile("-?[0-9]+(?:\\.[0-9]+)?(?:[eE][+-]?[0-9]+)?");
    private final RestClient healthClient;
    private final RestClient scanClient;
    private final RestClient textClient;
    private final RestClient productClient;
    private final JsonMapper json;

    FastApiClient(@Value("${foodwise.ai-url}") String baseUrl, JsonMapper json) {
        this.json = json;
        var builder = RestClient.builder();
        var http = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1)
            .connectTimeout(Duration.ofSeconds(2)).build();
        healthClient = client(builder, http, baseUrl, Duration.ofSeconds(2));
        scanClient = client(builder, http, baseUrl, Duration.ofSeconds(30));
        textClient = client(builder, http, baseUrl, TEXT_TIMEOUT);
        // The private service gives Open Food Facts five seconds.
        productClient = client(builder, http, baseUrl, Duration.ofSeconds(7));
    }

    private RestClient client(RestClient.Builder builder, HttpClient http, String baseUrl, Duration timeout) {
        var factory = new JdkClientHttpRequestFactory(http);
        factory.setReadTimeout(timeout);
        return builder.clone().baseUrl(baseUrl).requestFactory(factory).build();
    }

    boolean ready(RequestContext context) {
        try {
            var result = healthClient.get().uri("/health/ready")
                .header("X-Request-Id", context.requestId()).header("Accept-Language", context.locale())
                .retrieve().body(new ParameterizedTypeReference<ApiContract.Envelope<ApiContract.Readiness>>() {});
            return result != null && result.data() != null &&
                "ready".equals(result.data().capabilities().get("ocr"));
        } catch (RestClientException exception) {
            return false;
        }
    }

    ApiContract.ScanResult scan(RequestContext context, List<LabelImages.Image> images,
                                ApiContract.ScanMetadata metadata) {
        var pages = new java.util.ArrayList<ApiContract.Page>();
        for (var image : images) {
            try {
                var page = scanClient.post().uri("/internal/ocr/raster?ocrLanguage={language}", metadata.ocrLanguage())
                    .header("X-Request-Id", context.requestId()).header("Accept-Language", context.locale())
                    .contentType(MediaType.APPLICATION_OCTET_STREAM).body(image.bytes())
                    .exchange((request, response) -> {
                        int status = response.getStatusCode().value();
                        byte[] bytes = response.getBody().readNBytes((status == 200 ? MAX_TEXT_RESPONSE : 4096) + 1);
                        if (bytes.length > (status == 200 ? MAX_TEXT_RESPONSE : 4096)) throw ApiFailure.unavailable();
                        var envelope = json.readTree(bytes);
                        if (envelope == null || !textEquals(envelope.path("locale"), context.locale())
                                || !textEquals(envelope.path("requestId"), context.requestId()))
                            throw ApiFailure.unavailable();
                        if (status != 200) {
                            if (status == 429) throw new ApiFailure(429, "TOO_MANY_REQUESTS", "errors.tryAgain", true);
                            String code = envelope.path("error").path("code").asText();
                            if (Set.of(422, 502, 503, 504).contains(status) && code.matches("OCR_[A-Z_]{1,48}|INVALID_IMAGE"))
                                throw new ApiFailure(status, code, "errors.analysisUnavailable", status >= 500);
                            throw ApiFailure.unavailable();
                        }
                        var data = envelope.path("data");
                        if (!data.path("mock").isBoolean() || data.path("mock").asBoolean()
                            || !Set.of("recognized", "no_text").contains(data.path("status").asText())
                            || !data.path("rawText").isString() || !data.has("analysis")
                            || !(data.path("analysis").isNull() || data.path("analysis").isObject()))
                            throw ApiFailure.unavailable();
                        var text = data.path("rawText").asText();
                        var analysis = data.path("analysis");
                        if (text.isBlank() != textEquals(data.path("status"), "no_text")
                                || (!analysis.isNull() && (!textEquals(analysis.path("source"), "ocr")
                                || !textEquals(analysis.path("original_text"), text)
                                || !validStatus(analysis.path("status"))))) throw ApiFailure.unavailable();
                        return new ApiContract.Page(pages.size(), data.path("status").asText(), data.path("rawText").asText(),
                            strings(data.path("qualityIssues")), strings(data.path("recognitionModels")), data.path("analysis"));
                    });
                pages.add(page);
            } catch (RestClientException exception) {
                if (exception.getMostSpecificCause() instanceof HttpTimeoutException)
                    throw new ApiFailure(504, "ANALYSIS_TIMEOUT", "errors.analysisTimeout", true);
                throw ApiFailure.unavailable();
            } catch (JacksonException exception) {
                throw ApiFailure.unavailable();
            }
        }
        String status = pages.stream().allMatch(page -> page.rawText().isBlank()) ? "retake_recommended" : "review_required";
        return new ApiContract.ScanResult(status, false, "ocr.reviewRequired", pages, List.of());
    }

    ApiContract.Product product(RequestContext context, String code) {
        try {
            return productClient.get().uri("/internal/v1/barcode/{code}", code)
                .header("X-Request-Id", context.requestId()).header("Accept-Language", context.locale())
                .exchange((request, response) -> {
                    int status = response.getStatusCode().value();
                    if (status == 429) throw new ApiFailure(429, "TOO_MANY_REQUESTS", "errors.tryAgain", true);
                    byte[] bytes = response.getBody().readNBytes(MAX_PRODUCT_RESPONSE + 1);
                    if (bytes.length > MAX_PRODUCT_RESPONSE) throw productUnavailable();
                    var envelope = json.readTree(bytes);
                    if (envelope == null) throw productUnavailable();
                    var error = envelope.path("error").path("code");
                    if (status == 404 && textEquals(error, "PRODUCT_NOT_FOUND"))
                        throw new ApiFailure(404, "PRODUCT_NOT_FOUND", "errors.productNotFound", false);
                    if (status == 422 && textEquals(error, "INVALID_BARCODE")) throw invalidBarcode();
                    var data = envelope.path("data");
                    if (status != 200 || !data.path("barcode").isString() || !data.path("labelText").isString()
                            || !textEquals(data.path("source"), "open_food_facts")
                            || !data.path("missing").isArray() || !data.path("omitted").isArray())
                        throw productUnavailable();
                    return new ApiContract.Product(data.path("barcode").stringValue(), optional(data.path("productName")),
                        optional(data.path("brands")), optional(data.path("quantity")), data.path("labelText").stringValue(),
                        strings(data.path("missing")), strings(data.path("omitted")), "open_food_facts",
                        optional(data.path("savedOn")));
                });
        } catch (RestClientException | JacksonException exception) {
            throw productUnavailable();
        }
    }

    private static String optional(JsonNode node) {
        return node.isString() ? node.stringValue() : null;
    }

    static ApiFailure invalidBarcode() {
        return new ApiFailure(422, "INVALID_BARCODE", "errors.invalidInput", false);
    }

    private static ApiFailure productUnavailable() {
        return new ApiFailure(503, "PRODUCT_LOOKUP_UNAVAILABLE", "errors.productNotFound", true);
    }

    private static List<String> strings(JsonNode array) {
        if (!array.isArray()) throw ApiFailure.unavailable();
        var values = new java.util.ArrayList<String>();
        for (var item : array) {
            if (!item.isString()) throw ApiFailure.unavailable();
            values.add(item.asText());
        }
        return values;
    }

    JsonNode analyzeText(RequestContext context, byte[] body, String labelText, boolean hasConsumption) {
        long started = System.nanoTime();
        try {
            return textClient.post().uri("/internal/v1/text-analysis")
                .header("X-Request-Id", context.requestId()).header("Accept-Language", context.locale())
                .contentType(MediaType.APPLICATION_JSON).body(body).exchange((request, response) -> {
                    int status = response.getStatusCode().value();
                    if (status == 429) throw new ApiFailure(429, "TOO_MANY_REQUESTS", "errors.tryAgain", true);
                    if (status != 200 && status != 422) throw textUnavailable();
                    var headers = response.getHeaders();
                    String type = headers.getFirst(HttpHeaders.CONTENT_TYPE);
                    String encoding = headers.getFirst(HttpHeaders.CONTENT_ENCODING);
                    if (type == null || !TextAnalysisAdmissionFilter.JSON_MEDIA.matcher(type.strip()).matches()
                            || (encoding != null && !"identity".equalsIgnoreCase(encoding.strip()))
                            || headers.getContentLength() > MAX_TEXT_RESPONSE) {
                        throw textUnavailable();
                    }
                    byte[] bytes = response.getBody().readNBytes(MAX_TEXT_RESPONSE + 1);
                    if (textDeadlineReached(started)) throw textTimeout();
                    if (bytes.length > MAX_TEXT_RESPONSE) throw textUnavailable();
                    JsonNode envelope = TextAnalysisController.readJson(json, bytes);
                    if (envelope == null || !envelope.isObject()
                            || !textEquals(envelope.path("requestId"), context.requestId())
                            || !textEquals(envelope.path("locale"), context.locale())) {
                        throw textUnavailable();
                    }
                    if (status == 422) {
                        if (textEquals(envelope.path("error").path("code"), "ANALYSIS_RESULT_TOO_LARGE")) {
                            throw new ApiFailure(422, "ANALYSIS_RESULT_TOO_LARGE", "errors.invalidInput", false);
                        }
                        throw textUnavailable();
                    }
                    if (validTextResult(envelope, labelText, hasConsumption)) return envelope;
                    throw textUnavailable();
                });
        } catch (RestClientException exception) {
            var cause = exception.getMostSpecificCause();
            // The JDK request factory closes a stalled response stream at its deadline.
            // That close can surface as a generic I/O failure after headers have arrived.
            if (cause instanceof HttpTimeoutException || cause instanceof SocketTimeoutException
                    || textDeadlineReached(started)) {
                throw textTimeout();
            }
            throw textUnavailable();
        } catch (JacksonException exception) {
            throw textUnavailable();
        }
    }

    private static boolean validTextResult(JsonNode envelope, String labelText, boolean hasConsumption) {
        if (!Set.copyOf(envelope.propertyNames()).equals(Set.of("requestId", "locale", "warnings", "data"))
                || !envelope.path("warnings").isArray()) return false;
        for (var warning : envelope.path("warnings")) {
            if (!warning.path("code").isString() || !warning.path("messageKey").isString()) return false;
        }
        var data = envelope.path("data");
        var version = data.path("schema_version");
        if (!data.isObject() || !Set.copyOf(data.propertyNames()).equals(ANALYSIS_FIELDS)
                || !version.isIntegralNumber() || !"1".equals(version.asText())
                || !textEquals(data.path("source"), "manual")
                || !textEquals(data.path("original_text"), labelText) || !data.path("normalized_text").isString()
                || !validStatus(data.path("status")) || !data.path("warnings").isArray()) return false;
        if (!section(data.path("ingredients"), "ingredients", "warnings")
                || !section(data.path("allergens"), "statements", "warnings")
                || !section(data.path("nutrition"), "values", "package_measures", "warnings")
                || !section(data.path("whole_packet"), "nutrients", "package_measures", "warnings")) return false;
        var consumed = data.path("consumption");
        return (hasConsumption ? validConsumptionResult(consumed)
                               : consumed.isNull()) && validDecimalFields(data);
    }

    private static boolean validConsumptionResult(JsonNode consumed) {
        var data = consumed.path("data");
        return section(consumed, "nutrients", "warnings")
            && decimalString(data.path("requested").path("amount"))
            && data.path("requested").path("unit").isString()
            && decimalString(data.path("normalized_amount")) && data.path("normalized_unit").isString();
    }

    private static boolean section(JsonNode section, String... arrays) {
        var data = section.path("data");
        if (!section.isObject() || !Set.copyOf(section.propertyNames()).equals(Set.of("status", "data"))
                || !validStatus(section.path("status")) || !data.isObject()) return false;
        for (String array : arrays) {
            if (!data.path(array).isArray()) return false;
            for (var item : data.path(array)) {
                if (!item.isObject()) return false;
            }
        }
        return true;
    }

    private static boolean validStatus(JsonNode node) {
        return node.isString() && ANALYSIS_STATUSES.contains(node.stringValue());
    }

    private static boolean validDecimalFields(JsonNode data) {
        var pending = new ArrayDeque<JsonNode>();
        pending.push(data);
        while (!pending.isEmpty()) {
            var node = pending.pop();
            for (var field : node.properties()) {
                var value = field.getValue();
                if (DECIMAL_FIELDS.contains(field.getKey()) && !value.isNull() && !decimalString(value)) return false;
                if ("percentages".equals(field.getKey())) {
                    if (!value.isArray()) return false;
                    for (var item : value) {
                        if (!decimalString(item)) return false;
                    }
                }
                if (value.isObject() || value.isArray()) pending.push(value);
            }
            if (node.isArray()) {
                for (var item : node) {
                    if (item.isObject() || item.isArray()) pending.push(item);
                }
            }
        }
        return true;
    }

    private static boolean decimalString(JsonNode node) {
        return node.isString() && node.stringValue().length() <= 128 && DECIMAL.matcher(node.stringValue()).matches();
    }

    private static boolean textEquals(JsonNode node, String expected) {
        return node.isString() && expected.equals(node.stringValue());
    }

    private static ApiFailure textUnavailable() {
        return new ApiFailure(503, "ANALYSIS_UNAVAILABLE", "errors.analysisUnavailable", true);
    }

    private static boolean textDeadlineReached(long started) {
        return System.nanoTime() - started >= TEXT_TIMEOUT.toNanos();
    }

    private static ApiFailure textTimeout() {
        return new ApiFailure(504, "ANALYSIS_TIMEOUT", "errors.analysisTimeout", true);
    }
}
