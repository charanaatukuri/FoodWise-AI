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

## Development runtime lookup

Run this read-only check only after live verification is approved. Use the existing MySQL instance and the dedicated `foodwise_app@127.0.0.1` account. The test checks the real Spring Boot `mysql` profile in a non-web context and closes the connection pool when finished.

In a private PowerShell terminal, check the service and connect using the MySQL client's password prompt.

```powershell
Get-Service -Name MySQL80 | Select-Object Name, Status
Test-NetConnection -ComputerName 127.0.0.1 -Port 3306 -InformationLevel Quiet
mysql.exe --protocol=TCP --host=127.0.0.1 --port=3306 --user=foodwise_app --password --database=foodwise_dev
```

Expect `Running` and `True`. In the MySQL client, run:

```sql
SELECT VERSION(), DATABASE(), CURRENT_USER();
SHOW GRANTS;
SELECT code, native_name, HEX(native_name) AS utf8_hex, sort_order
FROM languages
ORDER BY sort_order;
EXIT;
```

Expect `foodwise_dev` and `foodwise_app@127.0.0.1`, with only `USAGE ON *.*` and `SELECT` on `foodwise_dev.languages`. Expect `en | English | 1`, `te | తెలుగు | 2`, and `hi | हिन्दी | 3`. Stop if the instance, account, grants, or catalog rows differ.

From the repository root, use a fresh private terminal for the test. The password prompt is masked. The password is passed to the Maven test process through its temporary environment and removed from the shell afterward.

```powershell
Set-Location backend
if (Get-ChildItem Env: | Where-Object Name -match '^(SPRING[_.]|FOODWISE[_.]|JAVA_TOOL_OPTIONS$|JDK_JAVA_OPTIONS$|MAVEN_OPTS$|MAVEN_ARGS$)') {
    throw 'Use a fresh terminal without inherited application or JVM overrides.'
}

$password = Read-Host 'Password for foodwise_app' -AsSecureString
try {
    $env:FOODWISE_DB_URL = 'jdbc:mysql://127.0.0.1:3306/foodwise_dev'
    $env:FOODWISE_DB_USERNAME = 'foodwise_app'
    $env:FOODWISE_DB_PASSWORD = [System.Net.NetworkCredential]::new('', $password).Password
    .\mvnw.cmd -o -B -ntp '-Dtest=MySqlRuntimeIT' '-Dfoodwise.mysql.runtime.it=true' test
    if ($LASTEXITCODE -ne 0) { throw 'Runtime verification failed. Stop and review the result.' }
} finally {
    Remove-Item Env:FOODWISE_DB_URL, Env:FOODWISE_DB_USERNAME, Env:FOODWISE_DB_PASSWORD -ErrorAction SilentlyContinue
    $password.Dispose()
    Remove-Variable password
}
```

Expect `BUILD SUCCESS` with 1 test, 0 failures, 0 errors and 0 skipped. The test verifies the authenticated JDBC identity, the ordered catalog, each individual lookup, the unknown-code result, and the absence of the migration runner and Flyway. An explicitly selected test without the opt-in flag reports a skip. Ordinary builds and hosted Foundation CI do not select the test.

### Verified development runtime results

The project owner confirmed MySQL service connectivity and successful authentication as `foodwise_app@127.0.0.1` on `foodwise_dev`. The initial login returned MySQL Error 1045. A subsequent attempt succeeded without password rotation or permission changes. The owner verified the approved read-only grants and all three ordered language records with exact Unicode values.

The owner confirmed that `MySqlRuntimeIT` returned `BUILD SUCCESS` with 1 test, 0 failures, 0 errors and 0 skipped. The final database baseline was unchanged and the temporary database environment variables were removed.
