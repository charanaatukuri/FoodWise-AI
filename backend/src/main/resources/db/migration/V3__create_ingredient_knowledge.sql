CREATE TABLE ingredient_catalogs (
    catalog_version VARCHAR(32) NOT NULL,
    schema_version SMALLINT NOT NULL,
    reviewed_on DATE NOT NULL,
    PRIMARY KEY (catalog_version)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_bin;

CREATE TABLE ingredient_identities (
    catalog_version VARCHAR(32) NOT NULL,
    ingredient_id VARCHAR(80) NOT NULL,
    canonical_name VARCHAR(256) NOT NULL,
    name_key VARCHAR(256) NOT NULL,
    sort_order INT NOT NULL,
    PRIMARY KEY (catalog_version, ingredient_id),
    UNIQUE (catalog_version, name_key),
    UNIQUE (catalog_version, sort_order),
    FOREIGN KEY (catalog_version) REFERENCES ingredient_catalogs (catalog_version)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_bin;

CREATE TABLE ingredient_aliases (
    catalog_version VARCHAR(32) NOT NULL,
    ingredient_id VARCHAR(80) NOT NULL,
    locale VARCHAR(10) COLLATE utf8mb4_0900_ai_ci NOT NULL,
    alias_text VARCHAR(256) NOT NULL,
    name_key VARCHAR(256) NOT NULL,
    sort_order INT NOT NULL,
    PRIMARY KEY (catalog_version, ingredient_id, locale, sort_order),
    UNIQUE (catalog_version, ingredient_id, locale, name_key),
    FOREIGN KEY (catalog_version, ingredient_id)
        REFERENCES ingredient_identities (catalog_version, ingredient_id),
    FOREIGN KEY (locale) REFERENCES languages (code)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_bin;

CREATE INDEX ix_ingredient_alias_name ON ingredient_aliases (catalog_version, name_key);

CREATE TABLE ingredient_additive_codes (
    catalog_version VARCHAR(32) NOT NULL,
    scheme VARCHAR(3) NOT NULL,
    code_number VARCHAR(4) NOT NULL,
    code_suffix VARCHAR(8) NOT NULL,
    ingredient_id VARCHAR(80) NOT NULL,
    sort_order INT NOT NULL,
    PRIMARY KEY (catalog_version, scheme, code_number, code_suffix),
    UNIQUE (catalog_version, ingredient_id, sort_order),
    CHECK (scheme IN ('INS', 'E')),
    FOREIGN KEY (catalog_version, ingredient_id)
        REFERENCES ingredient_identities (catalog_version, ingredient_id)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_bin;

CREATE TABLE ingredient_function_categories (
    category_code VARCHAR(80) NOT NULL,
    PRIMARY KEY (category_code)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_bin;

CREATE TABLE ingredient_category_links (
    catalog_version VARCHAR(32) NOT NULL,
    ingredient_id VARCHAR(80) NOT NULL,
    category_code VARCHAR(80) NOT NULL,
    sort_order INT NOT NULL,
    PRIMARY KEY (catalog_version, ingredient_id, category_code),
    UNIQUE (catalog_version, ingredient_id, sort_order),
    FOREIGN KEY (catalog_version, ingredient_id)
        REFERENCES ingredient_identities (catalog_version, ingredient_id),
    FOREIGN KEY (category_code) REFERENCES ingredient_function_categories (category_code)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_bin;

CREATE TABLE ingredient_sources (
    catalog_version VARCHAR(32) NOT NULL,
    source_id VARCHAR(80) NOT NULL,
    publisher VARCHAR(1000) NOT NULL,
    title VARCHAR(1000) NOT NULL,
    url VARCHAR(1000) NOT NULL,
    jurisdiction VARCHAR(1000) NOT NULL,
    version_or_date VARCHAR(1000) NOT NULL,
    locator VARCHAR(1000) NOT NULL,
    evidence_limitations VARCHAR(1000) NOT NULL,
    PRIMARY KEY (catalog_version, source_id),
    FOREIGN KEY (catalog_version) REFERENCES ingredient_catalogs (catalog_version)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_bin;

CREATE TABLE ingredient_evidence_links (
    catalog_version VARCHAR(32) NOT NULL,
    ingredient_id VARCHAR(80) NOT NULL,
    source_id VARCHAR(80) NOT NULL,
    sort_order INT NOT NULL,
    PRIMARY KEY (catalog_version, ingredient_id, source_id),
    UNIQUE (catalog_version, ingredient_id, sort_order),
    FOREIGN KEY (catalog_version, ingredient_id)
        REFERENCES ingredient_identities (catalog_version, ingredient_id),
    FOREIGN KEY (catalog_version, source_id)
        REFERENCES ingredient_sources (catalog_version, source_id)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_bin;
