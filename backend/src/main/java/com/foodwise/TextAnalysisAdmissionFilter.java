package com.foodwise;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import java.util.concurrent.Semaphore;
import java.util.regex.Pattern;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.util.ServletRequestPathUtils;
import org.springframework.web.util.pattern.PathPattern;
import org.springframework.web.util.pattern.PathPatternParser;
import tools.jackson.databind.json.JsonMapper;

@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 2)
final class TextAnalysisAdmissionFilter extends OncePerRequestFilter {
    static final String PATH = "/api/food/text-analysis";
    static final int MAX_BYTES = 128 * 1024;
    static final Pattern JSON_MEDIA = Pattern.compile(
        "application/json(?:\\s*;\\s*charset\\s*=\\s*(?:utf-8|\"utf-8\"))?", Pattern.CASE_INSENSITIVE);
    private static final PathPattern ROUTE = PathPatternParser.defaultInstance.parse(PATH);

    private final Semaphore permits = new Semaphore(2);
    private final JsonMapper json;

    TextAnalysisAdmissionFilter(JsonMapper json) {
        this.json = json;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        if (!"POST".equals(request.getMethod())) return true;
        if (ServletRequestPathUtils.hasParsedRequestPath(request)) {
            return !ROUTE.matches(ServletRequestPathUtils.getParsedRequestPath(request).pathWithinApplication());
        }
        var path = ServletRequestPathUtils.parseAndCache(request);
        try {
            return !ROUTE.matches(path.pathWithinApplication());
        } finally {
            ServletRequestPathUtils.clearParsedRequestPath(request);
        }
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String media = request.getContentType();
        String encoding = request.getHeader("Content-Encoding");
        if (media == null || !JSON_MEDIA.matcher(media.strip()).matches()
                || (encoding != null && !"identity".equalsIgnoreCase(encoding.strip()))) {
            reject(request, response, 415, "UNSUPPORTED_MEDIA_TYPE", "errors.invalidInput", false);
            return;
        }
        if (request.getContentLengthLong() > MAX_BYTES) {
            reject(request, response, 413, "REQUEST_TOO_LARGE", "errors.invalidInput", false);
            return;
        }
        if (!permits.tryAcquire()) {
            reject(request, response, 429, "TOO_MANY_REQUESTS", "errors.tryAgain", true);
            return;
        }
        try {
            chain.doFilter(request, response);
        } finally {
            permits.release();
        }
    }

    private void reject(HttpServletRequest request, HttpServletResponse response, int status, String code,
                        String messageKey, boolean retryable) throws IOException {
        var context = RequestContext.from(request);
        response.setStatus(status);
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        json.writeValue(response.getOutputStream(), new ApiContract.ErrorEnvelope(
            context.requestId(), context.locale(), new ApiContract.ErrorDetail(code, messageKey, retryable, List.of())));
    }
}
