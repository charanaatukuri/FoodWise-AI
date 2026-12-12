package com.foodwise.persistence;

import java.sql.DriverManager;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import javax.sql.DataSource;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;
import org.springframework.context.annotation.AnnotationConfigApplicationContext;
import org.springframework.core.env.MapPropertySource;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

@EnabledIfSystemProperty(named = "foodwise.mysql.it", matches = "true")
class MySqlPersistenceIT {
    @Test
    void retrievesSeededTranslationsThroughSpring() throws Exception {
        try (var context = new AnnotationConfigApplicationContext()) {
            context.getEnvironment().setActiveProfiles("mysql");
            context.getEnvironment().getPropertySources().addFirst(new MapPropertySource("testMysql",
                Map.of("FOODWISE_DB_URL", testUrl(),
                    "FOODWISE_DB_USERNAME", required("FOODWISE_TEST_READER_USERNAME"),
                    "FOODWISE_DB_PASSWORD", required("FOODWISE_TEST_READER_PASSWORD"))));
            context.register(MySqlConfiguration.class);
            context.refresh();
            try (var connection = context.getBean(DataSource.class).getConnection()) {
                assertEquals("foodwise_test", connection.getCatalog());
            }
            var repository = context.getBean(LanguageRepository.class);
            assertEquals(List.of("English", "తెలుగు", "हिन्दी"), repository.findAll()
                .stream().map(LanguageRepository.Language::nativeName).toList());
            assertEquals("తెలుగు", repository.findByCode("te").orElseThrow().nativeName());
            assertTrue(repository.findByCode("absent").isEmpty());
        }
    }

    @Test
    void persistsAndRemovesOnlySyntheticFixture() throws Exception {
        String url = testUrl();
        String username = required("FOODWISE_TEST_WRITER_USERNAME");
        String password = required("FOODWISE_TEST_WRITER_PASSWORD");
        DatabaseTarget.requireCredentials(username, password);
        String code = "z-" + UUID.randomUUID().toString().substring(0, 8);
        try (var connection = DriverManager.getConnection(url, username, password)) {
            assertEquals("foodwise_test", connection.getCatalog());
            connection.setAutoCommit(true);
            try (var insert = connection.prepareStatement(
                    "INSERT INTO languages (code, native_name, sort_order) VALUES (?, ?, ?)")) {
                insert.setString(1, code);
                insert.setString(2, "Synthetic fixture");
                insert.setInt(3, 65_000);
                assertEquals(1, insert.executeUpdate());
            }
            try {
                try (var reader = DriverManager.getConnection(url, username, password);
                     var find = reader.prepareStatement("SELECT native_name FROM languages WHERE code = ?")) {
                    assertEquals("foodwise_test", reader.getCatalog());
                    find.setString(1, code);
                    try (var rows = find.executeQuery()) {
                        assertTrue(rows.next());
                        assertEquals("Synthetic fixture", rows.getString(1));
                    }
                }
            } finally {
                try (var delete = connection.prepareStatement("DELETE FROM languages WHERE code = ?")) {
                    delete.setString(1, code);
                    assertEquals(1, delete.executeUpdate());
                }
            }
        }
    }

    private static String testUrl() {
        String url = required("FOODWISE_TEST_DB_URL");
        assertEquals("foodwise_test", DatabaseTarget.schema(url));
        return url;
    }

    private static String required(String name) {
        String value = System.getenv(name);
        if (value == null || value.isBlank()) {
            throw new IllegalStateException("Set " + name + " to run the opt-in MySQL integration test");
        }
        return value;
    }
}
