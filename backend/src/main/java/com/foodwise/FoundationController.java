package com.foodwise;

import io.swagger.v3.oas.annotations.Operation;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.multipart.MultipartHttpServletRequest;

@RestController
class FoundationController {
    private final FastApiClient client;

    FoundationController(FastApiClient client) {
        this.client = client;
    }

    @GetMapping("/api/health/live")
    ApiContract.Envelope<ApiContract.Health> live(HttpServletRequest request) {
        return envelope(request, new ApiContract.Health("up"), List.of());
    }

    @GetMapping("/api/health/ready")
    ResponseEntity<ApiContract.Envelope<ApiContract.Readiness>> ready(HttpServletRequest request) {
        boolean ready = client.ready(RequestContext.from(request));
        var data = new ApiContract.Readiness(ready ? "ready" : "degraded", Map.of(
            "ocr", ready ? "ready" : "unavailable",
            "realOcr", "disabled", "freshness", "disabled", "weather", "disabled"));
        return ResponseEntity.status(ready ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE)
            .body(envelope(request, data, List.of()));
    }

    @Operation(summary = "Validate label images and return a clearly labeled OCR fixture")
    @PostMapping(path = "/api/food/scan", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    ApiContract.Envelope<ApiContract.ScanResult> scan(
            @RequestPart("images") List<MultipartFile> images,
            @Valid @RequestPart("metadata") ApiContract.ScanMetadata metadata,
            HttpServletRequest request) {
        if (request instanceof MultipartHttpServletRequest multipart &&
            multipart.getMultiFileMap().keySet().stream().anyMatch(key ->
                !List.of("images", "metadata").contains(key))) {
            throw new ApiFailure(400, "MALFORMED_REQUEST", "errors.invalidInput", false);
        }
        if (!LabelImages.SLOTS.tryAcquire()) {
            throw new ApiFailure(429, "TOO_MANY_REQUESTS", "errors.tryAgain", true);
        }
        try {
            var result = client.scan(RequestContext.from(request), LabelImages.validate(images), metadata);
            return envelope(request, result, List.of(new ApiContract.Warning("MOCK_OCR", "ocr.mockResult")));
        } finally {
            LabelImages.SLOTS.release();
        }
    }

    private <T> ApiContract.Envelope<T> envelope(HttpServletRequest request, T data,
                                                  List<ApiContract.Warning> warnings) {
        var context = RequestContext.from(request);
        return new ApiContract.Envelope<>(context.requestId(), context.locale(), warnings, data);
    }
}
