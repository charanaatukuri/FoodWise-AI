package com.foodwise.persistence;

import java.nio.file.Path;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeSet;
import java.util.regex.Pattern;
import javax.sql.DataSource;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;
import org.springframework.context.annotation.AnnotationConfigApplicationContext;
import org.springframework.core.env.MapPropertySource;
import org.springframework.jdbc.core.simple.JdbcClient;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

@EnabledIfSystemProperty(named = "foodwise.mysql.ingredient.it", matches = "true")
class MySqlIngredientKnowledgeIT {
    private static final Pattern CODE = Pattern.compile("(INS|E) ([0-9]+)\\s*(.*)");

    @Test
    void readsCatalogFromDedicatedTestSchema() throws Exception {
        try (var context = openVerifiedContext()) {
            var repository = context.getBean(IngredientKnowledgeRepository.class);
            String version = "1.1.0";
            assertEquals(1, repository.findSnapshot(version).orElseThrow().schemaVersion());
            assertEquals(List.of("cane_jaggery"), repository.findNameCandidates(version, "गन्ने का गुड़")
                .stream().map(IngredientKnowledgeRepository.Identity::id).toList());
            assertEquals("sodium_hydrogen_carbonate", repository.findByCode(version,
                new IngredientKnowledgeRepository.AdditiveCode("INS", "500", "(ii)")).orElseThrow().id());
            assertTrue(repository.findByCode(version,
                new IngredientKnowledgeRepository.AdditiveCode("INS", "500", "")).isEmpty());
            var xanthan = repository.findById(version, "xanthan_gum").orElseThrow();
            assertTrue(xanthan.aliases().contains(new IngredientKnowledgeRepository.Alias("te", "జాంతన్ గమ్")));
            assertEquals(List.of("stabilizer", "thickener"), xanthan.categories());
            assertTrue(xanthan.sources().stream().anyMatch(source -> source.id().equals("efsa_xanthan")));
            assertFalse(xanthan.sources().stream().anyMatch(source -> source.evidenceLimitations().isBlank()));
            assertTrue(repository.findById(version, "absent").isEmpty());
        }
    }

    @Test
    void matchesEntireJsonCatalog() throws Exception {
        var catalog = JsonMapper.builder().build().readTree(
            Path.of("..", "ai-service", "tests", "fixtures", "catalog_1_1_0.json").toFile());
        String version = catalog.path("catalog_version").asText();
        assertEquals("1.1.0", version);
        var records = catalog.path("records");
        assertEquals(50, records.size());

        var sources = new HashMap<String, IngredientKnowledgeRepository.Source>();
        for (var source : catalog.path("sources")) {
            String id = source.path("id").asText();
            sources.put(id, new IngredientKnowledgeRepository.Source(id, source.path("publisher").asText(),
                source.path("title").asText(), source.path("url").asText(), source.path("jurisdiction").asText(),
                source.path("version_or_date").asText(), source.path("locator").asText(),
                source.path("evidence_limitations").asText()));
        }
        assertEquals(14, sources.size());
        try (var context = openVerifiedContext()) {
            var repository = context.getBean(IngredientKnowledgeRepository.class);
            var jdbc = JdbcClient.create(context.getBean(DataSource.class));
            assertEquals(new IngredientKnowledgeRepository.Snapshot(version, catalog.path("schema_version").asInt(),
                LocalDate.parse(catalog.path("reviewed_on").asText())), repository.findSnapshot(version).orElseThrow());
            assertEquals(valuesById(records), jdbc.sql("""
                SELECT ingredient_id FROM ingredient_identities
                WHERE catalog_version = :version ORDER BY sort_order
                """).param("version", version).query(String.class).list());
            assertEquals(new TreeSet<>(sources.keySet()), new TreeSet<>(jdbc.sql("""
                SELECT source_id FROM ingredient_sources WHERE catalog_version = :version
                """).param("version", version).query(String.class).list()));

            var categories = new TreeSet<String>();
            for (var record : records) {
                var expected = expectedIngredient(record, sources);
                var identity = expected.identity();
                assertEquals(expected, repository.findById(version, identity.id()).orElseThrow(), identity.id());
                categories.addAll(expected.categories());
                for (var code : expected.codes()) {
                    assertEquals(identity, repository.findByCode(version, code).orElseThrow(), code.toString());
                }
            }
            assertEquals(categories, new TreeSet<>(jdbc.sql(
                "SELECT category_code FROM ingredient_function_categories").query(String.class).list()));
            assertTrue(repository.findNameCandidates(version, "foodwise-unknown-test-catalog-key").isEmpty());
            assertTrue(repository.findByCode(version,
                new IngredientKnowledgeRepository.AdditiveCode("INS", "500", "(iii)")).isEmpty());
        }
    }

