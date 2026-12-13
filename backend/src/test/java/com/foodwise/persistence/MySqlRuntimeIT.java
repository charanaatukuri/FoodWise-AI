package com.foodwise.persistence;

import com.foodwise.FoodwiseApiApplication;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import javax.sql.DataSource;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.WebApplicationType;
import org.springframework.core.env.MapPropertySource;
import org.springframework.core.env.StandardEnvironment;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

@EnabledIfSystemProperty(named = "foodwise.mysql.runtime.it", matches = "true")
class MySqlRuntimeIT {
    private static final String URL = "jdbc:mysql://127.0.0.1:3306/foodwise_dev";
    private static final String USERNAME = "foodwise_app";
    private static final Set<String> RUNTIME_VARIABLES = Set.of(
        "FOODWISE_DB_URL", "FOODWISE_DB_USERNAME", "FOODWISE_DB_PASSWORD");

    @Test
    void retrievesDevelopmentCatalogWithRuntimeAccount() throws Exception {
        var settings = checkedRuntimeSettings();
        var environment = new StandardEnvironment();
        environment.getPropertySources().remove(StandardEnvironment.SYSTEM_ENVIRONMENT_PROPERTY_SOURCE_NAME);
        environment.getPropertySources().remove(StandardEnvironment.SYSTEM_PROPERTIES_PROPERTY_SOURCE_NAME);
        environment.getPropertySources().addFirst(new MapPropertySource("verifiedRuntimeSettings", settings));
        environment.setActiveProfiles("mysql");

        var application = new SpringApplication(FoodwiseApiApplication.class);
        application.setEnvironment(environment);
        application.setWebApplicationType(WebApplicationType.NONE);
        try (var context = application.run("--spring.config.location=classpath:/application.properties")) {
            assertArrayEquals(new String[]{"mysql"}, context.getEnvironment().getActiveProfiles());
            assertFalse(context.containsBean("migrateFoodwise"));
            assertTrue(context.getBeansOfType(Flyway.class).isEmpty());

            try (var connection = context.getBean(DataSource.class).getConnection();
                 var statement = connection.createStatement();
                 var rows = statement.executeQuery("SELECT CURRENT_USER()")) {
                assertEquals("foodwise_dev", connection.getCatalog());
                assertTrue(rows.next());
                assertEquals("foodwise_app@127.0.0.1", rows.getString(1));
            }

            var expected = List.of(
                new LanguageRepository.Language("en", "English", 1),
                new LanguageRepository.Language("te", "తెలుగు", 2),
                new LanguageRepository.Language("hi", "हिन्दी", 3));
            var repository = context.getBean(LanguageRepository.class);
            assertEquals(expected, repository.findAll());
            for (var language : expected) {
                assertEquals(language, repository.findByCode(language.code()).orElseThrow());
            }
            assertTrue(repository.findByCode("absent").isEmpty());
        }
    }

    private static Map<String, Object> checkedRuntimeSettings() {
        var variables = System.getenv();
        if (variables.keySet().stream().anyMatch(name -> isOverride(name) && !RUNTIME_VARIABLES.contains(name))
                || System.getProperties().stringPropertyNames().stream().anyMatch(MySqlRuntimeIT::isOverride)) {
            throw new IllegalStateException("Runtime verification rejects inherited Spring or FoodWise overrides");
        }
        if (!URL.equals(variables.get("FOODWISE_DB_URL"))) {
            throw new IllegalStateException("Runtime verification requires the exact development JDBC URL");
        }
        if (!USERNAME.equals(variables.get("FOODWISE_DB_USERNAME"))) {
            throw new IllegalStateException("Runtime verification requires the dedicated development runtime account");
        }
        var password = variables.get("FOODWISE_DB_PASSWORD");
        if (password == null || password.isBlank()) {
            throw new IllegalStateException("Runtime verification requires a privately supplied password");
        }
        return Map.of("FOODWISE_DB_URL", URL, "FOODWISE_DB_USERNAME", USERNAME, "FOODWISE_DB_PASSWORD", password);
    }

    private static boolean isOverride(String name) {
        var normalized = name.toLowerCase(Locale.ROOT).replace('_', '.');
        return (normalized.startsWith("spring.") || normalized.startsWith("foodwise."))
            && !name.equals("foodwise.mysql.runtime.it");
    }
}
