package com.foodwise.persistence;

import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class DatabaseTargetTest {
    @Test
    void acceptsOnlyDedicatedLocalSchemas() {
        assertEquals("foodwise_dev", DatabaseTarget.schema("jdbc:mysql://127.0.0.1:3306/foodwise_dev"));
        assertEquals("foodwise_test", DatabaseTarget.schema("jdbc:mysql://localhost/foodwise_test"));
        assertThrows(IllegalArgumentException.class, () -> DatabaseTarget.schema("jdbc:mysql://localhost/mysql"));
        assertThrows(IllegalArgumentException.class, () -> DatabaseTarget.schema("jdbc:mysql://db/foodwise_dev"));
        assertThrows(IllegalArgumentException.class, () ->
            DatabaseTarget.schema("jdbc:mysql://localhost/foodwise_test?user=root"));
    }

    @Test
    void rejectsRootAndBlankPasswords() {
        assertThrows(IllegalArgumentException.class, () -> DatabaseTarget.requireCredentials("root", "example"));
        assertThrows(IllegalArgumentException.class, () -> DatabaseTarget.requireCredentials("foodwise_app", ""));
    }
}
