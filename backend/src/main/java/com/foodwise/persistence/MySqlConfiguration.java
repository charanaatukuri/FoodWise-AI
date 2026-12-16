package com.foodwise.persistence;

import com.zaxxer.hikari.HikariConfig;
import com.zaxxer.hikari.HikariDataSource;
import javax.sql.DataSource;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.simple.JdbcClient;

@Configuration(proxyBeanMethods = false)
@Profile("mysql & !mysql-migrate")
class MySqlConfiguration {
    @Bean(destroyMethod = "close")
    HikariDataSource foodwiseDataSource(
            @Value("${FOODWISE_DB_URL}") String url,
            @Value("${FOODWISE_DB_USERNAME}") String username,
            @Value("${FOODWISE_DB_PASSWORD}") String password) {
        DatabaseTarget.schema(url);
        DatabaseTarget.requireCredentials(username, password);

        var config = new HikariConfig();
        config.setJdbcUrl(url);
        config.setUsername(username);
        config.setPassword(password);
        config.setMaximumPoolSize(4);
        config.setMinimumIdle(0);
        config.setConnectionTimeout(3_000);
        config.setValidationTimeout(2_000);
        config.addDataSourceProperty("connectTimeout", "3000");
        config.addDataSourceProperty("socketTimeout", "5000");
        config.addDataSourceProperty("connectionTimeZone", "UTC");
        return new HikariDataSource(config);
    }

    @Bean
    LanguageRepository languageRepository(DataSource dataSource) {
        return new LanguageRepository(JdbcClient.create(dataSource));
    }

    @Bean
    IngredientKnowledgeRepository ingredientKnowledgeRepository(DataSource dataSource) {
        return new IngredientKnowledgeRepository(JdbcClient.create(dataSource));
    }
}
