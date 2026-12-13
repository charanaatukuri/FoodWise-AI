package com.foodwise;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.net.Socket;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Bean;
import org.springframework.core.Ordered;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.multipart.MultipartHttpServletRequest;
import org.springframework.web.multipart.support.StandardServletMultipartResolver;
import tools.jackson.databind.json.JsonMapper;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.when;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test-no-db")
class EmbeddedUploadAdmissionTests {
    private static final String SCAN = "/api/food/scan";
    private static final String ALIAS = "/api/food/s%63an;source=test";
    private static final String CONTENT_TYPE = "multipart/form-data; boundary=foodwise-test";
    private static final ApiContract.ScanResult MOCK = new ApiContract.ScanResult(
        "review_required", true, "ocr.mockResult", List.of(), List.of());

    @LocalServerPort int port;
    @Autowired MultipartProbe resolver;
    @Autowired CancellationProbe cancellation;
    @Autowired JsonMapper json;
    @MockitoBean FastApiClient upstream;
    private final HttpClient http = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1)
        .connectTimeout(Duration.ofSeconds(3)).build();

    @Test
    void repeatedSaturationRejectsBeforeMultipartResolutionAndLeavesHealthAvailable() throws Exception {
        assertFullCapacityAndEarlyRejection();
        assertFullCapacityAndEarlyRejection();
        assertEquals(200, send(upload(ALIAS, validUpload(), CONTENT_TYPE)).statusCode());
    }

    @Test
    void failuresReleasePermitsAndPreserveUploadErrors() throws Exception {
        var valid = validUpload();
        when(upstream.scan(any(), any(), any())).thenThrow(new IllegalStateException("test failure"));
        assertEquals(500, send(upload(SCAN, valid, CONTENT_TYPE)).statusCode());

        doThrow(ApiFailure.unavailable()).when(upstream).scan(any(), any(), any());
        assertError(send(upload(SCAN, valid, CONTENT_TYPE)), 503, "OCR_UNAVAILABLE");
        assertError(send(upload(SCAN, valid, "multipart/form-data")), 400, "MALFORMED_REQUEST");
        assertError(send(upload(SCAN, multipart(png(), "image/png", "fr", 1), CONTENT_TYPE)), 422, "INVALID_INPUT");
        assertError(send(upload(SCAN, multipart(new byte[]{1}, "text/plain", "auto", 1), CONTENT_TYPE)),
            415, "UNSUPPORTED_IMAGE_TYPE");
        assertError(send(upload(SCAN, multipart(new byte[5 * 1024 * 1024 + 1], "image/png", "auto", 1), CONTENT_TYPE)),
            413, "IMAGE_TOO_LARGE");
        var aggregate = multipart(new byte[4 * 1024 * 1024 + 1], "image/png", "auto", 4);
        // Stream the aggregate so Tomcat can enforce the limit as it reads the last part.
        var stream = HttpRequest.BodyPublishers.fromPublisher(HttpRequest.BodyPublishers.ofByteArray(aggregate));
        assertError(send(request(SCAN).header("Content-Type", CONTENT_TYPE).POST(stream).build()), 413, "IMAGE_TOO_LARGE");

        assertFullCapacityAndEarlyRejection();
        assertEquals(200, send(upload(SCAN, valid, CONTENT_TYPE)).statusCode());
    }

    @Test
    void disconnectedUploadReleasesPermitAfterServletUnwinds() throws Exception {
        // Start a valid multipart request and disconnect before its part is complete.
        try (var socket = new Socket("127.0.0.1", port)) {
            var head = "POST " + SCAN + " HTTP/1.1\r\nHost: 127.0.0.1\r\n"
                + "X-Test-Cancel: yes\r\nContent-Type: " + CONTENT_TYPE + "\r\nContent-Length: 8192\r\n\r\n";
            socket.getOutputStream().write(head.getBytes(StandardCharsets.US_ASCII));
            socket.getOutputStream().write(validUpload(), 0, 100);
            socket.getOutputStream().flush();
            assertTrue(resolver.cancelStarted.await(5, TimeUnit.SECONDS), "multipart resolution did not start");
        }
        assertTrue(cancellation.unwound.await(8, TimeUnit.SECONDS), "cancelled servlet dispatch did not unwind");
        assertFullCapacityAndEarlyRejection();
    }

    private void assertFullCapacityAndEarlyRejection() throws Exception {
        var accepted = new CountDownLatch(2);
        var release = new CountDownLatch(1);
        // Reset a previous throwing stub without invoking it.
        doAnswer(call -> {
            accepted.countDown();
            assertTrue(release.await(8, TimeUnit.SECONDS), "test did not release accepted requests");
            return MOCK;
        }).when(upstream).scan(any(), any(), any());
        when(upstream.ready(any())).thenReturn(true);

        var payload = validUpload();
        var first = http.sendAsync(upload(SCAN, payload, CONTENT_TYPE), HttpResponse.BodyHandlers.ofString());
        var second = http.sendAsync(upload(SCAN, payload, CONTENT_TYPE), HttpResponse.BodyHandlers.ofString());
        try {
            assertTrue(accepted.await(5, TimeUnit.SECONDS), "both uploads must reach the upstream client");
            int resolved = resolver.calls.get();
            var rejected = send(upload(ALIAS, payload, CONTENT_TYPE));
            assertError(rejected, 429, "TOO_MANY_REQUESTS");
            var body = json.readTree(rejected.body());
            assertTrue(body.at("/error/retryable").asBoolean());
            assertEquals("errors.tryAgain", body.at("/error/messageKey").asText());
            assertEquals("te", rejected.headers().firstValue("Content-Language").orElseThrow());
            assertEquals("te", body.path("locale").asText());
            assertEquals(resolved, resolver.calls.get(), "rejection must bypass multipart resolution");
            assertEquals(200, send(get("/api/health/live")).statusCode());
            assertEquals(200, send(get("/api/health/ready")).statusCode());
        } finally {
            release.countDown();
        }
        assertEquals(200, first.get(8, TimeUnit.SECONDS).statusCode());
        assertEquals(200, second.get(8, TimeUnit.SECONDS).statusCode());
    }

    private void assertError(HttpResponse<String> response, int status, String code) {
        assertEquals(status, response.statusCode(), response.body());
        var body = json.readTree(response.body());
        assertEquals(code, body.at("/error/code").asText());
        assertEquals(response.headers().firstValue("X-Request-Id").orElseThrow(), body.path("requestId").asText());
    }

    private HttpResponse<String> send(HttpRequest request) throws IOException, InterruptedException {
        return http.send(request, HttpResponse.BodyHandlers.ofString());
    }

    private HttpRequest get(String path) {
        return request(path).GET().build();
    }

    private HttpRequest upload(String path, byte[] body, String type) {
        return request(path).header("Content-Type", type).header("Accept-Language", "te")
            .POST(HttpRequest.BodyPublishers.ofByteArray(body)).build();
    }

    private HttpRequest.Builder request(String path) {
        return HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path)).timeout(Duration.ofSeconds(5));
    }

    private static byte[] validUpload() throws IOException {
        return multipart(png(), "image/png", "auto", 1);
    }

    private static byte[] png() throws IOException {
        var bytes = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(1, 1, BufferedImage.TYPE_INT_RGB), "png", bytes);
        return bytes.toByteArray();
    }

    private static byte[] multipart(byte[] data, String imageType, String language, int count) throws IOException {
        var body = new ByteArrayOutputStream();
        for (int i = 0; i < count; i++) {
            body.write(("--foodwise-test\r\nContent-Disposition: form-data; name=\"images\"; filename=\"label\"\r\n"
                + "Content-Type: " + imageType + "\r\n\r\n").getBytes(StandardCharsets.US_ASCII));
            body.write(data);
            body.write("\r\n".getBytes(StandardCharsets.US_ASCII));
        }
        body.write(("--foodwise-test\r\nContent-Disposition: form-data; name=\"metadata\"\r\n"
            + "Content-Type: application/json\r\n\r\n{\"ocrLanguage\":\"" + language
            + "\"}\r\n--foodwise-test--\r\n").getBytes(StandardCharsets.US_ASCII));
        return body.toByteArray();
    }

    @TestConfiguration(proxyBeanMethods = false)
    static class Probes {
        @Bean MultipartProbe multipartResolver() { return new MultipartProbe(); }
        @Bean CancellationProbe cancellationProbe() { return new CancellationProbe(); }
    }

    static class MultipartProbe extends StandardServletMultipartResolver {
        final AtomicInteger calls = new AtomicInteger();
        final CountDownLatch cancelStarted = new CountDownLatch(1);

        @Override
        public MultipartHttpServletRequest resolveMultipart(HttpServletRequest request) {
            calls.incrementAndGet();
            if ("yes".equals(request.getHeader("X-Test-Cancel"))) cancelStarted.countDown();
            return super.resolveMultipart(request);
        }
    }

    static class CancellationProbe extends OncePerRequestFilter implements Ordered {
        final CountDownLatch unwound = new CountDownLatch(1);

        @Override
        public int getOrder() { return HIGHEST_PRECEDENCE; }

        @Override
        protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
                throws ServletException, IOException {
            try {
                chain.doFilter(request, response);
            } finally {
                if ("yes".equals(request.getHeader("X-Test-Cancel"))) unwound.countDown();
            }
        }
    }
}
