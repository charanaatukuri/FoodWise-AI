package com.foodwise;

import com.sun.net.httpserver.HttpServer;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.List;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class OcrGatewayTests {
    @Test
    void preservesModelMissingErrorFromPrivateRecognitionService() throws Exception {
        var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/internal/ocr/raster", exchange -> {
            try (exchange) {
                exchange.getRequestBody().readAllBytes();
                var response = """
                    {"requestId":"test-id","locale":"hi","error":{"code":"OCR_MODEL_MISSING"}}
                    """.getBytes(StandardCharsets.UTF_8);
                exchange.getResponseHeaders().set("Content-Type", "application/json");
                exchange.sendResponseHeaders(503, response.length);
                exchange.getResponseBody().write(response);
            }
        });
        server.start();
        try {
            var client = new FastApiClient("http://127.0.0.1:" + server.getAddress().getPort(),
                JsonMapper.builder().build());
            var error = assertThrows(ApiFailure.class, () -> client.scan(new RequestContext("test-id", "hi"),
                List.of(new LabelImages.Image(new byte[27])), new ApiContract.ScanMetadata("hi")));
            assertEquals(503, error.status);
            assertEquals("OCR_MODEL_MISSING", error.code);
        } finally {
            server.stop(0);
        }
    }
}
