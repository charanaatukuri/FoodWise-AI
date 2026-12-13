package com.foodwise;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import java.util.concurrent.Semaphore;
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
final class UploadAdmissionFilter extends OncePerRequestFilter {
    static final String SCAN_PATH = "/api/food/scan";
    private static final PathPattern SCAN_PATTERN = PathPatternParser.defaultInstance.parse(SCAN_PATH);

    private final Semaphore permits = new Semaphore(2);
    private final JsonMapper json;

    UploadAdmissionFilter(JsonMapper json) {
        this.json = json;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        if (!"POST".equals(request.getMethod())) return true;
        if (ServletRequestPathUtils.hasParsedRequestPath(request)) {
            return !SCAN_PATTERN.matches(ServletRequestPathUtils.getParsedRequestPath(request).pathWithinApplication());
        }
        // Use the same decoded, segment-aware path as Spring MVC.
        var path = ServletRequestPathUtils.parseAndCache(request);
        try {
            return !SCAN_PATTERN.matches(path.pathWithinApplication());
        } finally {
            ServletRequestPathUtils.clearParsedRequestPath(request);
        }
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        if (!permits.tryAcquire()) {
            var context = RequestContext.from(request);
            var detail = new ApiContract.ErrorDetail("TOO_MANY_REQUESTS", "errors.tryAgain", true, List.of());
            response.setStatus(429);
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
            json.writeValue(response.getOutputStream(),
                new ApiContract.ErrorEnvelope(context.requestId(), context.locale(), detail));
            return;
        }
        try {
            chain.doFilter(request, response);
        } finally {
            permits.release();
        }
    }
}
