package com.foodwise;

import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import tools.jackson.databind.json.JsonMapper;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;

class UploadAdmissionFilterTests {
    @Test
    void saturatedAdmissionReadsOnlyRequestMetadata() throws Exception {
        var json = new JsonMapper();
        var filter = new UploadAdmissionFilter(json);
        var requestContext = new RequestContext.RequestFilter();
        var rejected = new MockHttpServletRequest("POST", "/api/food/s%63an;source=test") {
            private AssertionError bodyAccess() {
                return new AssertionError("Rejected upload body was accessed");
            }

            @Override public jakarta.servlet.ServletInputStream getInputStream() { throw bodyAccess(); }
            @Override public java.io.BufferedReader getReader() { throw bodyAccess(); }
            @Override public java.util.Collection<jakarta.servlet.http.Part> getParts() { throw bodyAccess(); }
            @Override public jakarta.servlet.http.Part getPart(String name) { throw bodyAccess(); }
            @Override public String getParameter(String name) { throw bodyAccess(); }
            @Override public java.util.Map<String, String[]> getParameterMap() { throw bodyAccess(); }
            @Override public java.util.Enumeration<String> getParameterNames() { throw bodyAccess(); }
            @Override public String[] getParameterValues(String name) { throw bodyAccess(); }
        };
        rejected.addHeader("Accept-Language", "hi");
        var response = new MockHttpServletResponse();
        var downstream = mock(jakarta.servlet.FilterChain.class);

        filter.doFilter(scan(), new MockHttpServletResponse(), (first, firstResponse) ->
            filter.doFilter(scan(), new MockHttpServletResponse(), (second, secondResponse) ->
                requestContext.doFilter(rejected, response, (request, result) ->
                    filter.doFilter(request, result, downstream))));

        verifyNoInteractions(downstream);
        assertEquals(429, response.getStatus());
        var body = json.readTree(response.getContentAsByteArray());
        var id = response.getHeader("X-Request-Id");
        assertEquals(id, UUID.fromString(body.path("requestId").asText()).toString());
        assertEquals("hi", body.path("locale").asText());
        assertEquals("TOO_MANY_REQUESTS", body.at("/error/code").asText());
        assertEquals("errors.tryAgain", body.at("/error/messageKey").asText());
        assertTrue(body.at("/error/retryable").asBoolean());
    }

    private MockHttpServletRequest scan() {
        return new MockHttpServletRequest("POST", UploadAdmissionFilter.SCAN_PATH);
    }
}
