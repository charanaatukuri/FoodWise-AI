package com.foodwise;

import java.net.http.HttpClient;
import java.net.http.HttpTimeoutException;
import java.time.Duration;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;

@Component
class FastApiClient {
    private final RestClient healthClient;
    private final RestClient scanClient;

    FastApiClient(@Value("${foodwise.ai-url}") String baseUrl) {
        var builder = RestClient.builder();
        var http = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1)
            .connectTimeout(Duration.ofSeconds(2)).build();
        healthClient = client(builder, http, baseUrl, Duration.ofSeconds(2));
        scanClient = client(builder, http, baseUrl, Duration.ofSeconds(30));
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
        var multipart = new LinkedMultiValueMap<String, Object>();
        for (var image : images) {
            var headers = new HttpHeaders();
            headers.setContentType(image.contentType());
            headers.setContentDispositionFormData("images", image.filename());
            multipart.add("images", new HttpEntity<>(new ByteArrayResource(image.bytes()), headers));
        }
        var metadataHeaders = new HttpHeaders();
        metadataHeaders.setContentType(MediaType.APPLICATION_JSON);
        multipart.add("metadata", new HttpEntity<>(metadata, metadataHeaders));
        try {
            var result = scanClient.post().uri("/internal/v1/ocr")
                .header("X-Request-Id", context.requestId()).header("Accept-Language", context.locale())
                .contentType(MediaType.MULTIPART_FORM_DATA).body(multipart).retrieve()
                .body(new ParameterizedTypeReference<ApiContract.Envelope<ApiContract.ScanResult>>() {});
            if (result == null || result.data() == null || !result.data().mock()) throw ApiFailure.unavailable();
            return result.data();
        } catch (RestClientResponseException exception) {
            if (exception.getStatusCode().value() == 429) {
                throw new ApiFailure(429, "TOO_MANY_REQUESTS", "errors.tryAgain", true);
            }
            throw ApiFailure.unavailable();
        } catch (RestClientException exception) {
            if (exception.getMostSpecificCause() instanceof HttpTimeoutException) {
                throw new ApiFailure(504, "ANALYSIS_TIMEOUT", "errors.analysisTimeout", true);
            }
            throw ApiFailure.unavailable();
        }
    }
}
