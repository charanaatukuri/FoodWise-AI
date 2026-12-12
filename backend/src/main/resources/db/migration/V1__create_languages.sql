CREATE TABLE languages (
    code VARCHAR(10) NOT NULL,
    native_name VARCHAR(80) NOT NULL,
    sort_order SMALLINT UNSIGNED NOT NULL,
    CONSTRAINT pk_languages PRIMARY KEY (code),
    CONSTRAINT uq_languages_sort_order UNIQUE (sort_order)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
