# FoodWise MySQL foundation

Provisioning and database writes require separate approval. The SQL below is a proposed script for review. Use an authorized database administrator in a private local MySQL session for provisioning only. Connect the application with its dedicated runtime account.

## Preflight

Confirm the live server version and check both proposed schema names and all proposed account names at any host. If either query returns a row, stop and confirm ownership. Run the bootstrap statements only on the agreed MySQL instance.

```sql
SELECT VERSION();
SELECT SCHEMA_NAME FROM information_schema.SCHEMATA
WHERE SCHEMA_NAME IN ('foodwise_dev', 'foodwise_test');
SELECT User, Host FROM mysql.user
WHERE User IN ('foodwise_migrator', 'foodwise_app', 'foodwise_test_migrator',
               'foodwise_test_reader', 'foodwise_test_writer');
```

## Proposed provisioning SQL

Each `CREATE USER` generates a unique password and returns it in the local MySQL session. Save it privately. Never copy the output to chat, logs, or the repository. Run the schema and account creation blocks after the preflight. MySQL provisioning statements can take effect individually. If one fails, inspect what was created before continuing.

```sql
CREATE DATABASE foodwise_dev CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE DATABASE foodwise_test CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;

CREATE USER 'foodwise_migrator'@'127.0.0.1' IDENTIFIED BY RANDOM PASSWORD;
CREATE USER 'foodwise_app'@'127.0.0.1' IDENTIFIED BY RANDOM PASSWORD;
CREATE USER 'foodwise_test_migrator'@'127.0.0.1' IDENTIFIED BY RANDOM PASSWORD;
CREATE USER 'foodwise_test_reader'@'127.0.0.1' IDENTIFIED BY RANDOM PASSWORD;
CREATE USER 'foodwise_test_writer'@'127.0.0.1' IDENTIFIED BY RANDOM PASSWORD;

GRANT CREATE, INDEX, SELECT, INSERT ON foodwise_dev.* TO 'foodwise_migrator'@'127.0.0.1';
GRANT CREATE, INDEX, SELECT, INSERT ON foodwise_test.* TO 'foodwise_test_migrator'@'127.0.0.1';
```

The initial grants allow each migrator to create tables and indexes, read rows, and insert seed data and migration history in its own schema. Flyway 12.11.0 also uses a locking read (`SELECT ... FOR UPDATE`) on `flyway_schema_history` before it records a migration. The initial grants alone cannot authorize that read on MySQL 8.0. [MySQL locking-read privileges](https://dev.mysql.com/doc/refman/8.0/en/innodb-locking-reads.html)

### Verified first-run sequence for foodwise_dev

Use this sequence only for a newly provisioned, empty development schema and with separate approval. First confirm that only the dedicated migrator will use the schema during bootstrap. The initial `UPDATE` grant covers the dedicated schema until Flyway creates its history table.

1. In the administrator session, grant temporary `UPDATE` on `foodwise_dev.*` to `foodwise_migrator@127.0.0.1`.
2. Run the `mysql-migrate` command from the [README](../README.md) with the development migrator credentials and verify V1 and V2. Flyway clean and automatic schema creation stay disabled.
3. Once the history table exists, grant `UPDATE` on `foodwise_dev.flyway_schema_history` only and revoke the temporary schema-wide `UPDATE`. Verify the final grants, then rerun the migration and confirm it applies zero migrations.

If the first run fails, stop and review the schema, history and temporary grant before retrying. The test schema already passed this verification with history-table `UPDATE` only. Its empty `languages_v1_partial_backup` remains preserved.

The development schema is already at V2. The first run applied and validated both migrations. The repeat run with narrowed grants applied zero migrations, returned `BUILD SUCCESS`, and left both history entries and all three language records unchanged. The final `foodwise_migrator@127.0.0.1` grants are `SELECT`, `INSERT`, `CREATE`, and `INDEX` on `foodwise_dev.*` and `UPDATE` on `foodwise_dev.flyway_schema_history` only. Temporary schema-wide `UPDATE` was revoked.

### Verified runtime and test access

The owner applied the following table-level grants and verified each with `SHOW GRANTS`. Each account has only its listed grant and `USAGE ON *.*`. These commands are retained for reference.

```sql
GRANT SELECT ON foodwise_dev.languages TO 'foodwise_app'@'127.0.0.1';
GRANT SELECT ON foodwise_test.languages TO 'foodwise_test_reader'@'127.0.0.1';
GRANT SELECT, INSERT, DELETE ON foodwise_test.languages TO 'foodwise_test_writer'@'127.0.0.1';
```

The runtime and test reader can retrieve only the catalog. The test writer can insert, read, and delete the synthetic fixture on the dedicated test table. No account receives global grants, permission to manage users, or grant option.

## Verify after authorization

Grant verification and the initial live JDBC verification are complete. Obtain separate approval before repeating a fixture write.

1. Use TCP loopback and prompt locally for each password, for example `mysql.exe --protocol=TCP -h 127.0.0.1 -u foodwise_app -p foodwise_dev`. Confirm `SELECT VERSION(), DATABASE(), CURRENT_USER();` and `SHOW GRANTS;` for each account. Compare grants with the intended account and schema before testing.
2. Review Flyway validation and migration history in each schema using its migrator. Check that there are two successful versions and that the second run adds no entries.
3. Run the opt-in test with the test reader and test writer variables from the [environment example](../backend/.env.example). Confirm multilingual retrieval, committed fixture visibility through another connection, and fixture cleanup. The test refuses a URL targeting any schema except `foodwise_test`.
4. Verify the normal guest flow and credential-free wrapper build separately. Keep uploads ephemeral. Only the language catalog is in scope for this database batch.

### Verified JDBC results

The owner ran the reader and writer methods separately against `foodwise_test`. The reader verified exact English, Telugu, and Hindi strings, ordering, Telugu lookup, and unknown-code handling. The first writer attempt failed authentication before any insert. After private password regeneration, secondary-password discard, and verification of a fresh CLI login with unchanged grants, the writer retry passed. It inserted one committed fixture, read it from a separate connection, and deleted it by its generated key. Each successful method run reported one test, zero failures, errors or skips, and `BUILD SUCCESS`.

The final read-only comparison matched the baseline. All three original records retained their UTF-8 bytes and sort orders, no fixture remained, both Flyway entries stayed successful with identical checksums, and the preserved backup contained zero rows.
