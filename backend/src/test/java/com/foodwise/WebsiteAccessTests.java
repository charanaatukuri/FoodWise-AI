package com.foodwise;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.context.ActiveProfiles;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class WebsiteAccessTests {
    private static final String WEBSITE = "https://charanaatukuri.github.io";

    private static HttpResponse<String> send(int port, String method, String path, String origin, String... headers) throws Exception {
        var request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path))
            .header("Origin", origin).method(method, HttpRequest.BodyPublishers.noBody());
        if (headers.length > 0) request.headers(headers);
        var http = HttpClient.newHttpClient();
        return http.send(request.build(), HttpResponse.BodyHandlers.ofString());
    }

    private static String allowed(HttpResponse<String> response) {
        return response.headers().firstValue("Access-Control-Allow-Origin").orElse(null);
    }

    @Nested
    @SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = "foodwise.allowed-origin=" + WEBSITE)
    @ActiveProfiles("test-no-db")
    class Online {
        @LocalServerPort int port;

        @Test
        void theWebsiteMayCallTheApi() throws Exception {
            var response = send(port, "GET", "/api/health/live", WEBSITE);
            assertEquals(200, response.statusCode());
            assertEquals(WEBSITE, allowed(response));
            var question = send(port, "OPTIONS", "/api/food/text-analysis", WEBSITE,
                "Access-Control-Request-Method", "POST", "Access-Control-Request-Headers", "accept-language,content-type");
            assertEquals(200, question.statusCode());
            assertEquals(WEBSITE, allowed(question));
        }

        @Test
        void theWebsiteCanReadErrorsFromEarlyFilters() throws Exception {
            var response = send(port, "POST", "/api/food/text-analysis", WEBSITE, "Content-Type", "text/plain");
            assertEquals(415, response.statusCode());
            assertEquals(WEBSITE, allowed(response));
        }

        @Test
        void otherWebsitesAreRefused() throws Exception {
            for (var origin : new String[] {"https://example.com", "http://charanaatukuri.github.io", WEBSITE + ".example.com"}) {
                var response = send(port, "GET", "/api/health/live", origin);
                assertEquals(403, response.statusCode(), origin);
                assertEquals(null, allowed(response), origin);
            }
        }
    }

    @Nested
    @SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
    @ActiveProfiles("test-no-db")
    class Local {
        @LocalServerPort int port;

        @Test
        void requestsThroughTheDevServerStillWork() throws Exception {
            var response = send(port, "GET", "/api/health/live", "http://127.0.0.1:5173");
            assertEquals(200, response.statusCode());
            assertEquals(null, allowed(response));
            assertTrue(response.body().contains("\"up\""));
        }
    }
}
