package com.foodwise;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Map;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test-no-db")
class TextAnalysisEndpointsTests {
    private static final String PATH = "/api/food/text-analysis";
    private static final String LABEL = "सामग्री: सिट्रिक अम्ल";
    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final AtomicInteger CALLS = new AtomicInteger();
    private static final java.util.concurrent.ExecutorService EXECUTOR = Executors.newFixedThreadPool(4);
    private static final HttpServer UPSTREAM = startStub();
    private static volatile String mode = "success";
    private static volatile CountDownLatch entered;
    private static volatile CountDownLatch release;

    @LocalServerPort int port;
    private final HttpClient http = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1)
        .connectTimeout(Duration.ofSeconds(2)).build();

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) {
        registry.add("foodwise.ai-url", () -> "http://127.0.0.1:" + UPSTREAM.getAddress().getPort());
    }

    @BeforeEach
    void reset() {
        mode = "success";
        CALLS.set(0);
    }

    @AfterAll
    static void stopStub() {
        UPSTREAM.stop(0);
        EXECUTOR.shutdownNow();
    }

    @Test
    void forwardsUtf8RequestWithResolvedLocaleAndReturnsVersionedEvidence() throws Exception {
        var response = post(Map.of("text", LABEL, "consumption", Map.of("amount", "0.50", "unit", "packets")));
        assertEquals(200, response.statusCode());
        var envelope = JSON.readTree(response.body());
        assertEquals(response.headers().firstValue("X-Request-Id").orElseThrow(), envelope.path("requestId").asText());
        assertEquals("hi", envelope.path("locale").asText());
        assertEquals("hi", response.headers().firstValue("Content-Language").orElseThrow());
        assertEquals("no-store", response.headers().firstValue("Cache-Control").orElseThrow());
        var data = envelope.path("data");
        assertEquals("manual", data.path("source").asText());
        assertEquals(LABEL, data.path("original_text").asText());
        assertEquals(1, data.path("schema_version").asInt());
        var statement = data.path("allergens").path("data").path("statements").get(0);
        assertEquals("precautionary", statement.path("kind").asText());
        assertEquals(0, statement.path("allergens").size());
        assertEquals("soy", statement.path("alternative_groups").get(0).path("allergens").get(1).asText());
        assertEquals("दूध या सोया हो सकता है", statement.path("original_text").asText());
        var nutrition = data.path("nutrition").path("data");
        assertEquals("mass", nutrition.path("package_measures").get(0).path("expected_dimension").asText());
        assertEquals("contradictory_package_unit", nutrition.path("warnings").get(0).path("code").asText());
        assertEquals("0.1250", data.path("consumption").path("data").path("nutrients").get(0).path("value").stringValue());
        assertEquals(1, CALLS.get());
    }

    @Test
    void rejectsInvalidInputsBeforeCallingUpstream() throws Exception {
        assertError(post(Map.of("text", LABEL, "source", "ocr")), 422, "INVALID_INPUT");
        assertError(post(Map.of("text", " \t")), 422, "INVALID_INPUT");
        assertError(post(Map.of("text", "𑀓".repeat(16_385))), 422, "INVALID_INPUT");
        assertError(post(Map.of("text", LABEL, "consumption", Map.of("amount", 1, "unit", "g"))),
            422, "INVALID_INPUT");
        assertError(post(Map.of("text", LABEL, "consumption", Map.of("amount", "1", "unit", "kg"))),
            422, "INVALID_INPUT");
        assertError(post(Map.of("text", LABEL, "consumption", Map.of("amount", "10001", "unit", "packets"))),
            422, "INVALID_INPUT");
        assertError(post(Map.of("text", LABEL, "consumption", Map.of("amount", "0.1234567", "unit", "g"))),
            422, "INVALID_INPUT");
        assertError(send(PATH, "{\"text\":\"one\",\"text\":\"two\"}"), 400, "MALFORMED_REQUEST");
        assertError(send(PATH, "{\"text\":\"one\"}{}"), 400, "MALFORMED_REQUEST");
        assertError(send(PATH, "{\"text\":\"\\ud800\"}"), 400, "MALFORMED_REQUEST");
        assertError(send(PATH, ""), 400, "MALFORMED_REQUEST");
        assertEquals(0, CALLS.get());
    }

    @Test
    void rejectsUnsupportedMediaAndBothDeclaredAndStreamingOversizeBodies() throws Exception {
        var wrong = HttpRequest.newBuilder(uri(PATH)).header("Content-Type", "multipart/form-data; boundary=test")
            .POST(HttpRequest.BodyPublishers.ofString("not multipart")).build();
        assertError(http.send(wrong, HttpResponse.BodyHandlers.ofString()), 415, "UNSUPPORTED_MEDIA_TYPE");
        var encoded = request(PATH).header("Content-Encoding", "gzip")
            .POST(HttpRequest.BodyPublishers.ofString("{}")).build();
        assertError(http.send(encoded, HttpResponse.BodyHandlers.ofString()), 415, "UNSUPPORTED_MEDIA_TYPE");
        String oversized = " ".repeat(128 * 1024 + 1);
        assertError(send(PATH, oversized), 413, "REQUEST_TOO_LARGE");
        var unknownLength = HttpRequest.BodyPublishers.fromPublisher(HttpRequest.BodyPublishers.ofString(oversized));
        var chunked = request(PATH).POST(unknownLength).build();
        assertError(http.send(chunked, HttpResponse.BodyHandlers.ofString()), 413, "REQUEST_TOO_LARGE");
        assertEquals(0, CALLS.get());
        assertEquals(200, post(Map.of("text", "𑀓".repeat(16_384))).statusCode());
    }

    @Test
    void rejectsMalformedUpstreamAndKeepsErrorsAndProvenancePrivate() throws Exception {
        for (String bad : new String[]{"unavailable", "invalid-json", "wrong-id", "wrong-source", "numeric-decimal",
                                        "wrong-version", "bad-section", "oversized"}) {
            mode = bad;
            assertError(post(Map.of("text", LABEL)), 503, "ANALYSIS_UNAVAILABLE");
        }
        mode = "busy";
        assertError(post(Map.of("text", LABEL)), 429, "TOO_MANY_REQUESTS");
        mode = "too-complex";
        assertError(post(Map.of("text", LABEL)), 422, "ANALYSIS_RESULT_TOO_LARGE");
        mode = "success";
        assertEquals(200, post(Map.of("text", LABEL)).statusCode());
    }

    @Test
    void admissionReleasesAfterSaturationAndDoesNotBlockLiveness() throws Exception {
        entered = new CountDownLatch(2);
        release = new CountDownLatch(1);
        mode = "hold";
        var body = JSON.writeValueAsString(Map.of("text", LABEL));
        var first = http.sendAsync(request(PATH).POST(HttpRequest.BodyPublishers.ofString(body)).build(),
            HttpResponse.BodyHandlers.ofString());
        var second = http.sendAsync(request(PATH).POST(HttpRequest.BodyPublishers.ofString(body)).build(),
            HttpResponse.BodyHandlers.ofString());
        try {
            assertTrue(entered.await(5, TimeUnit.SECONDS));
            assertError(send("/api/food/text-analysi%73;source=test", body), 429, "TOO_MANY_REQUESTS");
            assertEquals(200, http.send(HttpRequest.newBuilder(uri("/api/health/live")).build(),
                HttpResponse.BodyHandlers.discarding()).statusCode());
        } finally {
            release.countDown();
        }
        assertEquals(200, first.get(5, TimeUnit.SECONDS).statusCode());
        assertEquals(200, second.get(5, TimeUnit.SECONDS).statusCode());
        mode = "success";
        assertEquals(200, post(Map.of("text", LABEL)).statusCode());
    }

    @Test
    void stalledUpstreamBodyTimesOutAndDoesNotKeepAnAdmissionSlot() throws Exception {
        release = new CountDownLatch(1);
        mode = "timeout";
        try {
            assertError(post(Map.of("text", LABEL)), 504, "ANALYSIS_TIMEOUT");
        } finally {
            release.countDown();
        }
        mode = "success";
        assertEquals(200, post(Map.of("text", LABEL)).statusCode());
    }

    private HttpRequest.Builder request(String path) {
        return HttpRequest.newBuilder(uri(path)).timeout(Duration.ofSeconds(18))
            .header("Content-Type", "application/json; charset=UTF-8").header("Accept-Language", "hi-IN");
    }

    private URI uri(String path) {
        return URI.create("http://127.0.0.1:" + port + path);
    }

    private HttpResponse<String> post(Map<String, Object> body) throws Exception {
        return send(PATH, JSON.writeValueAsString(body));
    }

    private HttpResponse<String> send(String path, String body) throws Exception {
        return http.send(request(path).POST(HttpRequest.BodyPublishers.ofString(body)).build(),
            HttpResponse.BodyHandlers.ofString());
    }

    private static void assertError(HttpResponse<String> response, int status, String code) {
        assertEquals(status, response.statusCode(), code);
        var error = JSON.readTree(response.body());
        assertEquals(code, error.path("error").path("code").asText());
        assertEquals(response.headers().firstValue("X-Request-Id").orElseThrow(), error.path("requestId").asText());
        assertFalse(response.body().contains(LABEL));
    }

    private static HttpServer startStub() {
        try {
            var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
            server.createContext("/internal/v1/text-analysis", TextAnalysisEndpointsTests::reply);
            server.setExecutor(EXECUTOR);
            server.start();
            return server;
        } catch (IOException exception) {
            throw new IllegalStateException("Could not start local test upstream", exception);
        }
    }

    private static void reply(HttpExchange exchange) throws IOException {
        try (exchange) {
            CALLS.incrementAndGet();
            var payload = JSON.readTree(exchange.getRequestBody().readAllBytes());
            var behavior = mode;
            if ("hold".equals(behavior)) {
                entered.countDown();
                try {
                    if (!release.await(8, TimeUnit.SECONDS)) throw new IOException("Test hold exceeded deadline");
                } catch (InterruptedException exception) {
                    Thread.currentThread().interrupt();
                    throw new IOException(exception);
                }
            }
            var envelope = JSON.createObjectNode()
                .put("requestId", exchange.getRequestHeaders().getFirst("X-Request-Id"))
                .put("locale", exchange.getRequestHeaders().getFirst("Accept-Language"));
            envelope.putArray("warnings");
            switch (behavior) {
                case "unavailable" -> sendStub(exchange, 503, LABEL);
                case "busy" -> sendStub(exchange, 429, LABEL);
                case "invalid-json" -> sendStub(exchange, 200, "{" + LABEL);
                case "oversized" -> sendStub(exchange, 200, " ".repeat(4 * 1024 * 1024 + 1));
                case "timeout" -> {
                    exchange.getResponseHeaders().set("Content-Type", "application/json");
                    exchange.sendResponseHeaders(200, 0);
                    exchange.getResponseBody().write('{');
                    exchange.getResponseBody().flush();
                    try {
                        release.await(15, TimeUnit.SECONDS);
                    } catch (InterruptedException exception) {
                        Thread.currentThread().interrupt();
                    }
                }
                case "too-complex" -> {
                    envelope.putObject("error").put("code", "ANALYSIS_RESULT_TOO_LARGE");
                    sendStub(exchange, 422, JSON.writeValueAsString(envelope));
                }
                default -> success(exchange, payload, envelope, behavior);
            }
        }
    }

    private static void success(HttpExchange exchange, JsonNode payload, ObjectNode envelope, String behavior)
            throws IOException {
        var label = payload.path("text").stringValue();
        var data = envelope.putObject("data")
            .put("schema_version", "wrong-version".equals(behavior) ? 2 : 1)
            .put("source", "wrong-source".equals(behavior) ? "ocr" : "manual")
            .put("status", "complete")
            .put("original_text", label).put("normalized_text", label);
        data.putArray("warnings");
        section(data, "ingredients", "ingredients", "warnings");
        var allergens = section(data, "allergens", "statements", "warnings");
        var statement = allergens.withArray("statements").addObject()
            .put("kind", "precautionary").put("original_text", "दूध या सोया हो सकता है");
        statement.putArray("allergens");
        statement.putArray("alternative_groups").addObject().putArray("allergens").add("milk").add("soy");
        var nutrition = section(data, "nutrition", "values", "package_measures", "warnings");
        nutrition.withArray("package_measures").addObject().put("expected_dimension", "mass");
        nutrition.withArray("warnings").addObject().put("code", "contradictory_package_unit");
        var packet = section(data, "whole_packet", "nutrients", "package_measures", "warnings");
        if ("numeric-decimal".equals(behavior)) packet.withArray("nutrients").addObject().put("value", 0.25);
        if ("bad-section".equals(behavior)) packet.remove("nutrients");
        if ("wrong-id".equals(behavior)) envelope.put("requestId", "wrong");
        if (payload.hasNonNull("consumption")) {
            var consumed = section(data, "consumption", "nutrients", "warnings");
            consumed.set("requested", payload.path("consumption"));
            consumed.put("normalized_amount", "0.50").put("normalized_unit", "packets");
            consumed.withArray("nutrients").addObject().put("value", "0.1250");
        } else {
            data.putNull("consumption");
        }
        sendStub(exchange, 200, JSON.writeValueAsString(envelope));
    }

    private static ObjectNode section(ObjectNode root, String name, String... fields) {
        var section = root.putObject(name).put("status", "complete").putObject("data");
        for (String field : fields) section.putArray(field);
        return section;
    }

    private static void sendStub(HttpExchange exchange, int status, String body) throws IOException {
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().set("Content-Type", "application/json");
        exchange.sendResponseHeaders(status, bytes.length);
        exchange.getResponseBody().write(bytes);
    }
}
