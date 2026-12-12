package com.foodwise.persistence;

import java.util.regex.Pattern;

final class DatabaseTarget {
    private static final Pattern URL = Pattern.compile(
        "jdbc:mysql://(?:127\\.0\\.0\\.1|localhost)(?::[0-9]{1,5})?/(foodwise_dev|foodwise_test)");

    private DatabaseTarget() {}

    static String schema(String url) {
        var target = URL.matcher(url);
        if (!target.matches()) {
            throw new IllegalArgumentException("Use a loopback JDBC URL for foodwise_dev or foodwise_test without query parameters");
        }
        return target.group(1);
    }

    static void requireCredentials(String username, String password) {
        if (username.isBlank() || password.isBlank() || username.equalsIgnoreCase("root")) {
            throw new IllegalArgumentException("Supply a dedicated FoodWise database account and password");
        }
    }
}
