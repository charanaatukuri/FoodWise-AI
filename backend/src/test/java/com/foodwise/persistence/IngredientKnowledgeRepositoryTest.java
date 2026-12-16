package com.foodwise.persistence;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.time.LocalDate;
import java.util.List;
import javax.sql.DataSource;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.jdbc.core.simple.JdbcClient;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class IngredientKnowledgeRepositoryTest {
    private static final String VERSION = "1.1.0";
    private final DataSource dataSource = mock(DataSource.class);
    private final Connection connection = mock(Connection.class);
    private final PreparedStatement statement = mock(PreparedStatement.class);
    private final IngredientKnowledgeRepository repository = new IngredientKnowledgeRepository(JdbcClient.create(dataSource));

    @BeforeEach
    void databaseBoundary() throws Exception {
        when(dataSource.getConnection()).thenReturn(connection);
        when(connection.prepareStatement(anyString())).thenReturn(statement);
    }

    @Test
    void nameLookupBindsUnicodeKeyAndReturnsAllCandidatesInDatabaseOrder() throws Exception {
        var rows = mock(ResultSet.class);
        when(rows.next()).thenReturn(true, true, false);
        when(rows.getString("ingredient_id")).thenReturn("first", "second");
        when(rows.getString("canonical_name")).thenReturn("First", "Second");
        when(statement.executeQuery()).thenReturn(rows);
        String key = "సోడియం ' उदाहरण";

        assertEquals(List.of("first", "second"), repository.findNameCandidates(VERSION, key).stream()
            .map(IngredientKnowledgeRepository.Identity::id).toList());

        var sql = ArgumentCaptor.forClass(String.class);
        verify(connection).prepareStatement(sql.capture());
        assertFalse(sql.getValue().contains(key));
        assertTrue(sql.getValue().contains("ORDER BY i.sort_order"));
        verify(statement).setString(1, VERSION);
        verify(statement).setString(2, key);
        verify(statement).setString(3, key);
        verify(rows).close();
    }

    @Test
    void codeLookupBindsTheSchemeNumberAndSuffixAndKeepsUnknownEmpty() throws Exception {
        var rows = mock(ResultSet.class);
        when(rows.next()).thenReturn(false);
        when(statement.executeQuery()).thenReturn(rows);

        assertTrue(repository.findByCode(VERSION,
            new IngredientKnowledgeRepository.AdditiveCode("INS", "500", "(iii)")).isEmpty());

        verify(statement).setString(1, VERSION);
        verify(statement).setString(2, "INS");
        verify(statement).setString(3, "500");
        verify(statement).setString(4, "(iii)");
    }

    @Test
    void detailsPreserveLocalizedAliasAndSourceLimitations() throws Exception {
        var identity = oneRow();
        when(identity.getString("ingredient_id")).thenReturn("jaggery");
        when(identity.getString("canonical_name")).thenReturn("Cane jaggery");
        var alias = oneRow();
        when(alias.getString("locale")).thenReturn("hi");
        when(alias.getString("alias_text")).thenReturn("गन्ने का गुड़");
        var source = oneRow();
        when(source.getString("source_id")).thenReturn("fssai");
        when(source.getString("evidence_limitations")).thenReturn("Identity only");
        var code = mock(ResultSet.class);
        var category = mock(ResultSet.class);
        when(statement.executeQuery()).thenReturn(identity, alias, code, category, source);

        var result = repository.findById(VERSION, "jaggery").orElseThrow();

        assertEquals("Cane jaggery", result.identity().canonicalName());
        assertEquals(List.of(new IngredientKnowledgeRepository.Alias("hi", "गन्ने का गुड़")), result.aliases());
        assertTrue(result.codes().isEmpty());
        assertTrue(result.categories().isEmpty());
        assertEquals("Identity only", result.sources().get(0).evidenceLimitations());
    }

    @Test
    void snapshotPreservesVersionAndReviewDate() throws Exception {
        var rows = oneRow();
        var date = LocalDate.of(2026, 12, 16);
        when(rows.getString("catalog_version")).thenReturn(VERSION);
        when(rows.getInt("schema_version")).thenReturn(1);
        when(rows.getObject("reviewed_on", LocalDate.class)).thenReturn(date);
        when(statement.executeQuery()).thenReturn(rows);

        assertEquals(new IngredientKnowledgeRepository.Snapshot(VERSION, 1, date),
            repository.findSnapshot(VERSION).orElseThrow());
    }

    private static ResultSet oneRow() throws Exception {
        var result = mock(ResultSet.class);
        when(result.next()).thenReturn(true, false);
        return result;
    }
}
