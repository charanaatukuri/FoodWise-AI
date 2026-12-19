package com.foodwise;

import java.time.Duration;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.Ordered;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;
import org.springframework.web.filter.CorsFilter;

/**
 * Lets one website on another address call the API. Off when no address is set, as in local runs,
 * where the Vite server passes the requests on.
 */
@Configuration(proxyBeanMethods = false)
class WebsiteAccess {
    @Bean
    FilterRegistrationBean<CorsFilter> websiteAccessFilter(@Value("${foodwise.allowed-origin}") String origin) {
        var rules = new CorsConfiguration();
        rules.setAllowedOrigins(List.of(origin));
        rules.setAllowedMethods(List.of("GET", "POST"));
        rules.setAllowedHeaders(List.of("Accept-Language", "Content-Type"));
        rules.setMaxAge(Duration.ofHours(1));
        var source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/api/**", rules);
        var filter = new FilterRegistrationBean<>(new CorsFilter(source));
        // Before the filters that answer "too busy" or "too large", so the website can read those answers too.
        filter.setOrder(Ordered.HIGHEST_PRECEDENCE);
        filter.setEnabled(!origin.isBlank());
        return filter;
    }
}