    private static List<String> valuesById(JsonNode records) {
        var ids = new ArrayList<String>();
        records.forEach(record -> ids.add(record.path("id").asText()));
        return ids;
    }

    private static IngredientKnowledgeRepository.Ingredient expectedIngredient(
            JsonNode record, Map<String, IngredientKnowledgeRepository.Source> sources) {
        var identity = new IngredientKnowledgeRepository.Identity(record.path("id").asText(),
            record.path("canonical_name").asText());
        var aliases = new ArrayList<IngredientKnowledgeRepository.Alias>();
        for (String locale : List.of("en", "hi", "te")) {
            record.path("aliases").path(locale).forEach(alias ->
                aliases.add(new IngredientKnowledgeRepository.Alias(locale, alias.asText())));
        }
        var codes = new ArrayList<IngredientKnowledgeRepository.AdditiveCode>();
        for (var code : record.path("codes")) {
            var match = CODE.matcher(code.asText());
            assertTrue(match.matches(), code.asText());
            codes.add(new IngredientKnowledgeRepository.AdditiveCode(match.group(1), match.group(2), match.group(3)));
        }
        var categories = new ArrayList<String>();
        record.path("functional_categories").forEach(category -> categories.add(category.asText()));
        var evidence = new ArrayList<IngredientKnowledgeRepository.Source>();
        record.path("source_ids").forEach(source -> evidence.add(sources.get(source.asText())));
        return new IngredientKnowledgeRepository.Ingredient(identity, aliases, codes, categories, evidence);
    }

    private static AnnotationConfigApplicationContext openVerifiedContext() throws Exception {
        String url = "jdbc:mysql://127.0.0.1:3306/foodwise_test";
        String username = "foodwise_test_reader";
        if (!url.equals(System.getenv("FOODWISE_TEST_DB_URL"))
                || !username.equals(System.getenv("FOODWISE_TEST_READER_USERNAME"))) {
            throw new IllegalStateException("Use the dedicated loopback test URL and reader account");
        }
        String password = System.getenv("FOODWISE_TEST_READER_PASSWORD");
        DatabaseTarget.requireCredentials(username, password);

        var context = new AnnotationConfigApplicationContext();
        try {
            context.getEnvironment().setActiveProfiles("mysql");
            context.getEnvironment().getPropertySources().addFirst(new MapPropertySource("ingredientTestReader",
                Map.of("FOODWISE_DB_URL", url, "FOODWISE_DB_USERNAME", username, "FOODWISE_DB_PASSWORD", password)));
            context.register(MySqlConfiguration.class);
            context.refresh();
            try (var connection = context.getBean(DataSource.class).getConnection();
                 var query = connection.prepareStatement("SELECT CURRENT_USER()");
                 var rows = query.executeQuery()) {
                assertEquals("foodwise_test", connection.getCatalog());
                assertTrue(rows.next());
                assertEquals("foodwise_test_reader@127.0.0.1", rows.getString(1));
            }

            return context;
        } catch (Exception | Error failure) {
            context.close();
            throw failure;
        }
    }
}
