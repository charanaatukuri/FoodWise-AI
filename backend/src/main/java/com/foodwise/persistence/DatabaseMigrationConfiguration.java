package com.foodwise.persistence;

import java.nio.charset.StandardCharsets;
import org.flywaydb.core.Flyway;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.core.env.Environment;

@Configuration(proxyBeanMethods = false)
@Profile("mysql-migrate")
class DatabaseMigrationConfiguration {
    @Bean
    ApplicationRunner migrateFoodwise(
            @Value("${FOODWISE_MIGRATION_URL}") String url,
            @Value("${FOODWISE_MIGRATION_USERNAME}") String username,
            @Value("${FOODWISE_MIGRATION_PASSWORD}") String password,
            Environment environment) {
        return args -> {
            if (environment.matchesProfiles("mysql")) {
                throw new IllegalStateException("Run the mysql-migrate profile separately from mysql");
            }
            var schema = DatabaseTarget.schema(url);
            DatabaseTarget.requireCredentials(username, password);
            var flyway = Flyway.configure()
                .dataSource(url + "?connectTimeout=3000&socketTimeout=10000&connectionTimeZone=UTC",
                    username, password)
                .defaultSchema(schema)
                .createSchemas(false)
                .baselineOnMigrate(false)
                .cleanDisabled(true)
                .encoding(StandardCharsets.UTF_8)
                .locations("classpath:db/migration")
                .load();
            flyway.migrate();
            flyway.validate();
        };
    }
}
