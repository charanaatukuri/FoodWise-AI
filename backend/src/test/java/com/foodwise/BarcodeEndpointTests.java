package com.foodwise;

import com.sun.net.httpserver.HttpServer;
import java.net.InetSocketAddress;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import tools.jackson.databind.json.JsonMapper;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test-no-db")
class BarcodeEndpointTests {
    private static final String CODE = "8901764092206";
    private static final String PRODUCT = """
        {"barcode":"8901764092206","productName":"आम पेय","brands":null,"quantity":"600 ml",
         "labelText":"Ingredients: Water, sugar","missing":["nutrition"],"omitted":[],
         "source":"open_food_facts","savedOn":null}""";
    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final AtomicInteger CALLS = new AtomicInteger();
    private static final HttpServer UPSTREAM = startStub();
    private static volatile int status;
    private static volatile String body;
    private static volatile String requestId;

    @LocalServerPort int port;
    private final HttpClient http = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1)
        .connectTimeout(Duration.ofSeconds(2)).build();

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) {
        registry.add("foodwise.ai-url", () -> "http://127.0.0.1:" + UPSTREAM.getAddress().getPort());
    }

    @BeforeEach
    void reset() {
        status = 200;
        body = "{\"data\":" + PRODUCT + "}";
        CALLS.set(0);
    }

    @AfterAll
    static void stopStub() {
        UPSTREAM.stop(0);
    }

    @Test
    void returnsTheProductWithTheResolvedLocale() throws Exception {
        var response = get(CODE);
        assertEquals(200, response.statusCode());
        var envelope = JSON.readTree(response.body());
        assertEquals("hi", envelope.path("locale").asText());
        assertEquals(requestId, envelope.path("requestId").asText());
        var data = envelope.path("data");
        assertEquals("आम पेय", data.path("productName").asText());
        assertTrue(data.path("brands").isNull());
        assertEquals("nutrition", data.path("missing").get(0).asText());
        assertEquals("Ingredients: Water, sugar", data.path("labelText").asText());
    }

    @Test
    void rejectsBadCodesBeforeCallingUpstream() throws Exception {
        for (String code : new String[]{"123", "89017640922061", "890176409220a", "०१२३४५६७"}) {
            assertEquals(422, get(code).statusCode(), code);
        }
        assertEquals(0, CALLS.get());
    }

    @Test
    void mapsUpstreamFailures() throws Exception {
        assertFailure(404, "{\"error\":{\"code\":\"PRODUCT_NOT_FOUND\"}}", 404, "PRODUCT_NOT_FOUND");
        assertFailure(422, "{\"error\":{\"code\":\"INVALID_BARCODE\"}}", 422, "INVALID_BARCODE");
        assertFailure(429, "{}", 429, "TOO_MANY_REQUESTS");
        // An old service without this route also answers 404. That does not mean the product is unknown.
        assertFailure(404, "{\"detail\":\"Not Found\"}", 503, "PRODUCT_LOOKUP_UNAVAILABLE");
        assertFailure(503, "{}", 503, "PRODUCT_LOOKUP_UNAVAILABLE");
        assertFailure(200, "secret not json", 503, "PRODUCT_LOOKUP_UNAVAILABLE");
        assertFailure(200, "{\"data\":{\"barcode\":\"8901764092206\"}}", 503, "PRODUCT_LOOKUP_UNAVAILABLE");
        assertFailure(200, " ".repeat(300 * 1024), 503, "PRODUCT_LOOKUP_UNAVAILABLE");
    }

    private void assertFailure(int upstream, String answer, int expected, String code) throws Exception {
        status = upstream;
        body = answer;
        var response = get(CODE);
        assertEquals(expected, response.statusCode());
        assertEquals(code, JSON.readTree(response.body()).path("error").path("code").asText());
        assertFalse(response.body().contains("secret"));
    }

    private HttpResponse<String> get(String code) throws Exception {
        var encoded = java.net.URLEncoder.encode(code, StandardCharsets.UTF_8);
        return http.send(HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/api/food/barcode/" + encoded))
            .header("Accept-Language", "hi").GET().build(), HttpResponse.BodyHandlers.ofString());
    }

    private static HttpServer startStub() {
        try {
            var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
            server.createContext("/internal/v1/barcode/", exchange -> {
                CALLS.incrementAndGet();
                requestId = exchange.getRequestHeaders().getFirst("X-Request-Id");
                byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
                exchange.getResponseHeaders().set("Content-Type", "application/json");
                exchange.sendResponseHeaders(status, bytes.length);
                try (var output = exchange.getResponseBody()) {
                    output.write(bytes);
                }
            });
            server.start();
            return server;
        } catch (java.io.IOException exception) {
            throw new IllegalStateException(exception);
        }
    }
}
