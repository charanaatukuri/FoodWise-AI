package com.foodwise;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

record RequestContext(String requestId, String locale) {
    static final String ATTRIBUTE = RequestContext.class.getName();

    static RequestContext from(HttpServletRequest request) {
        return (RequestContext) request.getAttribute(ATTRIBUTE);
    }

    private static String resolveLocale(String header) {
        if (header == null) return "en";
        try {
            return Locale.LanguageRange.parse(header).stream()
                .filter(range -> range.getWeight() > 0)
                .map(range -> Locale.forLanguageTag(range.getRange()).getLanguage())
                .filter(List.of("en", "te", "hi")::contains)
                .findFirst().orElse("en");
        } catch (IllegalArgumentException ignored) {
            return "en";
        }
    }

    @Component
    @Order(Ordered.HIGHEST_PRECEDENCE + 1)
    static class RequestFilter extends OncePerRequestFilter {
        @Override
        protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws IOException, ServletException {
            var context = new RequestContext(UUID.randomUUID().toString(),
                resolveLocale(request.getHeader("Accept-Language")));
            request.setAttribute(ATTRIBUTE, context);
            response.setHeader("X-Request-Id", context.requestId());
            response.setHeader("Content-Language", context.locale());
            response.addHeader("Vary", "Accept-Language");
            response.setHeader("Cache-Control", "no-store");
            chain.doFilter(request, response);
        }
    }
}
