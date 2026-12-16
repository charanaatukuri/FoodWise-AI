package com.foodwise;

import com.foodwise.persistence.IngredientKnowledgeRepository;
import com.foodwise.persistence.LanguageRepository;
import javax.sql.DataSource;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ApplicationContext;
import org.springframework.test.context.ActiveProfiles;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest
@ActiveProfiles("test-no-db")
class FoodwiseApiApplicationTests {

	@Test
	void ordinaryStartupHasNoDatabaseOrMigrationBeans(@Autowired ApplicationContext context) {
		assertArrayEquals(new String[]{"test-no-db"}, context.getEnvironment().getActiveProfiles());
		assertFalse(context.containsBean("migrateFoodwise"));
		assertTrue(context.getBeansOfType(DataSource.class).isEmpty());
		assertTrue(context.getBeansOfType(Flyway.class).isEmpty());
		assertTrue(context.getBeansOfType(LanguageRepository.class).isEmpty());
		assertTrue(context.getBeansOfType(IngredientKnowledgeRepository.class).isEmpty());
	}

}
