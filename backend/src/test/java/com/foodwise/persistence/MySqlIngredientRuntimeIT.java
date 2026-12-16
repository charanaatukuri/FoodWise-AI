package com.foodwise.persistence;

import com.foodwise.FoodwiseApiApplication;
import java.util.List;
import java.util.Map;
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

@EnabledIfSystemProperty(named = "foodwise.mysql.ingredient.runtime.it", matches = "true")
class MySqlIngredientRuntimeIT {
    private static final String URL = "jdbc:mysql://127.0.0.1:3306/foodwise_dev";
    private static final String USERNAME = "foodwise_app";
    private static final String VERSION = "1.1.0";

    @Test
    void readsIngredientCatalogWithDevelopmentRuntimeAccount() throws Exception {
        var variables = System.getenv();
        if (!URL.equals(variables.get("FOODWISE_DB_URL"))
                || !USERNAME.equals(variables.get("FOODWISE_DB_USERNAME"))) {
            throw new IllegalStateException("Use the exact development loopback URL and runtime account");
        }
        String password = variables.get("FOODWISE_DB_PASSWORD");
        DatabaseTarget.requireCredentials(USERNAME, password);

        var environment = new StandardEnvironment();
        environment.getPropertySources().remove(StandardEnvironment.SYSTEM_ENVIRONMENT_PROPERTY_SOURCE_NAME);
        environment.getPropertySources().remove(StandardEnvironment.SYSTEM_PROPERTIES_PROPERTY_SOURCE_NAME);
        environment.getPropertySources().addFirst(new MapPropertySource("ingredientRuntimeSettings", Map.of(
            "FOODWISE_DB_URL", URL, "FOODWISE_DB_USERNAME", USERNAME, "FOODWISE_DB_PASSWORD", password)));
        environment.setActiveProfiles("mysql");

        var application = new SpringApplication(FoodwiseApiApplication.class);
        application.setEnvironment(environment);
        application.setWebApplicationType(WebApplicationType.NONE);
        try (var context = application.run("--spring.config.location=classpath:/application.properties")) {
            assertArrayEquals(new String[]{"mysql"}, context.getEnvironment().getActiveProfiles());
            assertFalse(context.containsBean("migrateFoodwise"));
            assertTrue(context.getBeansOfType(Flyway.class).isEmpty());
            try (var connection = context.getBean(DataSource.class).getConnection();
                 var query = connection.prepareStatement("SELECT CURRENT_USER()");
                 var rows = query.executeQuery()) {
                assertEquals("foodwise_dev", connection.getCatalog());
                assertTrue(rows.next());
                assertEquals("foodwise_app@127.0.0.1", rows.getString(1));
            }

            var repository = context.getBean(IngredientKnowledgeRepository.class);
            var snapshot = repository.findSnapshot(VERSION).orElseThrow();
            assertEquals(VERSION, snapshot.version());
            assertEquals(1, snapshot.schemaVersion());
            var xanthan = new IngredientKnowledgeRepository.Identity("xanthan_gum", "Xanthan gum");
            for (String key : List.of("xanthan gum", "జాంతన్ గమ్", "ज़ैंथन गम")) {
                assertEquals(List.of(xanthan), repository.findNameCandidates(VERSION, key));
            }
            assertCode(repository, "(i)", "sodium_carbonate");
            assertCode(repository, "(ii)", "sodium_hydrogen_carbonate");
            assertTrue(repository.findByCode(VERSION,
                new IngredientKnowledgeRepository.AdditiveCode("INS", "500", "")).isEmpty());
            assertTrue(repository.findNameCandidates(VERSION, "foodwise-unknown-test-catalog-key").isEmpty());
            assertTrue(repository.findById(VERSION, "foodwise-unknown-test-catalog-id").isEmpty());

            var ingredient = repository.findById(VERSION, xanthan.id()).orElseThrow();
            assertEquals(List.of("stabilizer", "thickener"), ingredient.categories());
            assertEquals(List.of("codex_ins_2025", "eu_additive_identifiers", "efsa_xanthan"),
                ingredient.sources().stream().map(IngredientKnowledgeRepository.Source::id).toList());
            for (var source : ingredient.sources()) {
                assertFalse(source.url().isBlank());
                assertFalse(source.locator().isBlank());
                assertFalse(source.evidenceLimitations().isBlank());
            }
        }
    }

    private static void assertCode(IngredientKnowledgeRepository repository, String suffix, String expectedId) {
        var code = new IngredientKnowledgeRepository.AdditiveCode("INS", "500", suffix);
        assertEquals(expectedId, repository.findByCode(VERSION, code).orElseThrow().id());
    }
}
