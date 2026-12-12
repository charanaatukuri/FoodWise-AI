package com.foodwise.persistence;

import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.simple.JdbcClient;

public final class LanguageRepository {
    public record Language(String code, String nativeName, int sortOrder) {}

    private static final RowMapper<Language> LANGUAGE = (row, index) ->
        new Language(row.getString("code"), row.getString("native_name"), row.getInt("sort_order"));

    private final JdbcClient jdbc;

    LanguageRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public Optional<Language> findByCode(String code) {
        return jdbc.sql("SELECT code, native_name, sort_order FROM languages WHERE code = :code")
            .param("code", code)
            .query(LANGUAGE)
            .optional();
    }

    public List<Language> findAll() {
        return jdbc.sql("SELECT code, native_name, sort_order FROM languages ORDER BY sort_order")
            .query(LANGUAGE)
            .list();
    }
}
