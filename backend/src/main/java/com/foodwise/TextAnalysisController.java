package com.foodwise;

import io.swagger.v3.oas.annotations.Operation;
import jakarta.servlet.http.HttpServletRequest;
import java.io.IOException;
import java.math.BigDecimal;
import java.nio.ByteBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.StandardCharsets;
import java.util.Set;
import java.util.regex.Pattern;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RestController;
import tools.jackson.core.JacksonException;
import tools.jackson.core.StreamReadFeature;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@RestController
final class TextAnalysisController {
    private static final int MAX_TEXT = 16_384;
    private static final Pattern AMOUNT = Pattern.compile("(0|[1-9][0-9]{0,6})(\\.[0-9]{1,6})?");
    private static final Set<String> UNITS = Set.of("packets", "servings", "g", "mL");
    private static final BigDecimal MAX_COUNT = BigDecimal.valueOf(10_000);
    private static final BigDecimal MAX_MEASURE = BigDecimal.valueOf(1_000_000);

    private final FastApiClient client;
    private final JsonMapper json;

    TextAnalysisController(FastApiClient client, JsonMapper json) {
        this.client = client;
        this.json = json;
    }

    @Operation(summary = "Analyze manually supplied label text without saving it")
    @PostMapping(path = TextAnalysisAdmissionFilter.PATH, produces = MediaType.APPLICATION_JSON_VALUE)
    JsonNode analyze(HttpServletRequest request) {
        byte[] body;
        JsonNode root;
        try {
            body = request.getInputStream().readNBytes(TextAnalysisAdmissionFilter.MAX_BYTES + 1);
            if (body.length > TextAnalysisAdmissionFilter.MAX_BYTES) {
                throw new ApiFailure(413, "REQUEST_TOO_LARGE", "errors.invalidInput", false);
            }
            root = readJson(json, body);
        } catch (JacksonException | IOException exception) {
            throw new ApiFailure(400, "MALFORMED_REQUEST", "errors.invalidInput", false);
        }

        if (root == null || root.isMissingNode()) {
            throw new ApiFailure(400, "MALFORMED_REQUEST", "errors.invalidInput", false);
        }
        if (!root.isObject() || !Set.of("text", "consumption").containsAll(root.propertyNames())) throw invalid();
        var textNode = root.path("text");
        if (!textNode.isString()) throw invalid();
        String text = textNode.stringValue();
        if (text.codePoints().anyMatch(code -> code >= Character.MIN_SURROGATE && code <= Character.MAX_SURROGATE)) {
            throw new ApiFailure(400, "MALFORMED_REQUEST", "errors.invalidInput", false);
        }
        if (text.codePointCount(0, text.length()) > MAX_TEXT
                || text.codePoints().allMatch(code ->
                    Character.isWhitespace(code) || Character.isSpaceChar(code) || code == 0x85)) {
            throw invalid();
        }
        var consumption = root.path("consumption");
        boolean hasConsumption = !(consumption.isMissingNode() || consumption.isNull());
        if (hasConsumption) validateConsumption(consumption);
        return client.analyzeText(RequestContext.from(request), body, text, hasConsumption);
    }

    private static void validateConsumption(JsonNode consumption) {
        if (!consumption.isObject() || !Set.copyOf(consumption.propertyNames()).equals(Set.of("amount", "unit"))) {
            throw invalid();
        }
        if (!consumption.get("amount").isString() || !consumption.get("unit").isString()) throw invalid();
        String amount = consumption.get("amount").stringValue();
        String unit = consumption.get("unit").stringValue();
        if (!AMOUNT.matcher(amount).matches() || !UNITS.contains(unit)) throw invalid();
        var maximum = unit.equals("packets") || unit.equals("servings") ? MAX_COUNT : MAX_MEASURE;
        if (new BigDecimal(amount).compareTo(maximum) > 0) throw invalid();
    }

    static JsonNode readJson(JsonMapper json, byte[] bytes) throws CharacterCodingException {
        var text = StandardCharsets.UTF_8.newDecoder().decode(ByteBuffer.wrap(bytes)).toString();
        return json.reader().with(StreamReadFeature.STRICT_DUPLICATE_DETECTION)
            .with(DeserializationFeature.FAIL_ON_TRAILING_TOKENS).readTree(text);
    }

    private static ApiFailure invalid() {
        return new ApiFailure(422, "INVALID_INPUT", "errors.invalidInput", false);
    }
}
