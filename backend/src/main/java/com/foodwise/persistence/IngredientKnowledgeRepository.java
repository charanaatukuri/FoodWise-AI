package com.foodwise.persistence;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.simple.JdbcClient;

public final class IngredientKnowledgeRepository {
    public record Snapshot(String version, int schemaVersion, LocalDate reviewedOn) {}
    public record Identity(String id, String canonicalName) {}
    public record Alias(String locale, String text) {}
    public record AdditiveCode(String scheme, String number, String suffix) {}
    public record Source(String id, String publisher, String title, String url, String jurisdiction,
                         String versionOrDate, String locator, String evidenceLimitations) {}
    public record Ingredient(Identity identity, List<Alias> aliases, List<AdditiveCode> codes,
                             List<String> categories, List<Source> sources) {}

    private static final RowMapper<Identity> IDENTITY = (row, index) ->
        new Identity(row.getString("ingredient_id"), row.getString("canonical_name"));

    private final JdbcClient jdbc;

    IngredientKnowledgeRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public Optional<Snapshot> findSnapshot(String version) {
        return jdbc.sql("""
            SELECT catalog_version, schema_version, reviewed_on
            FROM ingredient_catalogs
            WHERE catalog_version = :version
            """).param("version", version).query((row, index) -> new Snapshot(
                row.getString("catalog_version"), row.getInt("schema_version"),
                row.getObject("reviewed_on", LocalDate.class))).optional();
    }

    /** Look up a key normalized by the catalog's NFKC, dash, casefold and whitespace rules. */
    public List<Identity> findNameCandidates(String version, String nameKey) {
        return jdbc.sql("""
            SELECT i.ingredient_id, i.canonical_name
            FROM ingredient_identities i
            WHERE i.catalog_version = :version
              AND (i.name_key = :nameKey OR EXISTS (
                  SELECT 1 FROM ingredient_aliases a
                  WHERE a.catalog_version = i.catalog_version
                    AND a.ingredient_id = i.ingredient_id AND a.name_key = :nameKey
              ))
            ORDER BY i.sort_order
            """).params(Map.of("version", version, "nameKey", nameKey)).query(IDENTITY).list();
    }

    /** Use an exact normalized scheme and code, with an empty suffix for an unsuffixed code. */
    public Optional<Identity> findByCode(String version, AdditiveCode code) {
        return jdbc.sql("""
            SELECT i.ingredient_id, i.canonical_name
            FROM ingredient_additive_codes c
            JOIN ingredient_identities i ON i.catalog_version = c.catalog_version
                AND i.ingredient_id = c.ingredient_id
            WHERE c.catalog_version = :version AND c.scheme = :scheme
                AND c.code_number = :number AND c.code_suffix = :suffix
            """).params(Map.of("version", version, "scheme", code.scheme(),
                "number", code.number(), "suffix", code.suffix())).query(IDENTITY).optional();
    }

    public Optional<Ingredient> findById(String version, String id) {
        var params = Map.of("version", version, "id", id);
        return jdbc.sql("""
            SELECT ingredient_id, canonical_name FROM ingredient_identities
            WHERE catalog_version = :version AND ingredient_id = :id
            """).params(params).query(IDENTITY).optional().map(identity -> {
                var aliases = jdbc.sql("""
                    SELECT locale, alias_text FROM ingredient_aliases
                    WHERE catalog_version = :version AND ingredient_id = :id
                    ORDER BY locale, sort_order
                    """).params(params).query((row, index) ->
                        new Alias(row.getString("locale"), row.getString("alias_text"))).list();
                var codes = jdbc.sql("""
                    SELECT scheme, code_number, code_suffix FROM ingredient_additive_codes
                    WHERE catalog_version = :version AND ingredient_id = :id
                    ORDER BY sort_order
                    """).params(params).query((row, index) -> new AdditiveCode(
                        row.getString("scheme"), row.getString("code_number"), row.getString("code_suffix"))).list();
                var categories = jdbc.sql("""
                    SELECT category_code FROM ingredient_category_links
                    WHERE catalog_version = :version AND ingredient_id = :id
                    ORDER BY sort_order
                    """).params(params).query(String.class).list();
                var sources = jdbc.sql("""
                    SELECT s.source_id, s.publisher, s.title, s.url, s.jurisdiction,
                        s.version_or_date, s.locator, s.evidence_limitations
                    FROM ingredient_evidence_links e
                    JOIN ingredient_sources s ON s.catalog_version = e.catalog_version
                        AND s.source_id = e.source_id
                    WHERE e.catalog_version = :version AND e.ingredient_id = :id
                    ORDER BY e.sort_order
                    """).params(params).query((row, index) -> new Source(
                        row.getString("source_id"), row.getString("publisher"), row.getString("title"),
                        row.getString("url"), row.getString("jurisdiction"), row.getString("version_or_date"),
                        row.getString("locator"), row.getString("evidence_limitations"))).list();
                return new Ingredient(identity, List.copyOf(aliases), List.copyOf(codes),
                    List.copyOf(categories), List.copyOf(sources));
            });
    }
}
