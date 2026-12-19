# FoodWise AI — Development progress

**Updated:** 12 December 2026

**Stage:** Phase 2 closed for loopback development. Phase 3J.2 added the multilingual guest text-analysis screens on `feature/ingredient-intelligence`. OCR resolution awaits a cleared bootstrap and zlib builds. Public deployment remains blocked.

## Completed

- [x] Saved the [approved development plan](DEVELOPMENT_PLAN.md), including the proposed folder tree, architecture, scope, data, contracts, team assignments, phase gates and event schedule.
- [x] Started this tracker with decisions, checks, errors and pending work.
- [x] Inspected the existing workspace, Git history, tracking branch and remote.
- [x] Reviewed [AGENTS.md](../AGENTS.md), [PROJECT_REQUIREMENTS.md](../PROJECT_REQUIREMENTS.md) and [.gitignore](../.gitignore). Their tracked contents matched HEAD during inspection.
- [x] Checked installed tools and documented remaining dependencies and compatibility gates.
- [x] Documented GitHub connection options and proposed folders. The only new directory created was docs/.

## Phase 1 planning batch

- [x] Owner confirmed charanaatukuri/FoodWise-AI as the intended GitHub repository. Retain the existing origin and main tracking configuration.
- [x] Reviewed AGENTS.md, PROJECT_REQUIREMENTS.md, the approved plan and the prior tracker before drafting.
- [x] Defined the public and private [API contracts](API_CONTRACTS.md), including labeled mock payloads and no guest persistence.
- [x] Prepared [mobile wireframes](UI_WIREFRAMES.md) for both scan journeys, assisted mode, localization and recovery states.
- [x] Checked exact release metadata and CPU wheel availability in the [dependency matrix](DEPENDENCY_MATRIX.md).
- [x] Defined six independent workstreams and review gates in [team tasks](TEAM_TASKS.md).

## Workspace snapshot

| Check | Result |
|---|---|
| Workspace | C:\Users\jaswa\Documents\Jashu\FoodWise-AI is the existing Git root. |
| Starting Git state | Clean working tree. Local main tracks origin/main. Both local refs point to e9830f7, the existing initial commit. This is a local observation without fetching from GitHub. |
| Configured origin | https://github.com/charanaatukuri/FoodWise-AI.git for fetch and push. Remote ownership, access and live state were outside this check. |
| Tracked project files | AGENTS.md, PROJECT_REQUIREMENTS.md and .gitignore. |
| Current changes | Phase 1 planning documents are committed by the owner. This batch adds the three local app scaffolds, documentation and tests as uncommitted workspace changes. |
| Ignore rules | Existing rules cover .venv, Python caches, node_modules, dist, target, environment files and common trained weight formats. Spot checks confirmed .env.example can be tracked. Select dedicated raw dataset and artifact paths before adding corresponding exclusions. |

## Environment and compatibility checks

| Installation | Observed | Remaining check |
|---|---|---|
| Python and pip | Python 3.12.10 and pip 25.0.1 in the project .venv. | Reuse this interpreter. Check exact 64-bit Windows Python 3.12 wheels and shared NumPy constraints before choosing model packages. |
| Java | Temurin java and javac 17.0.20.1. | Use Java 17-compatible Spring Boot and matching springdoc. Confirm the chosen Maven distribution runs under this JDK via the wrapper after approval. |
| Node and npm | Node 26.13.0 and npm.cmd 11.12.1. | Node meets Vite 8's documented minimum. Review engine and peer ranges for the exact React, Vite, Tailwind and PWA versions together. |
| MySQL | MySQL80 running, client 8.0.46, localhost port 3306 reachable. | Check the server version and credentials through an approved authenticated connection to a dedicated FoodWise schema. Reuse the existing installation. |
| Git | 2.53.0.windows.2. | The owner confirmed the existing remote. Publishing requires separate approval. |
| Maven | Global mvn was not found on PATH. The backend wrapper has yet to be scaffolded. | Use the official checked-in wrapper only. Global Maven is unnecessary. |

No hard incompatibility was observed among the installed tools. Exact proposed releases and declared compatibility are in the dependency matrix. Application builds and transitive lock resolution remain pending the approved scaffold. Main risk areas are Vite plugin peer ranges, Spring Boot/springdoc alignment and Python native wheels, especially the PyTorch/torchvision pair and the NumPy ranges shared by OpenCV and TensorFlow. Select stable versions from publisher metadata first. Then, with download permission, verify dependency resolution, builds and small CPU inference jobs. Benchmark cold startup, RAM and warm latency with both ML stacks before choosing eager or lazy initialization. [Vite requirements](https://vite.dev/blog/announcing-vite8) · [Spring Boot requirements](https://docs.spring.io/spring-boot/system-requirements.html) · [springdoc compatibility](https://springdoc.org/faq.html) · [TensorFlow wheel requirements](https://www.tensorflow.org/install/pip) · [EasyOCR Windows setup](https://github.com/JaidedAI/EasyOCR)

### Dependencies pending approval

| When needed | Items |
|---|---|
| Foundation/basic app | Frontend scaffold and locked npm dependencies, official Spring Boot scaffold and Maven Wrapper distribution, Java dependencies, FastAPI/Uvicorn/Pydantic/multipart packages in the existing .venv, and test runners as the relevant layers are added. |
| OCR and nutrition | OpenCV headless, EasyOCR, compatible CPU PyTorch and torchvision, and separately authorized OCR weights. Start with rules and reviewed aliases. |
| Freshness | TensorFlow and compatible Keras, approved licensed training data, optional pretrained MobileNetV2 weights, and evaluated runtime artifact. CPU first. |
| Access and testing | PWA and QR libraries, actual target phones with Telugu and Hindi speech checks, an NTAG213 tag and compatible tag-writing app, and physical QR samples. Verify availability before purchasing anything. |
| Secondary scope | ZXing, spaCy, scikit-learn ranking, account and email integrations, inventory and reminders when the corresponding features justify them. |

## Phase 1 implementation checklist

The following items are planned. Continue after the project owner approves the next batch.

- [ ] Confirm hackathon rules covering prebuilt code, outside datasets, pretrained models and downloaded weights. Record allowed sources and applicable attribution.
- [x] Confirmed the team GitHub destination and inspected the existing initial commit.
- [ ] Review the documentation diff and obtain separate approval before any commit or push.
- [ ] Review the proposed folder tree in the [development plan](DEVELOPMENT_PLAN.md#team-and-repository). Keep docs in the root docs/ folder and create each application directory only when its phase needs it. frontend/ is the UI, backend/ the public Java API, and ai-service/ the private Python analysis service. Keep training, data, SQL, shared tests and hardware guidance in their designated folders.
- [x] Agree on the first mobile wireframes for language choice, assisted home, label capture and correction, and the quantity report. Include camera denial and manual entry.
- [x] Agree on public Spring and private FastAPI contract examples for health, multipart upload, validation, unavailable services and localized results before parallel implementation.
- [ ] Establish a dedicated development schema and account plan and a separate test schema plan. Obtain permission before any database setup. Review incremental migrations with the backend owner.
- [x] Selected exact baseline releases and documented declared compatibility and CPU wheel availability.
- [ ] Recheck advisories, resolve transitives, and verify builds and CPU imports after separate download approval.
- [x] Generate the official wrapper and pin its Maven distribution/checksum. From backend/, verify .\mvnw.cmd --version, .\mvnw.cmd clean install and .\mvnw.cmd test. Document .\mvnw.cmd spring-boot:run. Use ./mvnw on Linux CI.
- [x] Resolve and lock frontend dependencies, build React, and verify approved Python requirements in the existing .venv. A second teammate should reproduce setup from the lockfiles.
- [ ] Draft README setup steps and placeholder-only environment examples when the real entry points and configuration names exist. Ask a second teammate to reproduce approved setup on Windows.
- [ ] Test Telugu and Hindi speech and visual fallback on target phones. Test a public HTTPS QR link and an NTAG213 NDEF URI link. Record device, browser, language, result and fallback.
- [ ] Before model downloads, review the shortlisted licences, class coverage, specimen grouping and event permissions. Agree on annotation instructions for real Indian food labels and independent test data.
- [ ] Record checks, errors and deferred items here. Review Phase 1 before starting Phase 2.

## GitHub repository

The owner confirmed the existing origin at https://github.com/charanaatukuri/FoodWise-AI.git. Keep this remote and local main tracking origin/main. Use the branches proposed in the team tasks when approved. Wait for separate authorization to commit or push.


## Technical decisions, errors and test results

| Date | Check or decision | Result |
|---|---|---|
| 2026-12-11 | Development boundaries | Preserve the approved guest-first architecture, prioritize packaged-food analysis, and keep one FastAPI service. Current work is documentation and inspection only. |
| 2026-12-11 | Git baseline | Initial commit and origin already exist, superseding the earlier planning snapshot. Treat the existing history as the starting point. |
| 2026-12-11 | Python sandbox check | The Windows Store interpreter could not start in the sandbox. A read-only check outside it confirmed Python 3.12.10 and .venv pip 25.0.1. This required no environment repair. |
| 2026-12-11 | Read-only environment and ignore checks | Node/npm, Java, Git and the MySQL client responded. TCP 3306 responded. Representative ignored paths were excluded and the .env.example placeholder was eligible for tracking. |
| 2026-12-11 | Build, tests and database login | Application builds and tests await scaffolds and approved dependencies. MySQL login awaits dedicated credentials. Phone and model performance are unmeasured. |

| 2026-12-11 | Registry review | Direct sandbox requests were blocked. Authorized metadata-only registry checks verified pinned npm/PyPI releases, the Spring Boot BOM, and matching Python 3.12 Windows CPU PyTorch wheel entries. No package artifacts were retrieved. |
| 2026-12-11 | API and UX decisions | Use one synchronous upload endpoint per scan type, stateless OCR correction, localized payloads, and explicit uncertainty and missing-value fields. Proposed request limits and timeouts require runtime testing. |
| 2026-12-11 | Planning checks | JSON examples parse, and the four documents and tracker were checked in the working tree. Application tests await approved scaffolds. |

**Remaining gates:** Confirm event rules, review shared contracts and locale copy, obtain approval to scaffold and download dependencies, and check actual phone speech and NFC/QR. Dedicated database access, data/weight permissions, clean builds, resolved dependency locks, model imports and performance tests still need verification at the relevant phase.

**Planning handoff:** The approved scaffold and live integration results are recorded in Phase 1C below.

## Phase 1C — Application scaffolding and initial service integration

- [x] Used existing feature/project-foundation and the confirmed GitHub origin. No commit or push.
- [x] Created React/Vite/Tailwind, Spring Boot Java 17 and private FastAPI scaffolds. Added environment examples and startup instructions in the root README.
- [x] Added guest navigation, English/Telugu/Hindi selection, assisted home, package upload, freshness placeholder and localized health/error states. Telugu/Hindi copy and accessibility still need device and reviewer checks.
- [x] Implemented public and private health routes and the mock upload contract. Spring validates and decodes JPEG/PNG/WebP in memory. The local private route checks multipart and signatures and returns explicit mock markers. Freshness and real OCR remain disabled.
- [x] Enabled runtime machine-readable OpenAPI on Spring and FastAPI. Frontend npm lockfile, Windows Python constraints and Maven BOM/direct pins record resolved versions.

### Phase 1C versions and verification

| Area | Result |
|---|---|
| Frontend | Initial npm audit found advisories. With download approval, updated Vite to 8.4.2, React Router to 7.18.7, PostCSS to 8.5.34 and i18next to 26.7.2 within their existing major lines. npm audit reported zero vulnerabilities. Build and two Node tests passed. Node reported a module.register deprecation warning from the toolchain. |
| Backend | Spring Boot 4.2.0, springdoc 3.2.1 and TwelveMonkeys imageio-webp 3.13.0. The lightweight WebP reader supplies full WebP decoding for the approved contract. Verified official Maven 3.9.16 ZIP against the published SHA-512, pinned its SHA-256, and verified the wrapper with Java 17. Patched PowerShell UTF-8 BOMs in Java sources and switched to explicit RestClient initialization. Wrapper clean install and test had six passing tests. |
| Python | FastAPI 0.135.1, Uvicorn 0.41.0 and Pydantic 2.12.5. OSV flagged the initially planned python-multipart and pytest pins. Updated to python-multipart 0.0.34 and pytest 9.2.0 after approval. pip check passed and four tests passed. Starlette reported a test-client httpx deprecation warning. |
| Backend advisory metadata | OSV returned no advisories for the 36 package coordinates discovered from Maven metadata in the packaged runtime. This check covers those coordinates, with no claim about unrecognized packages. |
| Local integration | Initial smoke runs identified an incorrect wrapper launch path and a reactive class reference in the multipart client. Used the absolute wrapper path and a synchronous multipart map with HTTP/1.1. Final smoke passed in headless Chrome. Verified React rendering and Telugu guest entry, both service liveness endpoints, readiness via Vite, both OpenAPI documents, a PNG upload through all three layers, a WebP upload through the gateway, 415 for invalid media, 413 for oversized uploads, and 503 readiness/upload responses with FastAPI stopped. |

**Pending:** Review Phase 1C before Phase 2. Check actual Telugu and Hindi speech, NFC/QR and mobile accessibility as those features are approved. Confirm event rules and dataset/weight permissions. Dedicated MySQL access, real OCR, real freshness and all later features remain deferred.

### Pre-merge and deployment checks

- [x] Commit `276e613` records `backend/mvnw` with Git mode `100755`.
- [x] Added [Foundation CI](../.github/workflows/foundation-ci.yml) for pull requests targeting `main` and manual runs. The 15-minute job uses GitHub-hosted Ubuntu 24.04, Temurin Java 17 and read-only repository permissions. It checks the executable bit and runs both Maven commands through the wrapper. No project secrets or database are required.
- [x] **Phase 1C Linux runtime verification:** The project owner confirmed the hosted Linux Maven Wrapper job passed on [PR #1](https://github.com/charanaatukuri/FoodWise-AI/pull/1). The PR was merged into `main` as `fb35b5b`.
- [ ] **Required before public deployment:** Bound concurrent upload-body intake and multipart parsing before request bodies are buffered in memory at the Spring gateway. The existing semaphore limits decoding and forwarding after parsing. Verify the limit with concurrent uploads and keep the scaffold loopback-only until the deployment check passes.

## Phase 1D — MySQL foundation (12 December 2026)

- [x] Batch 1 added opt-in Spring JDBC and Flyway configuration, an isolated migration profile, two multilingual language migrations, a small JDBC repository, and default and opt-in tests on `feature/database-integration`.
- [x] Maven Wrapper resolved Boot JDBC and Flyway starters 4.2.0, Spring JDBC 7.1.0, HikariCP 7.1.0, Flyway Core and MySQL 12.11.0, and Connector/J 26.10.0.
- [x] Offline Maven Wrapper `clean verify` passed on Java 17 with eight tests and no database credentials. Selecting the MySQL integration test without the opt-in flag produced two skips. The sandbox could not launch the wrapper against the existing cache, so both checks ran offline outside the sandbox with approval.
- [x] Prepared [provisioning SQL and verification steps](MYSQL_SETUP.md) for review. No schema, account, migration, or database write was executed.
- [x] Flyway V1 and V2 were applied and validated on both dedicated schemas. A repeat run on each schema applied zero migrations.
- [x] Runtime and test-reader/writer table grants were applied and verified by the owner.
- [x] JDBC Unicode and persistence checks passed on `foodwise_test`. The owner verified the final database state against the read-only baseline.
- [x] Owner verified the full guest smoke flow, including default-profile startup, upload rejection, FastAPI outage and recovery, and cleanup.
- [x] Completed the final Phase 1D security and code review and verified the approved fixes locally.
- [x] Credential-free Phase 1D hosted Foundation CI passed on PR #2. See the closure record below.
- [ ] Have a second teammate reproduce setup. Check Telugu and Hindi speech, NFC/QR entry, and mobile accessibility on physical phones. The upload intake concurrency requirement above still applies before public deployment.

### Batch 2 — Provisioning verified

- [x] Owner approved the reviewed provisioning SQL for the two dedicated schemas, five accounts, and two schema-level migrator grants.
- [x] Verified that the MySQL process listening on port 3306 is a child of the running `MySQL80` service. The installed server binary reports 8.0.46.
- [x] Owner confirmed authenticated preflight on the intended local MySQL instance, version 8.0.46 on port 3306. Both existence queries returned zero rows. No CREATE or GRANT statements had been executed at preflight.
- [x] Owner confirmed that both `foodwise_dev` and `foodwise_test` exist with `utf8mb4` and `utf8mb4_0900_ai_ci`. All five dedicated accounts exist at `127.0.0.1`. Generated passwords were stored privately.
- [x] Owner confirmed `foodwise_migrator` has `SELECT`, `INSERT`, `CREATE` and `INDEX` on `foodwise_dev` only. The same four privileges apply to `foodwise_test_migrator` on `foodwise_test` only.

### Flyway migrations — Test recovery verified

- [x] Reviewed V1 language table creation and V2 multilingual seeds. The live test run revealed that the original grants omitted the locking-read privilege.
- [x] Before the first live test migration, an offline Maven Wrapper startup probe activated `mysql-migrate` and stopped at the deliberately invalid URL guard before JDBC. It confirmed the run goal and startup dependencies were cached. Successful process exit was later verified in the live and repeat runs below.
- [x] Owner confirmed MySQL 8.0.46 authentication as `foodwise_test_migrator@127.0.0.1`, two existing tables (`languages` and `flyway_schema_history`), zero history rows, and schema-only `SELECT`, `INSERT`, `CREATE` and `INDEX` grants. Both runs failed with MySQL 1142 on a locking read of the history table.
- [x] Inspected cached Flyway 12.11.0 bytecode. Before recording a migration on a database without transactional DDL, Flyway locks the history table using MySQL's `SELECT * FROM … FOR UPDATE`. MySQL 8.0 requires an additional privilege for that read. The proposed narrow grant is table-level `UPDATE` on `foodwise_test.flyway_schema_history` for the test migrator only.
- [x] Owner verified the empty partial `languages` table matched V1 and had no foreign-key, trigger, or view dependencies. The backup name was unused.
- [x] Owner applied and verified table-level `UPDATE` on `foodwise_test.flyway_schema_history` for the test migrator only, then preserved the partial table as `foodwise_test.languages_v1_partial_backup`. The backup remains empty.
- [x] Owner ran the offline Maven Wrapper migration successfully in 7.413 seconds. Flyway applied and validated V1 and V2 and exited normally. History contains exactly versions 1 and 2 with `success = 1`. All three language rows and sort orders were present. Exact Unicode values were later verified through JDBC in the test schema.
- [x] Owner repeated the offline migration. Flyway validated both versions, reported the schema up to date at V2, applied zero migrations, and exited normally with `BUILD SUCCESS`. History still contains exactly two successful entries.
- [x] Documented a proposed first-run privilege sequence in [MYSQL_SETUP.md](MYSQL_SETUP.md). It requires separate approval before any `foodwise_dev` grant change or migration.

### Flyway migrations — Development verified

- [x] Owner confirmed the intended MySQL 8.0.46 instance on port 3306, an empty `foodwise_dev` schema with `utf8mb4` and `utf8mb4_0900_ai_ci`, no other sessions using it, and the original schema-scoped migrator grants.
- [x] Owner applied temporary `UPDATE` on `foodwise_dev.*` for `foodwise_migrator@127.0.0.1`. The first offline Maven Wrapper run applied and validated V1 and V2 and returned `BUILD SUCCESS` in 5.925 seconds.
- [x] Owner verified two successful Flyway history entries and three ordered language records in `foodwise_dev` through the MySQL client. Exact JDBC Unicode comparison was performed separately against `foodwise_test`.
- [x] Owner granted `UPDATE` on `foodwise_dev.flyway_schema_history` and revoked the temporary schema-wide `UPDATE`. Final grants preserve `SELECT`, `INSERT`, `CREATE`, and `INDEX` on `foodwise_dev.*`, with `UPDATE` limited to the history table. No `GRANT OPTION` or `foodwise_test` access was granted.
- [x] Owner repeated the migration with restricted grants. Flyway validated both versions, applied zero migrations, and exited normally with `BUILD SUCCESS`. The schema remains at V2, with two successful history entries and unchanged language records and ordering.

### Runtime and test table grants — Verified

- [x] Owner verified all three loopback accounts initially had only `USAGE ON *.*`, with no unexpected roles or privileges.
- [x] Owner applied and verified `SELECT` on `foodwise_dev.languages` for `foodwise_app@127.0.0.1` and `SELECT` on `foodwise_test.languages` for `foodwise_test_reader@127.0.0.1`.
- [x] Owner applied and verified `SELECT`, `INSERT`, and `DELETE` on `foodwise_test.languages` for `foodwise_test_writer@127.0.0.1`. Each account has only its approved table grant and `USAGE ON *.*`.

### JDBC verification — Test schema passed

- [x] Owner rotated all three test account passwords after a reported exposure, discarded secondary passwords, and verified fresh local logins and unchanged grants.
- [x] Read-only baseline confirmed the three original language records, exact UTF-8 bytes and sort orders, two successful Flyway entries with recorded checksums, and an empty preserved backup.
- [x] The reader-only integration method passed, verifying exact English, Telugu, and Hindi values, ordering, Telugu lookup, and unknown-code handling.
- [x] The first writer run failed at connection with MySQL authentication error 1045, before fixture insertion. After private writer password regeneration and secondary-password discard, the owner verified fresh CLI authentication and unchanged grants. The isolated writer retry passed, confirming committed visibility across separate connections and exact-key fixture cleanup.
- [x] Each successful Maven invocation ran one test with zero failures, errors or skips and returned `BUILD SUCCESS`. The final read-only comparison confirmed three original rows with unchanged UTF-8 bytes and sort orders, zero unexpected rows, both successful Flyway entries with unchanged checksums, and zero rows in the preserved backup.

### Full guest smoke test — Passed

- [x] Owner verified that React, Spring Boot, and FastAPI listened on loopback ports 5173, 8080, and 8000. All five health checks returned HTTP 200. Spring ran with the default profile, initialized no MySQL connection pool, and executed no Flyway migrations.
- [x] English, Telugu, and Hindi selection, assisted navigation, and the freshness placeholder passed. Synthetic PNG and WebP uploads returned HTTP 200 through React, Spring, and FastAPI. Both responses contained mock: true and MOCK_OCR, and the browser displayed an explicit mock result.
- [x] Unsupported media returned HTTP 415 with UNSUPPORTED_IMAGE_TYPE. An oversized upload returned HTTP 413 with IMAGE_TOO_LARGE. Both errors had structured JSON and request IDs.
- [x] With only FastAPI stopped, React and Spring stayed running. Spring liveness returned HTTP 200, readiness returned HTTP 503 with OCR unavailable, and the browser upload returned HTTP 503. Restarting FastAPI restored HTTP 200 for its liveness check, Vite-proxied readiness, and the browser PNG upload.
- [x] Owner stopped the three application services and verified their ports were no longer listening. MySQL80 stayed running. Temporary rejection files and synthetic fixtures were removed. The owner found no sensitive information in the service logs.

### Final review follow-up

- [x] Both ordinary Spring test contexts now select `test-no-db` explicitly. Their assertions check the effective profile and absence of the migration runner and datasource. Application profile configuration and the opt-in MySQL integration class are unchanged.
- [x] Root ignore rules now cover `.smoke-output/` and local `*.log` files. `git check-ignore` confirmed the output paths are ignored and that sample fixture paths outside that directory and `.env.example` remain eligible for tracking.
- [x] Offline Maven Wrapper `clean verify` passed without credentials (9 tests, 0 failures, 0 errors, 0 skipped). Separate runs inheriting `mysql-migrate` and `mysql` each passed seven tests with no failures, errors, or skips. Both contexts reported only `test-no-db`. The URLs were invalid sentinels, so even accidental profile activation could not reach MySQL. No real credentials were used and temporary variables were confined to the verification process.
- [x] Selecting `MySqlPersistenceIT` without the opt-in flag skipped both tests. No JDBC integration tests executed.

### Phase 1D closure

- [x] [PR #2](https://github.com/charanaatukuri/FoodWise-AI/pull/2) merged successfully into `main`. Feature commit `4a6372832f5008d66f1daef8397c03664c95ae51` and merge commit `fd4624c4e4e98a22f4c1db2487636322b3dac561` are in `main` history.
- [x] Hosted Foundation CI passed in 39 seconds. The Linux Maven Wrapper job passed in 34 seconds.
- [x] Post-merge credential-free offline Maven Wrapper `clean verify` passed with 9 tests, 0 failures, 0 errors and 0 skipped.
- [x] The completed `feature/database-integration` branch was deleted locally and remotely. `feature/project-foundation` was preserved. Before Phase 2A branched, local `main` was clean and synchronized with live remote `main` at the approved merge commit.
- [x] Phase 1D is formally complete. Teammate setup reproduction and physical-phone accessibility checks remain open. Upload concurrency protection before multipart buffering remains mandatory before public deployment.

## Phase 2 — Acceptance review

- [x] Phase 2A acceptance preparation and the Phase 2A–2F plan were approved by the project owner.
- [x] Phase 2B.1 teammate setup guide preparation is complete. The guide uses the approved merged `main` commit and the database-free Windows guest workflow.
- [x] The project owner confirmed GitHub repository access has been granted to all team members.
- [ ] Independent teammate access verification, fresh Windows workstation reproduction, and independent acceptance testing remain pending. The owner approved deferring Phase 2B.2–2B.8 because teammates are unavailable. Development may continue on the owner's existing workstation. Complete the deferred checks when teammates become available.
- [x] Phase 2C desktop batch verified database-free loopback startup, all five health endpoints, guest entry, multilingual navigation, assisted controls, the freshness placeholder, synthetic PNG/WebP mock results, upload rejections and FastAPI outage recovery.
- [x] Chrome found no measured horizontal overflow or text clipping on the Telugu and Hindi routes at 320, 360, 390, 430, 768, 1024 and 1440 px and at 667 × 375 px in landscape. Measured main-content controls met the 48 × 48 CSS px target. The skip link moved focus to main. Focus fell back to the page body after language selection and successful uploads.
- [x] Added focus handoffs to destination and result headings. Language switching returns focus to the control that opened the chooser. Invalid file selection focuses the file field with its error description, and a service failure can restore focus to the retry button. Loading uses a status region, with the focused mock heading outside it. The README documents a fresh temporary Chrome profile for browser smoke testing.
- [x] Post-fix automated verification passed. Frontend: 2 tests, 0 failed, 0 skipped, production build passed. FastAPI: 4 tests passed, 0 failed, 0 skipped. Credential-free offline Maven Wrapper `clean verify`: 9 tests, 0 failures, 0 errors, 0 skipped.
- [x] Fresh-profile Chrome smoke regression passed. It verified the skip link, preserved direct scanner destination, destination and result heading focus, invalid-file focus, retry after a simulated HTTP 503, duplicate-submit prevention, cancellation when leaving an active upload, assisted-mode language switching with focus restored to its opener, and no stale result when returning to the scanner. Live PNG/WebP upload and HTTP 415/413 rejection checks passed. Test services stopped and temporary fixtures and the browser profile were removed.
- [x] The owner accepted the Phase 2C Chrome focus regression and authorized Phase 2D.
- [ ] Full accessibility acceptance remains open. The owner deferred 200% zoom, full keyboard walkthrough, visual Telugu and Hindi glyph checks, Narrator announcements, file selection and recovery, and browser-restart preference persistence so Phase 2D can proceed.
- [ ] Physical-phone verification awaits separate approval. Teammate reproduction remains deferred. Public deployment requires upload concurrency protection before multipart buffering.

### Phase 2D — API and database runtime validation

- [x] Reused Phase 2C evidence for database-free guest startup, five health endpoints, mock PNG/WebP uploads, HTTP 415/413 rejection, and FastAPI outage and recovery. Windows reported the existing `MySQL80` service running. No authenticated database checks were run.
- [x] Reviewed the runtime and migration profiles, target guard, SELECT-only repository, and scoped grants. The intended live check uses `foodwise_app@127.0.0.1` on `foodwise_dev.languages`.
- [x] Added `MySqlRuntimeIT` as a separate, explicitly opted-in test. It checks the exact development URL and runtime username before bootstrapping Spring, rejects inherited Spring and FoodWise overrides, and loads the repository configuration without a web listener. It verifies the authenticated account, catalog, ordered Unicode records, individual lookups, and absence of the migration runner and Flyway. The existing `MySqlPersistenceIT` remains unchanged.
- [x] Offline Maven Wrapper `clean verify` passed with 9 tests, 0 failures, 0 errors and 0 skipped. Explicitly selecting `MySqlRuntimeIT` without its opt-in flag produced 1 skipped test and `BUILD SUCCESS`. Hosted CI still selects the ordinary verification suite.
- [x] Six credential-free negative cases rejected a missing URL, wrong URL, wrong username, missing password, inherited migration profile, and JVM datasource override. Each reported one expected configuration error before Spring startup. No live database connection was made.
- [x] The project owner confirmed live, read-only runtime verification. The initial `foodwise_app` login returned MySQL Error 1045. A subsequent attempt succeeded without password rotation or permission changes. The owner verified service connectivity, the expected schema and authenticated account, approved read-only grants, and all three ordered language records with exact Unicode values.
- [x] The owner confirmed `MySqlRuntimeIT` returned `BUILD SUCCESS` with 1 test, 0 failures, 0 errors and 0 skipped. The final database baseline was unchanged and temporary database environment variables were removed. Phase 2D is complete.

### Phase 2E — Security review and implementation planning

- [x] Reviewed the upload path and located the two-permit limit in the scanner controller after Spring multipart resolution. The proposed fix moves admission ahead of resolution and preserves the existing structured HTTP 429 contract.
- [x] Moved the two upload permits to an ordered servlet filter after request-context initialization and before MVC multipart resolution. Saturation returns a localized, retryable HTTP 429 with the same request ID in the header and body. The controller no longer acquires permits. The frontend shows explicit retry guidance in English, Telugu and Hindi.
- [x] The filter-level test forbids body, part, parameter, and downstream-chain access on rejection. Embedded Tomcat tests held two uploads using latches, verified a third received HTTP 429 without multipart resolver access, confirmed both health endpoints responded, and verified full capacity after completion, exceptions, malformed or invalid uploads, and client disconnect after servlet unwind. Existing HTTP 415, 503, individual and streamed aggregate HTTP 413, and recovery passed.
- [x] Credential-free offline Maven Wrapper `clean verify` passed with 13 tests, 0 failures, 0 errors and 0 skipped. The frontend passed 2 tests and its production build, and FastAPI passed 4 tests with a clean `pip check`. Live MySQL integration tests stayed outside the ordinary build.
- [x] Fresh-profile Chrome smoke passed guest and focus regressions, live PNG/WebP mock results, and English, Telugu and Hindi retry alerts with simulated HTTP 429 responses followed by a real successful manual retry. Live HTTP 415 and individual and streamed aggregate HTTP 413 checks passed. A controlled FastAPI outage returned HTTP 503, and a mock upload succeeded after restart. Test-owned processes and temporary fixtures were removed.
- [ ] Public deployment remains gated on ingress request-size and deadline enforcement, connection and rate limits, service-wide concurrency, connector overhead and draining checks, memory measurement with two maximum accepted uploads, private FastAPI routing, an endpoint exposure policy, and a full dependency advisory review with compatible patched versions. The current Tomcat defaults are 50 parts, 512 bytes of headers per part and a 2 MiB rejected-body drain limit. A fixed-length aggregate overrun produced a connector reset during testing. The streamed case returned structured HTTP 413.
- [ ] Independent teammate reproduction, full manual accessibility acceptance, and physical-phone testing remain outstanding.

### Phase 2F — Final local development candidate

- [x] Reviewed the complete Phase 2 tracked and untracked changes on `feature/phase-2-acceptance`. Local `main`, `origin/main`, and live remote `main` matched the approved merge `fd4624c4e4e98a22f4c1db2487636322b3dac561`. The candidate contains no identified credentials, temporary fixtures, datasets, logs, or generated build artifacts.
- [x] Final ordinary regression passed: frontend 2 tests and successful production build, FastAPI 4 tests and a clean `pip check`, Spring Boot 13 tests and offline Maven Wrapper `BUILD SUCCESS`. Total: 19 tests, 0 failures, 0 errors, 0 skipped. Database-free Spring contexts remained isolated from MySQL and Flyway. Explicit selection without opt-in skipped both `MySqlPersistenceIT` tests and the single `MySqlRuntimeIT` test. The owner-confirmed live MySQL verification from Phase 2D was reused.
- [x] The application-layer admission gate was verified by the filter and embedded Tomcat tests. It retains two permits per Spring process and rejects excess requests with a structured HTTP 429 before multipart resolution.
- [x] Final fresh-profile Chrome smoke passed guest entry, keyboard focus, live mock PNG/WebP upload, localized HTTP 429 alerts with explicit retry, HTTP 415, and individual and streamed aggregate HTTP 413. Controlled FastAPI outage returned HTTP 503 and a live upload passed after restart. Test services and Chrome stopped, test ports were released, and temporary fixtures and browser data were removed.
- [x] The approved feature commit `f2c3dfb43453ea1339e9db04d63f0a4c552a6f91` was merged into `main` as `f1b92ad2ffe4dc9a944db584dff80e41afe1056e`. The owner confirmed hosted Foundation CI / Linux Maven Wrapper passed in 50 seconds. Local `main` was fast-forwarded and the post-merge ordinary regression passed all 19 tests (2 frontend, 4 FastAPI, 13 Spring Boot). The frontend production build and `pip check` also passed.
- [x] Both fully merged `feature/phase-2-acceptance` branches were deleted. Local and remote `main` remained synchronized at the approved merge, and `feature/project-foundation` was preserved. Phase 2 is formally complete for continued loopback development.
- [ ] Manual accessibility acceptance, independent teammate reproduction, and physical-phone checks remain outstanding. Public deployment remains blocked by the Phase 2E ingress, fixed-length rejection, memory, endpoint exposure, and dependency requirements above. Phase 3A.1 is preparatory and production preprocessing has not started.

### Phase 3A.2 — Imaging dependency security gate

- [x] Confirmed `feature/ingredient-intelligence` is based on `f1b92ad2ffe4dc9a944db584dff80e41afe1056e`. The project virtual environment is CPython 3.12.10 Windows x64 with pip 25.0.1. The baseline `pip check` passed. The workspace had 296.4 GiB free and Windows reported 4.57 GiB free of 15.69 GiB RAM.
- [x] Official release metadata confirms compatible Windows wheel tags for the proposed NumPy, OpenCV headless, and Pillow pins. The advisory review found that Pillow 12.2.0 is affected by CVE-2026-128066, which applies to JPEG, PNG, and WebP EXIF handling. The advisory identifies 13.0.0 as a patched version. [Advisory](https://github.com/advisories/GHSA-wqgw-9xfh-qf2g)
- [ ] Stopped before resolver or installation under the approved security gate. The Python environment and mock OCR implementation are unchanged. Approve a reviewed replacement dependency set before resolution, native import checks, synthetic image smoke tests, FastAPI regression, and recording the installed pins. Measure peak memory and latency before enabling preprocessing in the request path.

### Phase 3A.2.2 — Independent NumPy validation

- [x] Verified the official CPython 3.12 Windows AMD64 NumPy 2.2.6 wheel SHA-256 against PyPI. Static inspection confirmed the bundled OpenBLAS DLL and matching NumPy release notes identify OpenBLAS 0.3.29. No applicable advisory was identified for the planned numeric operations in the targeted review.
- [x] Resolver selected only the approved NumPy 2.2.6 wheel under the existing constraints. The inventory comparison confirmed that only NumPy was added (24 to 25 distributions), with foundation versions and pip unchanged. Wheel size was 12,614,190 bytes and installed NumPy distribution files totalled 54,236,176 bytes.
- [x] NumPy native import and in-memory array, grayscale, statistics, histogram, Laplacian and linear-algebra checks passed. `pip check` passed. The existing FastAPI suite passed 4 tests with the existing Starlette test-client deprecation warning. No API schema, fixture behavior or capability flag changed.
- [ ] Pillow 13.0.0 remains deferred. Static inspection of the exact hash-verified Windows wheel identified libpng 1.6.58 evidence in the FreeType extension. Pillow's regular PNG image path uses zlib, and the reviewed FreeType glyph path reads rows before `png_read_end`, so neither establishes reachability of CVE-2026-46675. A backport could not be verified, so the full native gate remains open. OpenCV remains deferred under its separate native dependency review.
- [ ] Proposed next batch for approval uses only already-decoded synthetic arrays for bounded quality measurement. Integration with an approved decoder, advanced transformations, and OCR remain separate. The complete preprocessing set is not validated.

### Phase 3A.3 — Isolated NumPy preprocessing

- [x] Added a partial NumPy-only requirements file and an array preprocessing package independent of the scanner. It validates plain `uint8` grayscale `(H, W)` or explicitly ordered RGB `(H, W, 3)` arrays up to 20 million pixels. Channel order cannot be inferred from array values. RGBA, unsupported dtype, masked and empty inputs are rejected. Inputs remain unchanged.
- [x] Preview generation uses deterministic nearest-center sampling and preserves aspect ratio within pixel rounding. It never upscales, keeps each dimension at least one pixel, and accepts a longest-side limit from 1 to 1024. It samples before converting image values, keeping derived buffers preview-sized. Nearest-neighbor sampling can alias fine detail, so compare blur metrics under the same preview policy and calibrate on real food labels.
- [x] Grayscale uses rounded 0.299 R + 0.587 G + 0.114 B. Quality output includes preview dimensions, mean and population standard deviation, P95–P5 contrast, a 256-bin histogram, and fractions at intensities ≤15 and ≥240. Blur is the population variance of the four-neighbor Laplacian (neighbors minus four times center), ignoring the outer border and reporting zero for a preview without a 3×3 interior. The metrics provide no readability classification.
- [x] Optional transforms include a 3×3 edge-replicated box blur, min–max contrast stretching that preserves constant images, and binary thresholding against a clipped local mean using a signed integral image. The local window is odd and 3–63 pixels wide. These operations use preview-sized buffers and avoid sliding-window tensors.
- [x] `pip check` passed. Pytest passed 45 tests (18 validation, 8 quality, 15 transforms, 4 existing FastAPI) with the existing Starlette test-client deprecation warning. Tests used synthetic arrays only and verified bounded preview allocations, numerical behavior, and source preservation. The mock implementation, API schemas and capability flags were unchanged.

Synthetic Windows benchmark. Each size ran sequentially in a fresh process with at least 3.95 GiB of available RAM. Latencies are medians of seven warm runs. The optional pipeline is preview → smoothing → stretching → adaptive threshold. Tracked peaks exclude the preallocated RGB source. Windows peak working set includes the interpreter and source.

| Input → preview (width × height) | Quality / optional pipeline | Tracked peak quality / pipeline | Peak working set |
| --- | --- | --- | --- |
| 640×480 → 640×480 | 8.33 / 13.15 ms | 3.27 / 9.11 MiB | 39.32 MiB |
| 1920×1080 → 1024×576 | 32.08 / 51.13 ms | 6.23 / 17.48 MiB | 53.67 MiB |
| 4032×3024 → 1024×768 | 44.58 / 51.87 ms | 8.28 / 23.30 MiB | 91.96 MiB |
| 5000×4000 → 1024×819 | 40.72 / 59.08 ms | 8.83 / 24.85 MiB | 114.52 MiB |

- [ ] Decoding and EXIF support, CLAHE, deskew, perspective detection, advanced denoising, and request-path integration remain deferred. Pillow and OpenCV remain uninstalled. Before integration, verify the approved decoder, calibrate against permission-cleared food labels and OCR ground truth, and measure memory and latency with both upload slots active. These synthetic sequential runs do not establish production concurrency readiness.

### Phase 3A.4 — Dataset and evaluation infrastructure

- [x] Confirmed the Phase 3 baseline at `f1b92ad2ffe4dc9a944db584dff80e41afe1056e`. The 45 baseline tests passed. Reviewed preview memory bounds, signed and widened numerical intermediates, validation, and source preservation. No preprocessing algorithm was changed.
- [x] Added version 1 UTF-8 JSONL contracts and validation for products, annotations, and rights. The offline CLI checks path containment, optional byte-stream hashes, duplicate files, original-to-derivative grouping, and rights references. Exact printed text stays separate from normalized values, with distinct missing, unreadable, unknown and inapplicable states.
- [x] Added deterministic product-grouped 70/15/15 splits with exclusive file creation and a frozen metadata fingerprint. A synthetic test with 40 products and two views each produced 28/6/6 products and 56/12/12 images. The test verifies split behavior and does not measure OCR accuracy.
- [x] Compared eight generated NumPy arrays across five variants (40 synthetic cases). At a 32-pixel cap, smoothing reduced sharp-edge Laplacian variance from 3345.07 to 375.07. Stretching the low-contrast fixture increased P95–P5 from 14 to 255. The maximum estimated intermediate memory was 96,256 bytes. These are numeric fixture results, without an OCR quality claim.
- [x] `pip check` passed. Pytest passed 83 tests (38 evaluation, 41 preprocessing, and 4 existing FastAPI tests), with the existing Starlette test-client deprecation warning. The mock OCR implementation and contracts were preserved.
- [ ] The proposed private workspace is `C:\Users\jaswa\Documents\Jashu\FoodWise-AI-Evaluation`. Its creation, collection of approximately 40 permission-cleared products, annotation review, and a real held-out split remain pending. Decoder, EXIF, and OCR dependencies still require clearance. Do not integrate with the scanner until calibration and the two-upload memory assessment are complete.

### Phase 3A.5.1–3A.5.2 — Workspace and technology assessment

- [x] Verified branch and base `f1b92ad2ffe4dc9a944db584dff80e41afe1056e`. NumPy 2.2.6 is installed. Pillow and OpenCV are absent. `pip check` passed, and all 83 Python tests passed with the existing Starlette test-client deprecation warning.
- [x] Prepared empty product, annotation and rights JSONL templates and a header-only collection CSV. The collection guide describes about 40 distinct products, roughly three photos per product, original-byte retention, permission tracking and reviewer checks. No product records or real data were created.
- [ ] Workspace creation at `C:\Users\jaswa\Documents\Jashu\FoodWise-AI-Evaluation` is blocked. The path is outside the immediate FoodWise AI checkout, but Git discovers an enclosing `C:\.git` and refuses to inspect it because of ownership. No workspace directory or photograph was created there. Confirm a location outside Git before collection. The planned `raw/{english,telugu,hindi,mixed}`, `annotations`, `manifests`, `splits`, `derived` and `results` layout remains documented.
- [x] Exact Windows wheel inspection confirmed libpng 1.6.43 in OpenCV Headless 4.12.0.88 and 1.6.57 in 5.1.0.95. Neither establishes the libpng 1.6.59 fix. The Pillow 13.0.0 native gate remains open. The decoder assessment distinguishes affected native versions from unconfirmed reachability of the advisory's read sequence.
- [x] Compared EasyOCR, PaddleOCR, Tesseract and ONNX candidates. Recommend reviewing a bounded Java decode-once route and a separate Tesseract 5.5.5 CPU reference worker using pinned English, Telugu and Hindi data. The current Temurin and WebP plugin need review before broadening the decoder path. EasyOCR remains the preferred longer-term comparison once its native and Torch dependencies clear review.
- [ ] Await workspace, decoder review, native OCR dependency and language-model approvals. No dependency was installed, no model or dataset was downloaded, and the live scanner remains mock-only.

### Phase 3A.5.3–3A.5.4 — Workspace, Java and OCR dependency review

- [x] Verified `feature/ingredient-intelligence` at `f1b92ad2ffe4dc9a944db584dff80e41afe1056e`. Preserved the existing Phase 3 changes. Python 3.12.10 AMD64 has NumPy 2.2.6 and no Pillow or OpenCV distributions. `pip check` passed. Pytest passed 83 tests with one existing Starlette test-client deprecation warning.
- [x] `C:\.git` is a hidden directory without a reparse attribute. Its owner is `CHARAN\jaswa` and its ACL was readable, with inherited entries. Git reports that the enclosing worktree `C:/` is owned by TrustedInstaller and rejects it under the verification account. The proposed sibling does not exist. Git discovery from its parent fails the ownership check. A temporary process-scoped `GIT_CEILING_DIRECTORIES=C:\Users\jaswa\Documents` changed the parent result to “not a git repository” while the real FoodWise checkout still resolved. The override was restored immediately. Git contents and trust configuration were left untouched.
- [ ] Only C: was visible. Prefer an approved private, access-controlled, non-synced volume with no ancestor repository, verified with ordinary Git discovery from the intended parent. A ceiling can protect Git commands launched with that environment on C: but does not protect independent processes or IDEs. Before choosing a same-drive location, confirm that all tools used for collection avoid the enclosing repository, or use a separately approved isolated volume. Workspace creation and collection remain pending.
- [x] Verified the current JDK patch level and cached TwelveMonkeys 3.13.0 classpath. Reviewed the official Windows x64 Temurin 17.0.21.1+2 candidate, confirmed Maven Central has WebP 3.14.0 and checked the allocation advisory scope. See the [dependency review](DEPENDENCY_MATRIX.md#phase-3a53phase-3a54--security-and-dependency-resolution) for version evidence, provenance and upgrade checks. The Java runtime and WebP update require separate approval and regression.
- [x] Chose Tesseract as the initial offline CPU OCR reference. EasyOCR remains a future comparison. Verified official Windows build availability and the English, Telugu and Hindi model metadata. No trusted Conda was found in the checked locations. The authorized dry run was conditional on already having Conda, so no solver transaction exists. Request Miniforge approval separately, then review the entire resolved closure before approving an OCR environment or model download.

#### Proposed bounded raster handoff

1. Keep the current pre-multipart gate at two admitted requests, with three images per request, 5 MiB per file, a 16 MiB request cap and the external 20-million-pixel limit. Process one image at a time per request. Validate signature, MIME and provider, check positive dimensions before full decode, and release compressed data and decoded raster as soon as possible. Container buffers and header parsing still count against resource limits.
2. Send one packed raster at a time to the loopback Python service. Use a 24-byte big-endian header containing four magic bytes `FWR1`, version byte `1`, channel count byte `3`, two reserved zero bytes, and four unsigned 32-bit fields for width, height, stride and payload length. Store RGB8 left-to-right and top-to-bottom without padding. Composite alpha to a fixed white background. Carry the validated request identifier and zero-based image index 0–2 separately from the raster. Exclude user-supplied filenames and encoded source bytes.
3. Initially accept dimensions 1–2048 with a 1,048,576-pixel cap. Require stride = width × 3 and bytes = stride × height, capped at 3,145,728. Use checked widened multiplication and checked narrowing in Java. In Python, bound fields before arithmetic or allocation and enforce exact content length (24 + bytes), timeout, complete payload and end of message. Reject trailing bytes, unexpected flags or encodings. Do not hold all three output rasters in memory.
4. Parse orientation once with bounded metadata inspection, accepting only EXIF orientation values 1–8. Apply the approved behavior for missing or malformed orientation and cover all eight transforms. Keep original dimensions and the inverse of orientation, crop offset and resize in trusted Java request state. Map all four corners of returned word boxes through the inverse transform and clamp to the original image bounds. Bound OCR text, TSV bytes and row count before parsing. Use the 1024-pixel preview for screening. Evaluate paired full-label and bounded native-resolution nutrition-table crops on permission-cleared labels before choosing recognition resolution.
5. Begin with one global OCR worker and a bounded wait for the second admitted upload. Pass generated binary PGM (P5) for grayscale or PPM (P6) for color, with fixed syntax and the same dimension and byte caps. Approve the exact native PNM read path first. Use a fixed executable, allowlisted language and mode arguments, a pinned local model directory and a private temporary directory if piping is unsuitable. No caller-supplied path or shell expansion. Keep service traffic on loopback, restrict the worker environment and use an OS-enforced process memory limit, such as a Windows Job Object or an equivalent supervised worker.
6. Start with prototype budgets of 15 seconds per image and 25 seconds total, including queue time, and test them against the gateway timeout. On timeout or detected cancellation, stop remaining images, close streams, terminate and reap the worker process tree if needed, delete request-owned temporary files and release slots exactly once. Keep cleanup in unconditional paths. A disconnected client may only be observed at I/O boundaries, so enforce a monotonic hard deadline independently.

#### Resource and release gates

- Measured workstation snapshot is 15.69 GiB RAM, 3.97 GiB available RAM and 296.1 GiB free disk. Prior isolated NumPy testing reached 114.52 MiB working set including the RGB source. The largest tracked optional-pipeline intermediate peak was 24.85 MiB, excluding the source. These measurements do not cover Java decoding or Tesseract.
- A 20-million-pixel Java raster at four bytes per pixel is roughly 76.3 MiB for one image, or 152.6 MiB for two simultaneously decoding images, before decoder scratch and copies. Two admitted bodies can account for up to 32 MiB before copies. Two packed outputs at the proposed cap are 6 MiB total. Holding all three per request would grow that to 18 MiB across both slots. For an initial combined benchmark, budget 512–768 MiB for the JVM, 100–250 MiB for FastAPI, about 25–50 MiB of additional NumPy intermediates, and 512–1024 MiB for one OCR worker. This gives roughly 1.2–2.1 GiB before incidental overhead and other apps. Measure cold and warm process peaks and cleanup under two admitted uploads before raising concurrency.
- The three model files total 8,005,493 bytes. Budget roughly 0.5 GiB for the side-by-side JDK including ZIP and extracted tools, 2–4 GiB for package-manager bootstrap/cache and the OCR environment, and 0.1 GiB for a cleared model/fixture sandbox. Existing Maven cache, repo and Python environment disk usage were not measured. Reserve at least 5 GiB of additional disk before the approved install and replace the estimates with measured usage after resolution.
- Keep production OCR mock-only. Native closure and parser review, patched Java validation, private evaluation workspace, model integrity and real-label quality, and measured two-upload memory and deadline behavior remain gates. Preserve pre-buffer upload concurrency protection as a mandatory public deployment prerequisite. Teammate reproduction, manual accessibility and physical-phone acceptance remain outstanding.

### Phase 3A.5.5 — Secure environment preparation and Tesseract resolution

- [x] Verified branch `feature/ingredient-intelligence` at `f1b92ad2ffe4dc9a944db584dff80e41afe1056e`, preserving existing Phase 3 files. Initial system snapshot reported 15.69 GiB total RAM, 3.90 GiB available RAM and approximately 297.7 GiB free disk. Only C: was visible; no suitable separate private, non-synced location was found. The rejected evaluation path and `C:\.git` were left untouched, and the empty templates remain in the checkout.
- [x] Verified the official Temurin 17.0.21.1+2 Windows x64 ZIP against its publisher SHA-256 and installed side by side under `%LOCALAPPDATA%\FoodWiseTools\temurin-17.0.21.1+2`. The previous JDK remains installed. Java, javac and Maven Wrapper 3.9.16 confirmed the patched runtime using process-only environment selection. The credential-free offline baseline passed 13 tests, with zero failures, errors and skips.
- [x] Upgraded only the WebP pin from TwelveMonkeys 3.13.0 to 3.14.0. Compared Maven Central POMs and resolved the candidate before updating the tracked POM. The full effective test classpath comparison changed six TwelveMonkeys JARs, leaving 117 other JAR entries unchanged. The final offline build passed 13 tests, with zero failures, errors and skips. One additional offline control test passed for the baseline classpath comparison. A temporary synthetic probe verified valid JPEG, PNG and WebP and rejection of three MIME mismatches. The ordinary Spring contexts used `test-no-db`. No MySQL integration test ran, and existing tests verified datasource and migration-runner isolation. Backend output included the existing deprecated test API notice, JVM class-sharing warning and SpringDoc default endpoint warnings.
- [x] Verified and installed Miniforge 26.9.4-2 from the official Windows x64 release in `%LOCALAPPDATA%\FoodWiseTools\miniforge-26.9.4-2`. Checked the actual installer hash, Conda 26.9.4, conda-forge channel and TLS verification. Used a current-user install without PATH/Python registration, shell initialization or base activation. The manager ran by its explicit path. The later native inventory found OpenSSL 3.6.5, libcurl 8.23.0 and zlib build 3 in the bootstrap. These findings require separate remediation before further networked use.
- [x] Successfully dry-ran the exact `tesseract=5.5.5=h02c1b1d_0` Windows solve. Recorded all 31 conda-forge packages, exact URLs, hashes, licenses and 216,901,343 bytes of compressed downloads in the [dependency matrix](DEPENDENCY_MATRIX.md#exact-windows-x64-resolution-evidence). Registry evidence confirms the libpng 1.6.59 fix. zlib build 4 includes the CVE-2026-85091 recipe backport, while other zlib fixes still need verification. The resolver selected end-of-life OpenSSL 3.6.5, so this transaction remains unapproved for installation. No OCR environment, OCR packages, trained data or final lock were created.
- [x] Python `pip check` passed and 83 tests passed both before and after tool preparation. The project virtual environment remained at Python 3.12.10 x64 and NumPy 2.2.6, with the same 25 distributions and no Pillow or OpenCV. Pytest reported one existing Starlette test-client deprecation. Frontend tests passed 2 of 2 and the production build succeeded with Node's `DEP0205` warning. The FastAPI foundation suite verified the mock response and disabled real OCR capability. API contracts and production decoder code were untouched.
- [ ] Obtain separate approvals for bootstrap remediation, a second resolution with supported OpenSSL and verified zlib fixes, the private evaluation location, OCR environment installation, and model downloads. Partner reproduction, manual accessibility, physical-phone testing and the mandatory pre-buffer upload protection gate remain tracked. Real OCR remains disabled.

### Phase 3A.5.6 — Bootstrap security assessment and independent development plan

- [x] Verified `feature/ingredient-intelligence` at `f1b92ad2ffe4dc9a944db584dff80e41afe1056e`. Preserved prior work, including the TwelveMonkeys 3.14.0 pin and evaluation templates. The Python 3.12.10 x64 `.venv` retains the same 25 distributions with NumPy 2.2.6 and no Pillow or OpenCV. Verified that `foodwise-ocr` is absent.
- [x] Inspected Miniforge package records, Conda's local request path and the runtime DLLs loaded by Python and libmamba without network access. Independently fetched public metadata through Windows PowerShell. OpenSSL 3.5.10 and libcurl 8.24.0 have identified Windows candidates. The zlib build-4 recipe backports one identified CVE, with broader fix coverage unresolved. The bootstrap Python update also requires rebuilding or replacing components that still pin zstd below 1.6. See the [dependency matrix](DEPENDENCY_MATRIX.md#phase-3a56--bootstrap-security-and-constrained-resolution-gate) for exact versions, hashes and proposed remediation commands.
- [ ] A verified bootstrap and full patched zlib pair are prerequisites for the revised dry run. No revised transaction exists. No bootstrap packages, OCR environment, weights or data were installed. The private evaluation workspace remains deferred and the live scanner remains mock-only.
- [x] On Temurin 17.0.21.1+2, Maven Wrapper 3.9.16 offline clean verify passed 13 tests with zero failures, errors or skips. The Spring contexts used `test-no-db`. No live MySQL test or migration ran. Python passed 83 tests and `pip check`. Frontend passed 2 tests and built successfully. Existing warnings included Java deprecated test APIs, JVM class-sharing and SpringDoc notices, one Starlette TestClient deprecation, and Node DEP0205. Hosted CI patch-level verification remains separate and pending.
- [ ] Preserve teammate reproduction, manual accessibility, physical-phone testing and the mandatory pre-multipart upload concurrency protection gate before public deployment.

#### Select the patched JDK in a dedicated PowerShell terminal

Run from the project root. These changes are scoped to this terminal and its child processes. Close the terminal when finished.

```powershell
$jdk = Join-Path $env:LOCALAPPDATA 'FoodWiseTools\temurin-17.0.21.1+2\jdk-17.0.21.1+2'
if (!(Test-Path -LiteralPath (Join-Path $jdk 'bin\javac.exe'))) { throw 'Patched JDK missing' }
$env:JAVA_HOME = $jdk
$env:Path = "$(Join-Path $jdk 'bin');$env:Path"
java.exe -version
javac.exe -version
Set-Location backend
& .\mvnw.cmd --version
if ($LASTEXITCODE) { throw 'Maven Wrapper version check failed' }
```

Confirm Temurin 17.0.21.1+2 and the exact runtime directory in Wrapper output. For the credential-free regression, use a fresh terminal with no inherited runtime or migration settings, set `SPRING_PROFILES_ACTIVE=default` for the session and run `& .\mvnw.cmd -o -B -ntp clean verify`. Hosted Foundation CI currently requests Temurin major version 17. Inspect `setup-java` and Wrapper version output in a separately approved hosted run to verify the resolved patched build. The local run does not establish the hosted patch level.

#### Text-first ingredient and nutrition implementation proposal

1. Define an internal, versioned input record with original Unicode text, input source (`manual`, `synthetic_ocr` or future `tesseract`), language hint and optional ordered lines and word spans. Future Tesseract rows can include bounding boxes and confidence. Keep missing confidence distinct from zero, preserve source offsets, and retain raw text beside normalized fields. Cap input, line and token sizes. Synthetic fixtures remain explicitly labeled. No public API change is needed to test the parser.
2. Extract ingredient and nutrition sections with reviewed English, Telugu and Hindi heading fixtures. Parse ingredient sequences by delimiter depth and produce a nested tree with original spans. Flag malformed parentheses and ambiguous splits. Recognize INS and E-number candidates with bounded token rules and preserve suffixes and original wording. Treat code recognition as identification evidence only and reserve explanations for a separately sourced catalog.
3. Separate explicit allergen declarations from precautionary wording such as “may contain” or shared equipment. Preserve supporting text and source spans. Keep ingredient-derived matches distinct from printed declarations. Missing, unreadable and ambiguous text stays unknown. Avoid allergen-free assertions based on omission.
4. Extract nutrition fields with original value, unit, comparator, basis, source span and ambiguity state. Use `Decimal` and explicit unit mappings. Keep per 100 g, per 100 mL, per serving and per packet separate. Calculate whole-packet values only from compatible net amount or servings per packet. For example, multiply per-100-g values by net grams divided by 100. Do not infer density for g/mL conversions or fabricate missing serving sizes. Preserve qualifiers and round for display only.
5. Test pure functions first using standard-library parsing and existing pytest. Cover multilingual Unicode, nested and malformed lists, duplicate declarations, contradictory labels, missing net amounts, decimal/units and equivalent manual versus synthetic text. Later add a trusted adapter for bounded TSV and evidence mapping. No NLP dependencies or scientific claims are needed for this phase.

### Phase 3C.1 — Isolated ingredient parser

- [x] Added a typed, standard-library parser in `ai-service/ingredients/` for manually entered or synthetic label text. It retains the original string, normalized text and original character offsets. It identifies English, Telugu and Hindi ingredient headings, stops at recognized nutrition and allergen boundaries, and warns when treating unheaded text as a manual list.
- [x] Preserves ingredient order and nested parentheses. Records explicitly printed percentages as decimals and recognizes INS/E-number tokens and suffixes. Returns warnings for empty elements, ambiguous parentheticals, repeated ingredient sections and invalid percentages. Unbalanced parentheses or nesting beyond eight levels prevent extraction. Inputs over 16,384 code points are rejected without retaining the oversized text.
- [x] Added 22 focused tests. The complete Python regression suite passed all 105 tests with one existing Starlette TestClient deprecation warning. The module is isolated from the frontend and live API.
- [ ] Review additional label layouts and heading variants when permission-cleared examples become available. The parser recognizes a finite set of section markers and uses punctuation heuristics. Code recognition does not confirm catalog membership. No health interpretations are produced.
- [x] The standalone allergen declaration parser was implemented in Phase 3C.2. Nutrition parsing and compatible whole-packet calculations remain subsequent work. Teammate reproduction is postponed until the complete application is ready. The native OCR and public deployment gates remain outstanding.

### Phase 3C.2 — Isolated allergen declaration parser

- [x] Added a typed standard-library parser for bounded English, Telugu and Hindi label text. It preserves source-order statements, original evidence and character spans. It classifies explicit, precautionary, shared-facility, absence and unknown statements.
- [x] Matches complete declared terms against a limited alias list. Unknown terms remain visible, and duplicate and conflicting declarations produce warnings. Absence claims are recorded as printed evidence. Missing declarations remain unknown. The result does not verify allergen-free status or infer allergens from ingredient text.
- [x] All 136 Python tests passed, including 31 new allergen parser cases and the existing 22 ingredient parser cases. One existing Starlette TestClient deprecation warning remains. The parser is isolated from the API and frontend.
- [x] Phase 3F.1 added standalone nutrition extraction and basis-aware normalization. Whole-packet calculation remains a separate batch. Evaluate additional multilingual phrasing and label layouts on permission-cleared examples. Keep ingredient-derived allergen inference separate.

### Phase 3F.1 — Standalone nutrition extraction and normalization

- [x] Added a typed standard-library parser in `ai-service/nutrition/` for English, Telugu and Hindi labels. It extracts the requested nutrients and package measures, preserving printed text, values, units, comparators, original character spans and normalized Decimal values.
- [x] Explicitly delimited columns retain per-100-g, per-100-mL, per-serving and per-packet basis evidence. Daily-value percentages have their own column type. Empty cells retain their position. Unsupported headers, duplicate bases and mismatched cell counts are flagged and ambiguous rows are skipped. Single-column rows without a recognized basis retain an unknown basis.
- [x] Compatible mass, volume and energy units normalize to g, mL and kJ. Missing and trace values remain nonnumeric. Conflicting values are retained and flagged. No density conversion, nutritional inference, or whole-packet calculation is performed.
- [x] All 165 Python tests passed, including 29 new nutrition cases. The existing Starlette TestClient deprecation warning remains. The live API and frontend do not use the parser.
- [x] Phase 3G.1 added whole-packet calculation from compatible, explicit quantities and bases. Validation of additional aliases and layouts, OCR calibration and the public deployment gate remain outstanding.

### Phase 3G.1 — Standalone whole-packet nutrition calculator

- [x] Added a typed calculator over the existing nutrition parser results. It uses declared per-packet values directly. It scales per-100-g and per-100-mL values using net grams or millilitres divided by 100. For per-serving values it uses the declared count or derives a count from explicit net quantity divided by serving size in the same dimension. Mass and volume stay separate.
- [x] Retains original nutrient and package evidence, formulas, Decimal multipliers, candidate results and warnings. Incompatible, qualified, nonfinite, zero and negative package measures are rejected as scaling inputs. Missing, trace, approximate and otherwise unusable nutrient evidence does not produce a numeric total. Inequalities retain their strictness. Daily-value percentages are excluded from calculation.
- [x] Comparison tolerance is an engineering rule for rounded labels. An unqualified numeric amount is compared within half its last printed digit in normalized units, with a zero floor. Net and serving quantity ranges propagate when comparing packet totals. A declared serving count is compared as printed against the range implied by net quantity and serving size. Same-basis comparisons also check the original normalized nutrient ranges to avoid masking a conflict through shared package uncertainty. This tolerance does not state regulatory compliance or a physical measurement interval. Compatible totals prefer a direct packet declaration when it satisfies all printed bounds. The scale uses printed central values, with a 60-digit Decimal context and outward rounding when a calculated bound repeats. Contradictions retain evidence and make the nutrient total unknown.
- [x] All 203 Python tests passed, including 38 new whole-packet cases. The existing Starlette TestClient deprecation warning remains. No live API or frontend integration was added.
- [x] Phase 3G.2 added fractional packets, multiple packets, servings and compatible custom quantities while retaining conflicting, unknown and bounded values. Teammate reproduction remains postponed. OCR and public deployment gates remain outstanding.

### Phase 3G.2 — Standalone consumption nutrition calculator

- [x] Added a typed Decimal request for packet counts, serving counts, mass or volume. The result keeps requested and normalized consumption quantities separate from whole-packet results and printed package measures. Direct calculations use the corresponding label basis when no whole-packet total is available. Cross-basis routes require compatible, explicit label evidence. Custom mass never scales a volume basis, and custom volume never scales a mass basis.
- [x] Shared the packet calculator's source comparison and inequality handling. Checks conflicts on comparable source values even when a packet multiplier is unavailable. An unresolved conflict cannot be bypassed by choosing a different calculation route. Source rows, formulas, qualifiers and package evidence remain available. Missing, trace and ambiguous values remain unknown, and daily-value percentages are excluded. Zero consumption gives zero for usable, nonconflicting evidence only.
- [x] The input caps are 10,000 packets or servings and 1,000,000 normalized grams or millilitres. Inputs must be finite, nonnegative decimals with an explicit supported unit and limited precision. These are engineering limits. The calculator provides no dietary recommendations.
- [x] All 248 Python tests passed, including 45 new consumption cases. The existing Starlette TestClient deprecation warning remains. No live API or frontend integration was added.
- [ ] Next prototype batch is a reviewed text-first guest flow that combines evidence from the standalone parsers and presents requested consumption, package totals, bounds and uncertainty separately. Teammate reproduction, OCR and public deployment gates remain outstanding.

### Phase 3D.1 — Local ingredient knowledge catalog

- [x] Added the typed standard-library catalog loader and UTF-8 JSON snapshot `1.0.0` (schema 1), reviewed on 15 December 2026. The loader rejects unsupported schemas, duplicate IDs, normalized canonical names and codes, invalid fields and broken source references. Lookups are exact after Unicode, whitespace and case normalization. Colliding aliases return all matching identities without picking one. Unrecognized codes remain unknown and missing suffixes are not inferred.
- [x] The initial four identities are L-ascorbic acid, citric acid, sodium carbonate and sodium hydrogen carbonate. The snapshot records the source publisher, jurisdiction, version or date, locator and evidence limitations for each reference. English synonyms come from the listed sources. Telugu and Hindi transliterations are application search aliases, not official translations. The functional categories are a documented subset. [Codex committee report](https://www.fao.org/fao-who-codexalimentarius/sh-proxy/de/?lnk=1&url=https%253A%252F%252Fworkspace.fao.org%252Fsites%252Fcodex%252FMeetings%252FCX-711-55%252F%25E2%2598%2585Final%252520report%252FREP25_FAe.pdf#page=60) · [FSSAI compendium](https://www.fssai.gov.in/upload/uploadfiles/files/Appendix%20C%282%29.pdf#page=46) · [JECFA sodium carbonate](https://www.fao.org/food/food-safety-quality/scientific-advice/jecfa/jecfa-additives/detail/en/c/197/) · [JECFA sodium hydrogen carbonate](https://www.fao.org/fileadmin/user_upload/jecfa_additives/docs/Monograph1/Additive-407.pdf#page=1) · [EFSA carbonate identifier table](https://www.efsa.europa.eu/en/consultations/call/call-scientific-data-miscellaneous-food-additives-permitted-eu-and) · [EU additive specifications](https://eur-lex.europa.eu/legal-content/EN/TXT/PDF/?uri=CELEX%3A02012R0231-20261108)
- [x] All 297 Python tests passed, including 49 catalog cases. The existing Starlette TestClient deprecation warning remains. The live API and frontend are untouched. Regulatory approvals, safety classifications, health claims and allergen inference are outside the identity schema.
- [x] Phase 3D.2 added isolated enrichment with exact, cited catalog evidence. Catalog expansion remains a separate task after source and multilingual alias review.

### Phase 3D.2 — Isolated ingredient enrichment

- [x] Enriches existing ingredient trees with exact normalized canonical-name, multilingual alias and suffix-specific code lookups. Retains the original parse, individual nodes, nested order, percentages, source spans and parser warnings. Results identify the catalog version and review date. Confirmed and candidate records retain their functional categories, source references and evidence limits.
- [x] Identifies confirmed, ambiguous, unknown and conflicting evidence. An exact code can identify a node with a generic or unmatched name, with the unmatched name evidence retained. A colliding alias remains ambiguous even if one of its candidates matches a code. Unresolved additional codes prevent confirmation. Contradictory known names and codes, or incompatible known codes, remain unresolved and produce warnings. No fuzzy matching, allergen inference or safety or regulatory judgment is performed.
- [x] All 324 Python tests passed, including 27 new enrichment cases. The existing Starlette TestClient deprecation warning remains. The four-record catalog, live API and frontend were left untouched.
- [x] Phase 3I.1 composed ingredient, allergen and nutrition evidence in a standalone result. Teammate reproduction, OCR and public deployment gates remain outstanding.

### Phase 3I.1 — Unified food label analysis engine

- [x] Added `analysis.analyze_label` for bounded label text, caller-declared manual, synthetic-fixture or OCR provenance, and optional typed consumption. The pipeline reuses ingredient parsing and enrichment, allergen declaration parsing, nutrition extraction and both calculators. When consumption is calculated, the whole-packet section reuses the packet result produced by that calculation.
- [x] Schema version 1 contains overall status, provenance, original and normalized text, ingredient, allergen, nutrition and whole-packet sections, optional consumption, and orchestration warnings. Each included section has its own status and typed data. `to_dict()` exports decimals as exact strings, dates as ISO strings and source character spans as arrays. It preserves the source tree, catalog references, qualifiers, formulas, bounds and stage warnings.
- [x] Complete means the requested sections have usable, unambiguous evidence. Partial retains usable evidence alongside incomplete sections. Unavailable means no usable evidence for that section or analysis. Ambiguous flags unresolved contradictions, uncertain label structure or overlapping section evidence while preserving unaffected sections. A rejected consumption request leaves the packet totals available. A catalog loading failure retains the raw ingredient parse and reports that enrichment was unavailable. Source labels describe caller-supplied text and do not enable OCR or verify food safety.
- [x] All 341 Python tests passed, including 17 new English, Telugu and Hindi integration cases. The existing Starlette TestClient deprecation warning remains. The catalog snapshot, live API and frontend were left untouched.
- [x] Phase 3J.1 connected the narrow text-first guest API while preserving provenance, section-level uncertainty, warnings and Decimal strings. UI integration and the OCR and public deployment gates remain separate.

### Phase 3J.1 — Text analysis API integration

- [x] Added the Spring guest route `POST /api/food/text-analysis` and private FastAPI route `POST /internal/v1/text-analysis`. The server assigns manual provenance. Schema v1, decimal strings, evidence, source references, warnings and uncertainty remain visible through the existing envelope. Text is neither persisted nor included in application error logs or error responses. The frontend and mock image scanner were left untouched.
- [x] Both services enforce UTF-8 JSON, a 128 KiB request cap, a 16,384-code-point text cap, a narrow quantity and unit contract, and two concurrent text requests per process. Spring checks request admission before multipart handling. The encoded result cap is 4 MiB. Spring validates upstream correlation and response shape and uses a ten-second text response budget. A stalled body produced a generic stream-close error in the initial test. Mapping deadline-triggered closes to HTTP 504 passed verification.
- [x] The complete Python suite passed **366 tests**, including 25 new FastAPI cases. Offline Maven Wrapper `clean verify` on Temurin 17.0.21.1+2 passed **19 tests**, including six new Spring cases, with zero failures, errors or skips. Ordinary Spring contexts used `test-no-db`. Existing Starlette TestClient, Java test API, JVM class-sharing and SpringDoc warnings remain. See [API contracts](API_CONTRACTS.md#phase-3j1-manual-text-analysis) for request and response examples.
- [x] A real loopback Spring-to-FastAPI smoke test returned HTTP 200 for synthetic Hindi label text. It preserved citations and the exact consumption value, supplied the matching request ID and no-store header, and retained the disabled real OCR flag. The synthetic label marker was absent from both service logs. Both temporary listeners were stopped.
- [x] Phase 3J.2 added the multilingual guest UI for label text entry, evidence, conflicts, quantities and retry states. FastAPI remains private.

### Phase 3J.2 — Multilingual text analysis frontend

- [x] Added manual entry and results at `/analyze/text` and `/assisted/analyze/text` in English, Telugu and Hindi. The mock scanner is still available separately. The forms allow optional consumption and use only the existing Spring proxy. Input and results are held in the mounted screen's memory. Leaving the screen aborts the UI request and clears the draft. Submitted label text is not stored or logged by the frontend.
- [x] Displays printed allergen declarations and limits of absence claims, whole-packet and consumption totals, printed nutrition and daily values, ingredient identities and candidates, codes, source references, and evidence or warnings. Values retain their decimal strings and comparison bounds. Unknowns and conflicts remain visible. Source names and original evidence retain their supplied language.
- [x] Added inline validation, focused invalid fields and result headings, live loading and cancellation state, retry, request cancellation and stale-response protection. Assisted controls use a 56 px minimum height. Cancelling the browser request does not promise to interrupt server processing already underway.
- [x] Frontend tests passed **10 of 10**, including eight new cases. The production build passed with the existing Node DEP0205 warning. The complete Python suite passed **366 tests** with the existing Starlette TestClient warning. The credential-free offline Maven Wrapper suite on Temurin 17.0.21.1+2 passed **19 tests**, with zero failures, errors or skips.
- [x] A fresh headless Chrome profile passed real loopback analysis in standard English and assisted Telugu and Hindi. Verified a 320 px layout without horizontal overflow, 56 px assisted submit controls, validation and result focus, cancellation and stale-response handling, a simulated 503 with successful retry, scanner navigation and no label text in browser storage. All smoke-test listeners were stopped.
- [ ] Next batch is manual prototype acceptance, including physical-phone and screen-reader checks, representative permission-cleared labels and copy review in all three languages. Teammate reproduction, native OCR security gates and public ingress, abuse protection and privacy requirements remain outstanding.

### Phase 3J.4 — Accuracy corrections

- [x] Distinguished English, Telugu and Hindi allergen conjunctions from alternatives. The API and interface retain original evidence and the declaration kind, including precautionary and absence wording. Alternatives appear as ambiguous candidates, and mixed conjunctions are kept ambiguous when their grouping is unclear.
- [x] Validated explicit net weight and volume headings against the printed unit. Contradictions retain the original amount and a structured warning. Whole-packet and consumption totals with unresolved competing bases are withheld. Independent values, such as a directly declared total for a separate nutrient or a custom quantity with a compatible declared basis, can still be calculated.
- [x] Passed 379 Python tests and `pip check`, 11 frontend tests and the production build, and 19 credential-free offline Maven Wrapper tests on Temurin 17.0.21.1+2 with zero failures, errors or skips. Multilingual regressions cover the unified engine, FastAPI serialization, Spring proxy pass-through and rendered React results.
- [ ] Physical-device, screen-reader, real-label and teammate acceptance remain pending. Public deployment requires dependency advisory follow-up and verification of ingress request limits, body-read deadlines, rate limits and pre-buffer upload admission.

### Phase 3J.6A — Python security upgrade

- [x] Verified both PyPI wheel hashes and isolated the upgrade in a separate Python 3.12.10 environment. Updated FastAPI to 0.163.2 and pinned OpenTelemetry API 1.45.2 after rejecting 1.44.0 for two trace-context parser advisories. The installed inventory matched the original environment apart from the two approved changes. The original `.venv` is available for rollback. See the [dependency matrix](DEPENDENCY_MATRIX.md#phase-3j6a-python-security-validation) for interpreter commands.
- [x] Passed `pip check`, 379 Python tests, 19 credential-free offline Maven Wrapper tests on Temurin 17.0.21.1+2 with zero failures, errors or skips, and 11 frontend tests plus the production build. The existing Starlette TestClient and Node deprecation warnings remain.
- [x] Verified health and OpenAPI on loopback, PNG and WebP mock uploads through Vite and Spring, multipart rejection and resource cleanup, multilingual text analysis, and both upload and text HTTP 503 behavior during a controlled FastAPI outage. Restart restored readiness and mock upload. The embedded Spring suite also verified upload admission ahead of multipart resolution. The smoke services were stopped and temporary fixtures removed.
- [x] Tomcat security remediation moved to Phase 3J.6B and was verified there. Public ingress and dependency checks, physical-device and screen-reader acceptance, real-label evaluation and teammate reproduction remain open.

### Phase 3J.6B — Tomcat security upgrade

- [x] Upgraded embedded Tomcat core, EL and WebSocket from 11.0.27 to 11.0.30 through Spring Boot 4.2.0's version property. Verified Maven Central SHA-256 for all three JARs and their POMs before running the patched build. The resolved dependency tree changed only for the three approved modules. The packaged JAR contains the verified Tomcat binaries and 74 byte-identical baseline libraries. Preserved the baseline JAR, its hash and both dependency trees. See the [dependency matrix](DEPENDENCY_MATRIX.md#phase-3j6b-tomcat-security-validation).
- [x] Passed offline Maven Wrapper clean verify on Temurin 17.0.21.1+2 with 19 tests, zero failures, errors or skips. Passed 379 Python tests with `pip check` in the Phase 3J.6A environment and 11 frontend tests plus the production build. Existing deprecation warnings remain.
- [x] Verified Tomcat 11.0.30 in the loopback runtime. Health, both OpenAPI documents, multipart admission ahead of parsing, PNG and WebP mock uploads, request rejection and English, Telugu and Hindi text analysis passed. Simulated FastAPI outage returned structured service-unavailable responses for scan and text analysis, and restart restored readiness and mock upload. Smoke processes were stopped and ports were clear.
- [ ] Ready for Phase 3J.7 review. Public ingress and resolved-dependency security checks, physical-device and screen-reader acceptance, real-label evaluation and teammate reproduction remain outstanding.

### Phase 3J.7A.1 — CI and documentation corrections

- [x] Preserved the credential-free Linux Maven Wrapper job and pinned Temurin 17.0.21.1+2 with a runtime check. Added Ubuntu jobs for the maintained Python 3.12 patch line and Node.js 26.13.0 LTS. The Python job installs the runtime, development and preprocessing requirements and runs `pip check` and the full suite. The frontend job uses `npm ci`, runs tests and builds the production bundle.
- [x] Updated README for manual analysis, loopback startup, the validated Windows environment and fresh checkout setup. Separated implemented and planned API routes and documented unknown-field rejection.
- [x] Verified the Linux x64 Temurin and Node downloads in publisher metadata, Python 3.12 availability for Ubuntu 24.04 and compatible Linux wheels for NumPy and pydantic-core. Parsed the workflow as YAML 1.2 and checked each Bash step for syntax. Local `pip check`, 379 Python tests, 11 frontend tests and the production build passed using existing dependencies. The unchanged backend build and tests retain the 19-test Phase 3J.6B baseline.
- [ ] Confirm the pinned Java setup and all three jobs on the first hosted pull-request run. The workflow can run without MySQL credentials, private datasets or OCR weights.

### Phase 3D.3 — Ingredient catalog expansion

- [x] Expanded the versioned catalog from 4 to 50 cited identities in snapshot `1.1.0`, with 38 additives and 12 common ingredients. Kept catalog schema 1 and exact lookup behavior. The new additive records cover preservatives, colours, sweeteners, emulsifiers, stabilizers, thickeners, antioxidants, acidity regulators and flavour enhancers.
- [x] Verified the selected INS identities and functional classes against Codex CXG 36-1989, and verified equivalent E identifiers against the EU list where the identity scope matched. FSSAI standards support the common ingredient records and selected Indian INS references. JECFA and EFSA references corroborate selected identities. The catalog leaves broad INS 100 and lecithin family codes unresolved, and common ingredients carry no additive codes or classes.
- [x] Added exact English lookups and FoodWise-authored Telugu and Hindi aliases. The regional aliases are project translations or transliterations. Functional labels and the alias note have English, Telugu and Hindi UI copy. References establish only the evidence stated in each source entry.
- [x] Passed 390 Python tests, `pip check`, 19 offline Maven Wrapper tests on patched Temurin with zero failures, errors or skips, and 11 frontend tests plus the production build. No package changes were needed. Regressions cover catalog integrity, evidence, multilingual enrichment, suffixes and preservation of conflicts.
- [ ] Expand coverage only with verified evidence and evaluate the catalog on representative permission-cleared labels. Regional alias review, real OCR, accessibility acceptance and public deployment verification remain pending.

### Phase 3D.4A — MySQL ingredient knowledge foundation

- [x] Prepared Flyway V3 for eight version-scoped catalog tables and V4 for the deterministic seed from JSON snapshot 1.1.0. The seed preserves 50 identities, 14 sources, exact multilingual aliases and codes, selected categories, and all evidence limitations. V1 and V2 retain their original contents.
- [x] Added profile-scoped read-only JDBC lookup by snapshot, identity, exact name key and exact code. A name lookup preserves all matching identities in catalog order. The default guest analysis uses the existing JSON snapshot and remains database-free.
- [x] Added database-free schema and seed parity tests using SQLite in memory and JDBC repository tests using mocked connections. These tests exercise relational constraints, evidence round trips, bound parameters and ambiguous matches. Live MySQL/Flyway compatibility remains pending.
- [x] Passed 393 Python tests and `pip check`, 23 credential-free backend tests through offline Maven Wrapper, and 11 frontend tests plus the production build. The explicit live-test selector skipped its single test without opt-in.
- [ ] Obtain approval for test-schema preflight and temporary migrator `REFERENCES`, then live V3/V4 migration and verification. Obtain separate approval for the read-only reader grants and opt-in JDBC verification. Review the test evidence before authorizing development-schema rollout. See [MySQL setup](MYSQL_SETUP.md#phase-3d4a-ingredient-knowledge-proposal).

### Phase 3D.4B — Test schema migration and repository verification

- [x] The project owner confirmed V3/V4 applied to `foodwise_test`, seed verification passed, temporary `REFERENCES` was revoked, and the repeat migration applied zero changes. History contains four successful entries with unchanged checksums.
- [x] The project owner verified ten reader grants covering `USAGE` and table-level `SELECT` on `languages` and the eight catalog tables. The original live JDBC smoke test passed with 1 test, 0 failures, 0 errors and 0 skipped.
- [x] Added an opt-in JDBC comparison against JSON snapshot 1.1.0 for all 50 identities, ordered aliases, exact additive codes, categories, and source metadata and evidence links. Credential-free coverage exercises an ambiguous lookup with two ordered candidates using mocked JDBC.
- [x] The project owner confirmed that both opt-in JDBC tests passed against `foodwise_test` as `foodwise_test_reader` (2 tests, 0 failures, 0 errors, 0 skipped). Final seed counts, table inventory, grants, language records and Flyway checksums matched the saved baseline.
- [x] The project owner confirmed development V3/V4 migration, seed verification, temporary `REFERENCES` revocation, the repeat migration no-op, and nine runtime grants for `foodwise_app` (USAGE and eight table-level SELECT grants).
- [x] Added `MySqlIngredientRuntimeIT`, gated by `-Dfoodwise.mysql.ingredient.runtime.it=true`. It checks the exact development URL and runtime account before creating a non-web context, asserts that only `mysql` is active and no Flyway bean or migration runner is present, and performs read-only catalog lookups.
- [x] Offline Maven Wrapper `clean verify` on patched Temurin passed 23 ordinary tests with zero failures, errors or skips. Explicit selection of both ingredient integration classes without opt-in skipped all three live tests with zero failures or errors.
- [x] The project owner confirmed the private development runtime JDBC test succeeded and the database baseline was unchanged. Phase 3D.4 is complete.

### Phase 3E.1 — Ingredient-derived allergen detection

- [x] Added a standalone analyzer that preserves printed declarations, precautionary and shared-facility statements, and printed uncertainty separately from ingredient-derived, ambiguous and unknown evidence. Findings retain label text, character offsets and source references.
- [x] Added curated English, Telugu and Hindi names based on FSSAI food groups and FDA examples of source-qualified ingredients and milk proteins. Exact matching covers nested lists and selected derivatives. Alternatives, ambiguous parentheses and conflicting absence claims remain unresolved. No allergen absence or safety conclusion is produced.
- [x] Passed 407 credential-free Python tests in the existing validated environment, with one existing Starlette warning. Live APIs and Flyway migrations were preserved.
- [ ] Review permission-cleared real-label examples and regional aliases before proposing integration into the analysis API.

### Phase 3E.2 — Allergen mapping validation

- [x] Audited the mappings against FSSAI regulation 5(14) and FDA guidance for named derivatives and U.S. categories. Made reference jurisdiction explicit and reviewed exact multilingual aliases as FoodWise-authored terms.
- [x] Added named cereal and crustacean coverage and source-backed sesame recognition. Added regressions for conjunctions, alternatives, unheaded text, negated nested labels, conflicting source qualifiers, and source-neutral derivatives.
- [x] Passed 416 credential-free Python tests, including nine new synthetic regression cases. The existing Starlette deprecation warning remains.
- [ ] Execute the [permission-cleared real-label checklist](ALLERGEN_VALIDATION.md) and obtain regional alias review before controlled API integration. No real-label coverage has been measured.

### Phase 3H.1 — Evidence-based ingredient health knowledge

- [x] Added standalone health knowledge schema 1, snapshot 1.0.0, keyed to exact identity IDs in ingredient catalog 1.1.0. The initial profiles cover white sugar, aspartame and xanthan gum, with localized explanations and limitations in English, Telugu and Hindi.
- [x] Cited WHO free-sugars guidance, IARC hazard classification, JECFA dietary risk assessment, FSSAI label context and EFSA exposure assessments. Evidence levels distinguish established findings, limited evidence, scoped assessments and label requirements. Missing profiles carry no assessment. The module does not estimate exposure or individual risk, issue intake thresholds, or assign safety scores.
- [x] Passed 429 credential-free Python tests, including 13 new cases, and `pip check`. The existing Starlette warning remains.
- [ ] Obtain independent review of health translations before user-facing integration. Phase 3E real-label validation and allergen API integration remain pending.

### Phase 3H.2 — Health knowledge expansion

- [x] Expanded snapshot 1.1.0 to 19 of 50 exact catalog identities. Added six preservatives, four colours, three sweeteners, lecithin, monosodium glutamate and honey. The schema remains version 1 and the identity catalog remains version 1.1.0.
- [x] Localized each new explanation and limitation in English, Telugu and Hindi. EFSA dietary scenarios retain European scope, and WHO's honey guidance retains its infant-specific scope. Group assessments are shared only by individually covered ingredients. The sucralose high-heat uncertainty and erythritol observational evidence stay separate from documented exposure findings.
- [x] Passed 449 credential-free Python tests, including 20 additional cases, and `pip check`. The existing Starlette warning remains.
- [ ] The other 31 identities return no health assessment. Expand only after curating ingredient-specific evidence and reviewing the translations independently. Health API integration and Phase 3E real-label validation and API integration remain pending.

### Phase 3H.2B — Remaining health knowledge coverage

- [x] Reviewed the remaining 31 identities and added 27 profiles. Snapshot 1.2.0 covers 46 of 50 exact IDs. It adds evidence for wheat products, cane jaggery, culinary turmeric and ginger, and assessed colours, sweeteners, emulsifiers, gums, antioxidants and acidity regulators. Evidence retains authoring jurisdiction, population, exposure and uncertainty.
- [x] Audited the 19 earlier profiles for source scope and consistency across the three languages. Clarified the exposure qualifier for nitrite's methaemoglobin effect in all locales. Kept limited evidence, dietary exposure models, and regulatory label context separate. Regional translations still require independent review.
- [x] Kept four IDs explicitly unassessed. FSSAI identifies `besan` as Bengal gram flour, but the reviewed standard does not substantiate a product-level health effect or a personal allergen inference. For `cumin`, `coriander_seed`, and `black_pepper`, the reviewed standards establish culinary identity and use. They do not support assigning effects from extracts, isolated compounds, or supplements to a packaged-food serving. See the [FSSAI food standards compendium](https://fssai.gov.in/food-law/regulations/compendium/food-products-standards).
- [x] Passed 479 credential-free Python tests and `pip check`, 23 credential-free backend tests with patched Temurin and offline Maven Wrapper, and 11 frontend tests plus the production build. Existing Starlette and Node deprecation warnings remain.
- [ ] Independently review Telugu and Hindi health translations and reassess references before API integration. Phase 3E permission-cleared label validation and API integration remain pending.

### Phase 3H.3 — Health evidence and translation validation

- [x] Audited all 46 curated profiles against their cited assessments and checked English, Telugu and Hindi wording for scope and semantic consistency. Snapshot 1.2.1 clarifies the modelled locust bean gum exposure, separate E 471 and xanthan infant assessments, the applicable Indian aspartame label warning, and that an ingredient name alone cannot establish dose. The four unassessed identities remain unchanged.
- [x] Passed 485 credential-free Python tests, including six new locale and population-scope regressions, and `pip check`. The existing Starlette warning remains.
- [ ] Obtain independent scientific and native-language sign-off using the [audit and review checklist](HEALTH_EVIDENCE_REVIEW.md) before controlled user-facing API integration. No independent reviewer sign-off or Phase 3E permission-cleared label testing has occurred.

### Phase 3B.1 — OCR dependency blocker reassessment

- [x] Created `feature/real-ocr-integration` from clean `main` at `b7f5fb19660b8f849424d11fe1d3614d181a8698`. Rechecked upstream and Windows package metadata without running the blocked Miniforge bootstrap.
- [x] Confirmed Tesseract 5.5.5 remains the engine candidate. The previous Windows Leptonica 1.87.0 build has no verified fix for CVE-2026-137063. Newer libmamba and libarchive builds accept zstd 1.6.x, but the installed bootstrap, patched Windows Leptonica package and complete zlib closure remain unresolved.
- [ ] Review and separately approve a Windows source-build proof with pinned Tesseract and patched Leptonica, unused codecs and network support disabled. Keep Java decode-once, bounded offline CPU execution, and English, Telugu and Hindi language evaluation. Local deployment, model downloads and real OCR integration remain pending. See the [dependency reassessment](DEPENDENCY_MATRIX.md#phase-3b1--ocr-dependency-blocker-reassessment).

### Phase 3B.2 — Windows x64 OCR build-only proof

- [x] Verified the signed Tesseract 5.5.5 tag and its engine commit through upstream GitHub metadata. Verified the exact Leptonica fix commit against the CNA's CVE-2026-137063 reference and checked the pinned source build options.
- [x] Documented the isolated x64 build recipe, native dependency checks, output manifest and rollback in the [Windows OCR build proof](OCR_WINDOWS_BUILD.md).
- [ ] Build and PE import verification are blocked on toolchain approval. No usable local x64 C++ compiler, Windows SDK or CMake was found. No OCR output was built or executed. Approve official MSVC/SDK/CMake installation or a build on an existing approved Windows runner before proceeding.

### Phase 3B.2A — GitHub-hosted Windows x64 build preparation

- [x] Drafted a manual-only Windows build workflow and its isolated build and PE inspection script. The workflow pins both upstream source commits and official action SHAs, records the dependency inventory, and uploads checked artifacts with a SHA-256 manifest. Foundation CI was preserved.
- [x] Published the workflow in PR #6. The owner confirmed $11.93 of included compute allowance and 0.5 GB of artifact storage before approving one manual dispatch. See the [runner, cost and approval details](OCR_WINDOWS_BUILD.md#phase-3b2a--proposed-hosted-proof).

### Phase 3B.2C — First hosted Windows OCR build

- The [first manual run](https://github.com/charanaatukuri/FoodWise-AI/actions/runs/49732398119) failed after 25 seconds. The unauthenticated GitHub API request for the signed Tesseract tag hit the rate limit before source fetch or compilation. PE, DLL, linker and SHA-256 checks were unreached, and no artifact was generated.
- Scoped the existing read-only Actions token to the build step. The script removes it from the process environment before using it for the fixed HTTPS tag request, disables redirects, and reports API failures without logging request details. Tag signature and commit checks still gate the build.
- Hosted authentication and the build proof remain pending a separately approved dispatch. The first run used `windows-2025-vs2026`; compatibility with the script's Visual Studio 2022 and v143 requirements remains unverified. No OCR binaries were executed and no language models were downloaded.

### Phase 3B.2G — Windows runner correction

- The [second manual run](https://github.com/charanaatukuri/FoodWise-AI/actions/runs/49753291679) passed authenticated tag verification and checked out both pinned source commits. It failed after 23 seconds because the `windows-2025-vs2026` image lacked the Visual Studio 2022 x64 MSVC installation the script requires. Compilation and binary inspection were unreached, and no artifact was produced.
- Changed the OCR workflow runner to `windows-2022`. Its published inventory lists Visual Studio 2022, x64 MSVC tools, Windows SDK 10.0.26100.0 and CMake 3.31.6. The 20-minute timeout and existing build and inspection script are unchanged. Hosted build verification awaits separate dispatch approval. See the [official Windows Server 2022 inventory](https://github.com/actions/runner-images/blob/main/images/windows/Windows2022-Readme.md).

### Phase 3B.3A — Local OCR binary validation

- The [Windows build proof](https://github.com/charanaatukuri/FoodWise-AI/actions/runs/49754700682) passed. Reverified the ZIP SHA-256 and all 10 manifest entries before extraction, then rehashed the extracted files in `%LOCALAPPDATA%\FoodWiseTools\tesseract-5.5.5-win-x64-49754700682`.
- Static checks passed for AMD64 PE32+, the 15 expected DLL imports, local Windows and Microsoft runtime files, and both upstream licenses. Build metadata identifies Tesseract 5.5.5 and Leptonica 1.88.0 development.
- Windows Application Control blocked process creation for `--version`. Stopped there. The executable did not run and `--help` was not attempted. Runtime version confirmation and OCR remain pending. See the [dependency matrix](DEPENDENCY_MATRIX.md#local-windows-ocr-build-proof) for hashes and rollback.

### Phase 3B.3D — Hosted OCR runtime validation preparation

- Correlated Code Integrity events 3077, 3089 and 3118 to the verified unsigned executable. The enforced `VerifiedAndReputableDesktop` policy identifies Windows Smart App Control as the local blocker. The local artifact and policy were preserved.
- Prepared a separate manual-only `windows-2022` job with a five-minute timeout. It pins artifact `16978551655` to run `49754700682`, verifies the archive and all ten manifest entries, and extracts only allowlisted files into runner temp. The download token is scoped to artifact retrieval. The smoke step verifies the executable digest again and runs only `--version` and `--help`, with a ten-second timeout per invocation and no images or language models.
- Artifact metadata currently lists an expiry of **2026-12-19 08:38:41 UTC**. Hosted execution awaits approval. An expired artifact or policy rejection stops validation. Local OCR and language validation remain pending.

### Phase 3B.3H — Hosted OCR version assertion correction

- The [first runtime validation](https://github.com/charanaatukuri/FoodWise-AI/actions/runs/49758290362) verified the pinned ZIP, manifest and executable, then ran `--version` with exit code 0. The version assertion failed and the workflow stopped before `--help`. The pinned Leptonica source appends an MSVC build timestamp and configuration to the version line.
- Updated the assertion to require exact Leptonica 1.88.0 plus the MSVC static release x64 suffix, with exact Tesseract 5.5.5 verification retained. Added separate stdout and stderr diagnostics with control characters and workflow command delimiters escaped and each stream capped at 2 KiB. Hosted validation still requires separate dispatch approval.

### Phase 3B.4A — OCR development environment assessment

- The [corrected hosted Windows runtime validation](https://github.com/charanaatukuri/FoodWise-AI/actions/runs/49759636543) on main commit `62b8f56a180fbe801a4c4bdfe2e92fd3bdf5ef83` passed in 23 seconds. The ZIP, all ten manifest entries and the executable hash passed verification. `--version` and `--help` each exited 0 with empty stderr. Stdout confirmed Tesseract 5.5.5, Leptonica 1.88.0 with `MSC v.1944 LIB Release x64`, and valid help usage. This verifies CLI startup on the hosted image. Local Windows execution remains blocked by Smart App Control.
- The development workstation reports WSL absent and no registered Linux distribution for the current user. Both WSL and Virtual Machine Platform are disabled. A Windows hypervisor and virtualization-based security are active. WSL2 startup remains unverified. The workstation has an Intel Core i7-1355U, 16 GiB installed RAM, about 4.8 GiB available at inspection and about 302 GiB free on C:.
- Proposed a separately approved, pinned Linux CPU worker build followed by WSL2 setup only if permitted. Canonical still lists the Ubuntu 24.04 LTS Leptonica package as vulnerable to CVE-2026-137063. Keep the verified fix commit and optional codecs disabled for the Linux proof. Keep React, Spring Boot and MySQL on Windows and retain the bounded Java-to-FastAPI raster handoff. Linux build verification, model approval and OCR evaluation remain pending. [Ubuntu security status](https://ubuntu.com/security/CVE-2026-137063)

### Phase 3B.4B — Linux OCR build proof security review

- Created `feature/ocr-linux-build` from `62b8f56a180fbe801a4c4bdfe2e92fd3bdf5ef83` and preserved the previous progress entry. Stopped before adding the workflow or build script. The published Ubuntu 24.04 x64 runner inventory lists CMake 3.31.6 and the GCC 13 toolchain, but it does not establish the installed revisions of glibc and the GCC 13 C++ runtime and toolchain after Canonical's December advisories. Verify the exact runner package revisions or obtain approval for a patched, pinned build environment before proceeding. [Runner inventory](https://github.com/actions/runner-images/blob/ubuntu24/20261129.29/images/ubuntu/Ubuntu2404-Readme.md) · [glibc notice](https://ubuntu.com/security/notices/USN-9730-1) · [GCC notice](https://ubuntu.com/security/notices/USN-9787-1)
- The GNU binutils notice specifically concerns the `gprofng` profiler. The proposed build uses the assembler, linker and `readelf`, and excludes profiling. The proposed artifact would include only the versioned executable, licenses, dependency and linker evidence, and hashes. A future WSL2 runtime check must verify the ELF interpreter, symbol versions and patched runtime packages in the target distro. Remove only the dedicated versioned artifact directory to roll back a future installation. [Binutils notice](https://ubuntu.com/security/notices/USN-9794-1)

### Phase 3B.4C — Linux runner security preflight preparation

- Prepared a manual five-minute inventory on `ubuntu-24.04` with read-only repository access. It records actual tool and package revisions when dispatched, resolves installed package dependencies and trusted runner tool ELF libraries, and checks the reviewed Canonical security floors with Debian version ordering. The [acceptance and remediation criteria](OCR_LINUX_PREFLIGHT.md) require review of the whole reported closure and any bundled components before the Linux OCR build can proceed.
- Hosted inventory and any runner remediation await approval. No package installation or compilation was performed.

### Phase 3B.4E — Linux preflight correction

- The [first Linux preflight](https://github.com/charanaatukuri/FoodWise-AI/actions/runs/49761965284) stopped before collecting package versions because the script looked for `freedesktop_os_release` in `os`. Corrected it to use `platform` and require Ubuntu Noble amd64.
- Reviewed the remaining package APIs. Corrected APT's `Pre-Depends` key and read source-package revisions from documented `dpkg-query` fields, cross-checking observed binary versions with the APT closure. Added Foundation CI tests for OS detection, revision parsing, Debian version ordering and installed pre-dependency providers. The manual preflight remains read-only with a five-minute timeout.

### Phase 3B.4F — Linux ownership parsing and patched environment plan

- The [second Linux preflight](https://github.com/charanaatukuri/FoodWise-AI/actions/runs/49763039259) observed GCC and G++ 13 at `13.3.0-6ubuntu2~24.04.1`, below the reviewed fix. It reported glibc 2.39, GNU ld 2.42 and CMake 3.31.6, then stopped because a loader diversion was treated as a package owner. Exact installed glibc and libstdc++ revisions and the full dependency closure remain unverified.
- Corrected ownership parsing to ignore diversion records, retain every real owner and its architecture, follow usrmerge aliases, and reject malformed responses. Added tests for those cases and clearer missing-package checks. Security floors and the five-minute workflow timeout are unchanged.
- Confirmed patched Noble amd64 candidates in Ubuntu's official archive publication metadata. The [dependency matrix](DEPENDENCY_MATRIX.md#linux-ocr-toolchain-remediation) records the version set and a reproducible remediation plan. Installation, hosted execution and OCR compilation await separate approval.

### Phase 3B.4H — Reproducible Linux dependency resolution preparation

- Verified the official Noble image index, amd64 manifest and configuration digests, and authenticated the three snapshot `InRelease` signatures using Ubuntu's 2018 archive signing key. No Linux package manager or container engine is available locally, and WSL is absent.
- Prepared a manual resolver for snapshot `20261216T000000Z`. It simulates the reviewed package pins in the digest-pinned base and matches the effective package set against signed archive indexes. Hosted dispatch, evidence collection, full vulnerability review and approval of the resulting dependency lock remain pending. See the [resolution and provisioning plan](OCR_LINUX_PREFLIGHT.md#pinned-noble-resolution).

### Windows OCR Step 1 — standalone extraction preparation

- Added a bounded Java PNG/JPEG raster adapter and a standalone Python adapter for the pinned Windows Tesseract 5.5.5 build. Synthetic RGB and alpha handoff verification succeeded with patched Temurin. The initial 12 Python contract tests passed.
- Reconfirmed the installed executable digest and the absence of the expected model directory. Smart App Control previously blocked the executable. The available Windows OCR recognizers were en-GB and en-US. The unpackaged application lacks the required Windows OCR API package identity.
- Local engine execution, English/Telugu/Hindi recognition, permission-cleared genuine label comparisons and reproducible end-to-end setup remain pending. The application scanner remains mock. See the [private preflight and acceptance procedure](WINDOWS_LABEL_OCR.md).
- Final focused Windows run passed 15 tests across the adapter contract and multilingual transcription scorer, including temporary model cleanup and preservation of decimal and INS text with a simulated transport. Genuine-label sample count remains zero.

### Windows OCR Step 2 — verified local adapter

- Configured the existing standalone adapter for UB-Mannheim Tesseract v5.4.0.20240606 and the three installed models. Absolute local environment overrides and SHA-256 checks cover the executable and selected model files.
- The Java-to-Python-to-Tesseract CLI processed the private English label with eng, hin and tel. Output included Glucose Syrup, Citric Acid, E331, E332 and the choking-hazard warning for children under 36 months. Genuine Hindi/Telugu labels and nutrition-table accuracy remain pending.
- 57 focused OCR, scoring and preprocessing tests passed. A separate invalid-file CLI check returned image_rejected and exit code 1. See the [local verification command](WINDOWS_LABEL_OCR.md).

### Windows OCR Step 3 — guest backend integration

- The guest multipart endpoint now forwards bounded FWR1 pages to private FastAPI recognition. Each page returns raw text, recognition models, quality issues and available schema-v1 analysis with OCR provenance. The existing scanner displays the transcription for review.
- Live loopback test with the private English label passed using the installed Windows engine. HTTP 200, review_required, 608 characters and all five expected fragments matched, including E331, E332 and the choking-hazard warning. The analysis echoed the OCR text exactly, contained ingredient, allergen and nutrition sections, and reported ambiguous. Both temporary services stopped after verification.
- Hindi and Telugu recognition quality, broader real-label evaluation and public deployment remain pending. See the [verification commands](WINDOWS_LABEL_OCR.md#guest-backend-verification).
- Final Step 3 verification passed 503 Python, 25 Java and 11 frontend tests and the frontend production build. Chrome uploaded the genuine English label through the React scanner, displayed the recognized text and analysis, and passed focus, validation, cancellation and retry checks. The PowerShell smoke script independently verified the five expected fragments. The controlled FastAPI outage returned HTTP 503.
- The scanner reuses the existing analysis view per page. When text or the complete analysis response exceeds the analysis bound, FastAPI returns the available transcription with an analysis_unavailable warning. Tests cover missing runtime/models, engine failure and missing nutrition values.

### Ingredient explanations, derived allergens and printed dates (17 December 2026)

- [x] Connected the health knowledge and ingredient allergen modules to the text-analysis response and result screen.
- [x] Added a printed date parser with user confirmation and a days-left count. Durations such as "6 months from manufacture" are calculated only when one matching start date is printed.
- [x] Passed 504 Python tests in an environment without FastAPI. `test_foundation.py` and `test_text_analysis_api.py` were not run there.
- [ ] Run the full Python, backend and frontend suites on Windows, then check the flow with all three services running.
- [ ] Obtain the scientific and native-language review in [HEALTH_EVIDENCE_REVIEW.md](HEALTH_EVIDENCE_REVIEW.md). Until then the result screen states that the explanations have not had independent expert review.
- [ ] Have Telugu and Hindi readers check the new interface strings.

### Accessible hackathon frontend (17 December 2026)

- [x] Rebuilt the home, label photo, text check, results and freshness screens in English, Telugu and Hindi. Assisted mode now covers every screen and keeps the current photos and text.
- [x] The label photo screen accepts the existing scan contract. It refuses to show the fixture when `mock` is `true`, and opens the text check with `pages[].rawText` when `mock` is `false`. The user corrects that text before the analysis runs.
- [x] Freshness accepts two to six photos in the browser only. It sends nothing, states that no model is connected, and labels its sample as invented.
- [x] Label photos are turned upright and resized in the browser before upload, because the backend ignores phone rotation data. Originals up to 30 MB are accepted.
- [x] Passed 21 frontend tests and a browser walk-through in an environment that used stand-ins for Vite, React Router and i18next.
- [ ] Run `npm test` and `npm run build` on Windows, then check all screens with the three services running.
- [ ] Have Telugu and Hindi readers check the new interface strings.

### Personal allergy check (18 December 2026)

- [x] Added a "My allergies" screen, linked from the home page and from the result. Users tick milk, egg, peanut, tree nuts, wheat, gluten, soy, fish, crustacean shellfish, sesame and mustard. The choice is stored in `localStorage` (`foodwise.allergies`) inside try/catch. If storage fails, it is kept for the open page only and the screen says so.
- [x] Added a "For you" panel at the top of the analysis result. It lists every match: printed "contains" statements first, then precautionary, shared-facility and either/or statements ("the label says it may contain"), then ingredient-name evidence. Gluten also matches wheat, rye, barley, oats and spelt. Tree nuts also matches almond and cashew. A group match names both the allergen found and the one chosen. Absence claims never hide a match. With no match the panel says "No match found for your allergies. Always check the label." and never calls the food safe. If the allergen section is unavailable, it says the check did not finish.
- [x] Each state has its own icon and words, so the meaning never depends on colour. All new strings are in English, Telugu and Hindi. Added Telugu and Hindi names for crustacean, rye, barley, oats and spelt. These five allergens previously showed as "Unknown" in the possible-allergens box.
- [x] The header link was left out. In Telugu assisted mode at a 390 px viewport it added a third navigation row, making the header 474 px tall instead of 401 px. Measured in Chrome with device emulation. English and Hindi fit in two rows, and no language overflowed horizontally.
- [x] `npm test` passed 33 tests, 12 of them new in `test/personalCheck.test.js`, and `npm run build` passed on Windows. No backend, Python or dependency changes.
- [ ] Only shrimp and crab are detected as shellfish. Molluscs are not in the allergen data, and the screen says so.
- [ ] Check the "For you" panel with all three services running and real labels, and have Telugu and Hindi readers check the new strings.

### Choose wisely summary (18 December 2026)

- [x] Added a summary at the top of the analysis result in English, Telugu and Hindi, shared by standard and assisted mode. It rates sugar, salt, fat and saturated fat, and shows exact packet totals as teaspoons of sugar and a share of the daily salt limit.
- [x] Kept the UK front-of-pack and WHO limits, with sources, in `frontend/src/chooseWisely.js`. Labels printed per 100 mL use the UK drinks limits and say "Judged as a drink". The UK large-portion limits are not applied.
- [x] Passed 26 frontend tests and the production build on Windows. Rendered the result screen from real parser output in all three languages.
- [x] The parser now also reads a printed "Salt" row. See "More ingredients and additives" below.
- [ ] Have Telugu and Hindi readers check the new strings.

### Compare two packets (18 December 2026)

- [x] Added "Compare with another packet" to the analysis result in English, Telugu and Hindi, shared by standard and assisted mode. The first result stays in memory only, and a page refresh clears it.
- [x] The panel shows both packets side by side with the Choose wisely amounts and levels. It says which is lower in sugar, salt, fat and saturated fat, one line each, and names no overall winner.
- [x] Values are compared only when both are exact and both are per 100 g or both per 100 mL. Missing, unclear and "less than" values are reported as not comparable.
- [x] Passed 32 frontend tests and the production build on Windows. Checked typed labels at 390 px in headless Chrome, in standard and assisted mode and all three languages, with the running backend and analysis service.
- [ ] Check the flow with label photos. Only typed labels were checked.
- [ ] Have native Telugu and Hindi readers review these new strings:

  | Key | English | Telugu | Hindi |
  |---|---|---|---|
  | compareStart | Compare with another packet | మరో ప్యాకెట్‌తో పోల్చండి | दूसरे पैकेट से तुलना करें |
  | compareKept | Packet 1 is ready to compare | పోల్చడానికి ప్యాకెట్ 1 సిద్ధంగా ఉంది | तुलना के लिए पैकेट 1 तैयार है |
  | compareAddSecond | Now add the second packet. | ఇప్పుడు రెండో ప్యాకెట్‌ను చేర్చండి. | अब दूसरा पैकेट जोड़ें। |
  | compareTitle | Two packets side by side | రెండు ప్యాకెట్లు పక్కపక్కనే | दो पैकेट साथ-साथ |
  | comparePacket | Packet {{number}} | ప్యాకెట్ {{number}} | पैकेट {{number}} |
  | compareLower | {{nutrient}}: lower in packet {{number}}. | {{nutrient}}: ప్యాకెట్ {{number}}లో తక్కువ. | {{nutrient}}: पैकेट {{number}} में कम। |
  | compareSame | {{nutrient}}: the same in both. | {{nutrient}}: రెండింటిలో సమానం. | {{nutrient}}: दोनों में बराबर। |
  | compareUnknown | {{nutrient}}: cannot be compared. | {{nutrient}}: పోల్చలేం. | {{nutrient}}: तुलना नहीं हो सकती। |
  | compareWhy | To compare, both labels need an exact value, both per 100 g or both per 100 mL. | పోల్చడానికి రెండు లేబుళ్లపై ఖచ్చితమైన విలువ ఉండాలి. రెండూ 100 gకు లేదా రెండూ 100 mLకు ఉండాలి. | तुलना के लिए दोनों लेबल पर सटीक मान चाहिए, दोनों प्रति 100 g या दोनों प्रति 100 mL। |
  | compareNote | Lower in one nutrient does not mean better overall. Check the ingredients and allergens of both packets. | ఒక పోషకం తక్కువగా ఉంటే మొత్తంగా మంచిదని అర్థం కాదు. రెండు ప్యాకెట్ల పదార్థాలు, అలెర్జీ కారకాలను చూడండి. | एक पोषक तत्व कम होने का मतलब कुल मिलाकर बेहतर नहीं है। दोनों पैकेट की सामग्री और एलर्जी कारक देखें। |
  | compareRemove | Remove packet {{number}} | ప్యాకెట్ {{number}}ను తీసివేయండి | पैकेट {{number}} हटाएँ |
  | compareRestart | Start over | మళ్లీ మొదలుపెట్టండి | फिर से शुरू करें |

### More ingredients and additives (18 December 2026)

- [x] Added 50 entries to the ingredient catalog (now 1.2.0, 100 entries) with Telugu and Hindi names, label spellings and sources. Health knowledge is now 1.3.0.
- [x] INS 322 and E 322 were added to the existing Lecithin entry. A separate entry would have made "Lecithin (INS 322)" a conflict. INS 322 alone never names soy or any other allergen. "Soya lecithin" does.
- [x] Every added allergen source is detected. Sulphites are matched by name and by codes 220–228, and "Contains sulphites" is read as a declaration.
- [x] Plain atta, suji, rawa, rava and semolina count as wheat. Names with another grain, such as "rice rava" or "suji (rice)", do not.
- [x] The label reader recognises a printed Salt row. Choose wisely and Compare use it when sodium is missing. No sodium is calculated from salt.
- [x] Sample labels now match 7 of 7 (was 3 of 7) and 5 of 5 (was 0 of 5).
- [x] "Nature identical flavouring substances" and "added flavours" are identity only, with no explanation.
- [ ] Database seed is behind the app catalog (1.1.0 vs 1.2.0); add a new migration after the hackathon.
- [ ] FSSAI lists INS 225 but not 226. The EU lists E 226 but not 225. The catalog therefore has INS 225 and E 226 only. Both are detected as sulphites under INS or E.
- [x] An absence claim printed straight after the list, such as "whey. No milk.", hid the last ingredient from the allergen check. Fixed in "Personal allergy check merged with Compare" below.
- [ ] "Multigrain atta" is not reported as wheat unless the label also names wheat.
- [ ] Have native Telugu and Hindi readers review the new result labels: Salt (ఉప్పు, नमक) and Sulphites (సల్ఫైట్‌లు, सल्फाइट).
- [ ] Have native Telugu and Hindi readers review these new names:

  | English | Telugu | Hindi |
  |---|---|---|
  | Salt | ఉప్పు | नमक, साधारण नमक |
  | Iodised salt | అయోడైజ్డ్ ఉప్పు, అయోడిన్ కలిపిన ఉప్పు | आयोडीन युक्त नमक, आयोडाइज़्ड नमक |
  | Black salt | నల్ల ఉప్పు | काला नमक |
  | Milk solids | పాల ఘనపదార్థాలు, పాల ఘనాలు | दुग्ध ठोस, दूध के ठोस पदार्थ |
  | Milk powder | పాల పొడి | दूध पाउडर, दुग्ध चूर्ण |
  | Whey powder | వే పొడి, వే పౌడర్ | व्हे पाउडर, मट्ठा पाउडर |
  | Butter | వెన్న | मक्खन |
  | Ghee | నెయ్యి | घी, देसी घी |
  | Cheese powder | చీజ్ పొడి, చీజ్ పౌడర్ | चीज़ पाउडर |
  | Edible vegetable oil | తినదగిన కూరగాయల నూనె, వంట నూనె | खाद्य वनस्पति तेल, वनस्पति तेल |
  | Palm oil | పామాయిల్, పామ్ ఆయిల్ | पाम तेल, ताड़ का तेल |
  | Palmolein | పామోలిన్, పామోలిన్ నూనె | पामोलीन, पामोलीन तेल |
  | Sunflower oil | పొద్దుతిరుగుడు నూనె | सूरजमुखी तेल, सूरजमुखी का तेल |
  | Groundnut oil | వేరుశెనగ నూనె | मूंगफली का तेल, मूँगफली का तेल, मूंगफली तेल |
  | Rice flour | బియ్యం పిండి, వరి పిండి | चावल का आटा |
  | Maize starch | మొక్కజొన్న పిండి, కార్న్ ఫ్లోర్ | मक्का स्टार्च, कॉर्न फ्लोर, कॉर्नफ्लोर |
  | Potato | బంగాళాదుంప, బంగాళాదుంపలు, ఆలుగడ్డ | आलू |
  | Peanuts | వేరుశెనగ, వేరుశెనగలు | मूंगफली, मूँगफली |
  | Cashew | జీడిపప్పు | काजू |
  | Almonds | బాదం, బాదం పప్పు | बादाम |
  | Cocoa solids | కోకో ఘనపదార్థాలు, కోకో పొడి | कोको ठोस, कोको पाउडर |
  | Liquid glucose | ద్రవ గ్లూకోజ్, గ్లూకోజ్ సిరప్ | तरल ग्लूकोज, ग्लूकोज सिरप |
  | Invert sugar | ఇన్వర్ట్ చక్కెర, ఇన్వర్ట్ షుగర్ | इन्वर्ट चीनी, इन्वर्ट शुगर |
  | Dextrose | డెక్స్ట్రోజ్, గ్లూకోజ్ | डेक्सट्रोज, ग्लूकोज |
  | Maltodextrin | మాల్టోడెక్స్ట్రిన్ | माल्टोडेक्सट्रिन |
  | Onion powder | ఉల్లిపాయ పొడి | प्याज पाउडर, प्याज़ पाउडर |
  | Garlic powder | వెల్లుల్లి పొడి | लहसुन पाउडर |
  | Red chilli powder | కారం పొడి, ఎర్ర మిరప పొడి | लाल मिर्च पाउडर, मिर्च पाउडर |
  | Spices and condiments | సుగంధ ద్రవ్యాలు మరియు మసాలాలు, మసాలా దినుసులు, సుగంధ ద్రవ్యాలు | मसाले और छौंक सामग्री, मसाले |
  | Nature identical flavouring substances | ప్రకృతి సమాన రుచి పదార్థాలు | प्रकृति समान स्वादकारक पदार्थ |
  | Added flavours | జోడించిన రుచులు, కలిపిన రుచులు | मिलाए गए स्वाद, अतिरिक्त स्वाद |
  | Ammonium hydrogen carbonate | అమ్మోనియం బైకార్బోనేట్, అమ్మోనియం హైడ్రోజన్ కార్బోనేట్ | अमोनियम बाइकार्बोनेट, अमोनियम हाइड्रोजन कार्बोनेट |
  | Disodium diphosphate | డైసోడియం డైఫాస్ఫేట్ | डाइसोडियम डाइफॉस्फेट |
  | Disodium 5'-guanylate | డైసోడియం గ్వానిలేట్ | डाइसोडियम ग्वानिलेट |
  | Disodium 5'-inosinate | డైసోడియం ఇనోసినేట్ | डाइसोडियम इनोसिनेट |
  | Silicon dioxide | సిలికాన్ డయాక్సైడ్ | सिलिकॉन डाइऑक्साइड |
  | Acetylated distarch adipate | ఎసిటైలేటెడ్ డైస్టార్చ్ అడిపేట్ | एसिटिलेटेड डाइस्टार्च एडिपेट |
  | Hydroxypropyl distarch phosphate | హైడ్రాక్సీప్రొపైల్ డైస్టార్చ్ ఫాస్ఫేట్ | हाइड्रॉक्सीप्रोपाइल डाइस्टार्च फॉस्फेट |
  | Sulphite ammonia caramel | సల్ఫైట్ అమ్మోనియా కారమెల్ | सल्फाइट अमोनिया कैरमेल |
  | Carotenes | కెరోటిన్లు, బీటా కెరోటిన్ | कैरोटीन, बीटा-कैरोटीन |
  | Paprika extract | పాప్రికా సారం, పాప్రికా ఒలియోరెసిన్ | पैप्रिका अर्क, पैप्रिका ओलियोरेसिन |
  | Sulphur dioxide | సల్ఫర్ డయాక్సైడ్ | सल्फर डाइऑक्साइड |
  | Sodium sulphite | సోడియం సల్ఫైట్ | सोडियम सल्फाइट |
  | Sodium hydrogen sulphite | సోడియం బైసల్ఫైట్ | सोडियम बाइसल्फाइट |
  | Sodium metabisulphite | సోడియం మెటాబైసల్ఫైట్ | सोडियम मेटाबाइसल्फाइट |
  | Potassium metabisulphite | పొటాషియం మెటాబైసల్ఫైట్ | पोटैशियम मेटाबाइसल्फाइट |
  | Potassium sulphite | పొటాషియం సల్ఫైట్ | पोटैशियम सल्फाइट |
  | Calcium sulphite | కాల్షియం సల్ఫైట్ | कैल्शियम सल्फाइट |
  | Calcium hydrogen sulphite | కాల్షియం బైసల్ఫైట్ | कैल्शियम बाइसल्फाइट |
  | Potassium hydrogen sulphite | పొటాషియం బైసల్ఫైట్ | पोटैशियम बाइसल्फाइट |

- [ ] Have native Telugu and Hindi readers review these new explanations:

  | English | Telugu | Hindi |
  |---|---|---|
  | Salt is used to season food. | ఉప్పును ఆహారానికి రుచి కోసం వాడతారు. | नमक का उपयोग खाने में स्वाद के लिए होता है। |
  | Salt contains sodium. Eating too much sodium can raise blood pressure. WHO recommends less than 5 g of salt a day for adults. | ఉప్పులో సోడియం ఉంటుంది. సోడియం ఎక్కువగా తీసుకుంటే రక్తపోటు పెరగవచ్చు. పెద్దలు రోజుకు 5 గ్రా కంటే తక్కువ ఉప్పు తీసుకోవాలని WHO సూచిస్తుంది. | नमक में सोडियम होता है। ज़्यादा सोडियम लेने से रक्तचाप बढ़ सकता है। WHO वयस्कों को दिन में 5 ग्राम से कम नमक लेने की सलाह देता है। |
  | Iodised salt is salt with added iodine. WHO names it as one way to avoid iodine deficiency. | అయోడిన్ కలిపిన ఉప్పు ఇది. అయోడిన్ లోపాన్ని నివారించే మార్గాల్లో ఇది ఒకటని WHO చెబుతోంది. | इस नमक में आयोडीन मिलाया जाता है। WHO इसे आयोडीन की कमी से बचने का एक तरीका बताता है। |
  | Black salt (kala namak) is a traditional type of salt. | నల్ల ఉప్పు ఒక సంప్రదాయ ఉప్పు రకం. | काला नमक एक पारंपरिक प्रकार का नमक है। |
  | Milk solids is a label name for ingredients that come only from milk. | పాల నుంచి మాత్రమే వచ్చే పదార్థాలకు లేబుల్‌పై వాడే పేరు పాల ఘనపదార్థాలు. | दुग्ध ठोस केवल दूध से बनी सामग्री के लिए लेबल पर इस्तेमाल होने वाला नाम है। |
  | Milk powder is milk with most of its water removed. | పాలలోని ఎక్కువ నీటిని తొలగిస్తే పాల పొడి వస్తుంది. | दूध का अधिकांश पानी निकालने पर दूध पाउडर बनता है। |
  | Whey powder is a milk product made by drying whey. | వేను ఎండబెట్టి తయారు చేసే పాల ఉత్పత్తి వే పొడి. | व्हे पाउडर, व्हे को सुखाकर बनाया गया दुग्ध उत्पाद है। |
  | Butter is a fatty food made from milk. | వెన్న పాలతో తయారయ్యే కొవ్వు పదార్థం. | मक्खन दूध से बना वसायुक्त खाद्य है। |
  | WHO lists butter, ghee and cheese among sources of saturated fat. It advises keeping saturated fat to 10% or less of daily energy. | సంతృప్త కొవ్వు మూలాల్లో వెన్న, నెయ్యి, చీజ్‌ను WHO పేర్కొంది. రోజువారీ శక్తిలో సంతృప్త కొవ్వు 10% మించకూడదని సూచిస్తుంది. | WHO मक्खन, घी और चीज़ को संतृप्त वसा के स्रोतों में गिनता है। वह संतृप्त वसा को दैनिक ऊर्जा के 10% या उससे कम रखने की सलाह देता है। |
  | Ghee is milk fat with almost all the water and other milk solids removed. | పాల కొవ్వు నుంచి దాదాపు మొత్తం నీటిని, ఇతర పాల ఘనపదార్థాలను తొలగిస్తే నెయ్యి వస్తుంది. | घी दूध की वसा है जिसमें से लगभग सारा पानी और अन्य दुग्ध ठोस निकाल दिए जाते हैं। |
  | Cheese powder is a dried cheese ingredient. | చీజ్ పొడి అనేది ఎండబెట్టిన చీజ్ పదార్థం. | चीज़ पाउडर सुखाए हुए चीज़ से बनी सामग्री है। |
  | This is a general name for edible oils from plants. FSSAI rules ask labels to name the specific oil. | మొక్కల నుంచి వచ్చే వంట నూనెలకు ఇది సాధారణ పేరు. ఏ నూనెనో లేబుల్‌పై తెలపాలని FSSAI నియమాలు కోరుతున్నాయి. | यह पौधों से मिलने वाले खाद्य तेलों का सामान्य नाम है। FSSAI के नियम लेबल पर खास तेल का नाम लिखने को कहते हैं। |
  | Palm oil comes from the fruit of the oil palm. | ఆయిల్ పామ్ పండు నుంచి పామాయిల్ వస్తుంది. | पाम तेल ऑयल पाम के फल से मिलता है। |
  | WHO lists palm oil among sources of saturated fat. It advises keeping saturated fat to 10% or less of daily energy. | సంతృప్త కొవ్వు మూలాల్లో పామాయిల్‌ను WHO పేర్కొంది. రోజువారీ శక్తిలో సంతృప్త కొవ్వు 10% మించకూడదని సూచిస్తుంది. | WHO पाम तेल को संतृप्त वसा के स्रोतों में गिनता है। वह संतृप्त वसा को दैनिक ऊर्जा के 10% या उससे कम रखने की सलाह देता है। |
  | Palmolein is the liquid part of palm oil. | పామాయిల్‌లోని ద్రవ భాగం పామోలిన్. | पामोलीन, पाम तेल का तरल भाग है। |
  | Sunflower oil comes from sunflower seeds. | పొద్దుతిరుగుడు గింజల నుంచి ఈ నూనె వస్తుంది. | सूरजमुखी का तेल सूरजमुखी के बीजों से मिलता है। |
  | WHO lists sunflower oil among oils that contain unsaturated fat. | అసంతృప్త కొవ్వు ఉండే నూనెల్లో పొద్దుతిరుగుడు నూనెను WHO పేర్కొంది. | WHO सूरजमुखी के तेल को असंतृप्त वसा वाले तेलों में गिनता है। |
  | Groundnut oil comes from groundnuts, also called peanuts. | వేరుశెనగల నుంచి వేరుశెనగ నూనె తీస్తారు. | मूंगफली का तेल मूंगफली से निकाला जाता है। |
  | Rice flour is rice ground into powder. | బియ్యాన్ని పొడి చేస్తే బియ్యం పిండి వస్తుంది. | चावल को पीसकर चावल का आटा बनता है। |
  | Maize starch, often sold as corn flour, is starch from maize. | మొక్కజొన్న నుంచి తీసే పిండి పదార్థం ఇది. దీన్ని తరచుగా కార్న్ ఫ్లోర్ పేరుతో అమ్ముతారు. | यह मक्का से मिलने वाला स्टार्च है, जो अक्सर कॉर्न फ्लोर नाम से बिकता है। |
  | Potato is a vegetable. | బంగాళాదుంప ఒక కూరగాయ. | आलू एक सब्ज़ी है। |
  | Peanuts are also called groundnuts. FSSAI lists them among foods known to cause allergy. | అలెర్జీ కలిగించే ఆహారాల జాబితాలో వేరుశెనగలను FSSAI చేర్చింది. | FSSAI मूंगफली को एलर्जी पैदा करने वाले खाद्य पदार्थों की सूची में रखता है। |
  | Cashew is a tree nut. FSSAI lists tree nuts among foods known to cause allergy. | జీడిపప్పు ఒక చెట్టు కాయ. అలెర్జీ కలిగించే ఆహారాల జాబితాలో చెట్టు కాయలను FSSAI చేర్చింది. | काजू पेड़ का मेवा है। FSSAI पेड़ के मेवों को एलर्जी पैदा करने वाले खाद्य पदार्थों की सूची में रखता है। |
  | Almond is a tree nut. FSSAI lists tree nuts among foods known to cause allergy. | బాదం ఒక చెట్టు కాయ. అలెర్జీ కలిగించే ఆహారాల జాబితాలో చెట్టు కాయలను FSSAI చేర్చింది. | बादाम पेड़ का मेवा है। FSSAI पेड़ के मेवों को एलर्जी पैदा करने वाले खाद्य पदार्थों की सूची में रखता है। |
  | Cocoa solids is a label name for cocoa beans, nibs, mass or powder. | కోకో గింజలు, ముక్కలు, మాస్ లేదా పొడికి లేబుల్‌పై వాడే పేరు కోకో ఘనపదార్థాలు. | कोको ठोस कोको बीन, निब, मास या पाउडर के लिए लेबल पर इस्तेमाल होने वाला नाम है। |
  | Liquid glucose is a sugar syrup that sweetens food. | ద్రవ గ్లూకోజ్ ఆహారానికి తీపినిచ్చే చక్కెర సిరప్. | तरल ग्लूकोज खाने को मीठा करने वाला शर्करा सिरप है। |
  | When this is added to food, it counts towards free sugars, which WHO advises limiting. | దీన్ని ఆహారంలో కలిపితే అది స్వేచ్ఛా చక్కెరల్లోకి వస్తుంది. వాటిని పరిమితం చేయాలని WHO సూచిస్తుంది. | इसे खाने में मिलाने पर यह मुक्त शर्करा में गिना जाता है, जिसे WHO सीमित रखने की सलाह देता है। |
  | Invert sugar is a sugar ingredient that sweetens food. | ఇన్వర్ట్ చక్కెర ఆహారానికి తీపినిచ్చే చక్కెర పదార్థం. | इन्वर्ट चीनी खाने को मीठा करने वाली शर्करा सामग्री है। |
  | Dextrose is another name for glucose, a sugar with a sweet taste. | డెక్స్ట్రోజ్ అనేది గ్లూకోజ్‌కు మరో పేరు. ఇది తియ్యని చక్కెర. | डेक्सट्रोज ग्लूकोज का दूसरा नाम है। यह मीठे स्वाद वाली शर्करा है। |
  | Maltodextrin can be made from wheat or another source. The name alone does not say which. | మాల్టోడెక్స్ట్రిన్‌ను గోధుమ లేదా మరో మూలం నుంచి తయారు చేయవచ్చు. ఏ మూలమో పేరుతో మాత్రమే తెలియదు. | माल्टोडेक्सट्रिन गेहूँ या किसी अन्य स्रोत से बन सकता है। केवल नाम से स्रोत पता नहीं चलता। |
  | Onion powder is dried onion used as a seasoning. | ఎండబెట్టిన ఉల్లిపాయతో చేసే ఈ పొడిని రుచి కోసం వాడతారు. | प्याज पाउडर सुखाया हुआ प्याज है, जो स्वाद के लिए इस्तेमाल होता है। |
  | Garlic powder is dried garlic used as a seasoning. | ఎండబెట్టిన వెల్లుల్లితో చేసే ఈ పొడిని రుచి కోసం వాడతారు. | लहसुन पाउडर सुखाया हुआ लहसुन है, जो स्वाद के लिए इस्तेमाल होता है। |
  | Red chilli powder is ground dried chillies used as a spice. | ఎండు మిరపకాయలను పొడి చేసి మసాలాగా వాడతారు. | लाल मिर्च पाउडर सूखी मिर्च को पीसकर बना मसाला है। |
  | This is a group name for spices and seasonings. It does not say which ones were used. | ఇది మసాలా దినుసులకు వాడే సమూహ పేరు. వేటిని వాడారో ఇది చెప్పదు. | यह मसालों का सामूहिक नाम है। इससे पता नहीं चलता कि कौन से मसाले डाले गए। |
  | This raising agent releases gas and helps baked foods rise. | ఈ పదార్థం వాయువును విడుదల చేసి, బేకింగ్ చేసే ఆహారం పొంగడానికి సహాయపడుతుంది. | यह पदार्थ गैस छोड़कर बेक किए जाने वाले खाने को फूलने में मदद करता है। |
  | JECFA did not set a numerical daily intake limit for this additive. | ఈ సంకలితానికి JECFA సంఖ్యాత్మక రోజువారీ మోతాదు పరిమితిని నిర్ణయించలేదు. | JECFA ने इस योजक के लिए संख्यात्मक दैनिक सेवन सीमा तय नहीं की। |
  | The designation concerns evaluated food uses and does not imply unrestricted consumption. | ఈ నిర్ణయం పరిశీలించిన ఆహార ఉపయోగాలకు సంబంధించినది. పరిమితి లేకుండా తీసుకోవచ్చని దీని అర్థం కాదు. | यह निष्कर्ष आकलित खाद्य उपयोगों के लिए है। इसका मतलब असीमित सेवन नहीं है। |
  | Disodium diphosphate helps baked foods rise and controls acidity. | డైసోడియం డైఫాస్ఫేట్ ఆహారం పొంగడానికి, ఆమ్లతను నియంత్రించడానికి సహాయపడుతుంది. | डाइसोडियम डाइफॉस्फेट खाने को फूलने और अम्लता नियंत्रित करने में मदद करता है। |
  | JECFA set one intake limit for phosphorus from all sources together. | అన్ని మూలాల నుంచి వచ్చే ఫాస్ఫరస్‌కు కలిపి JECFA ఒకే మోతాదు పరిమితిని నిర్ణయించింది. | JECFA ने सभी स्रोतों से मिलने वाले फॉस्फोरस के लिए मिलाकर एक सेवन सीमा तय की। |
  | This flavour enhancer makes savoury tastes stronger. | ఈ పదార్థం ఆహారంలోని రుచిని పెంచుతుంది. | यह पदार्थ खाने के नमकीन स्वाद को बढ़ाता है। |
  | Silicon dioxide stops powders from clumping. | పొడులు గడ్డకట్టకుండా సిలికాన్ డయాక్సైడ్ సహాయపడుతుంది. | सिलिकॉन डाइऑक्साइड पाउडर में गाँठ बनने से रोकता है। |
  | This modified starch thickens food and keeps its texture stable. | ఈ మార్పు చేసిన పిండి పదార్థం ఆహారాన్ని చిక్కగా చేసి దాని రూపం స్థిరంగా ఉండేలా చూస్తుంది. | यह संशोधित स्टार्च खाने को गाढ़ा करता है और उसकी बनावट स्थिर रखता है। |
  | Sulphite ammonia caramel is a brown food colour. | సల్ఫైట్ అమ్మోనియా కారమెల్ ఆహారానికి గోధుమ రంగును ఇస్తుంది. | सल्फाइट अमोनिया कैरमेल भूरा खाद्य रंग है। |
  | JECFA set a daily intake limit for this caramel colour in 1985. | ఈ కారమెల్ రంగుకు JECFA 1985లో రోజువారీ మోతాదు పరిమితిని నిర్ణయించింది. | JECFA ने 1985 में इस कैरमेल रंग के लिए दैनिक सेवन सीमा तय की। |
  | Carotenes give food a yellow to orange colour. | కెరోటిన్లు ఆహారానికి పసుపు నుంచి నారింజ రంగును ఇస్తాయి. | कैरोटीन खाने को पीला से नारंगी रंग देते हैं। |
  | JECFA withdrew its intake limit for beta-carotenes. In 2026 it could not say what its higher intake estimates mean for health. | బీటా కెరోటిన్లకు ఉన్న మోతాదు పరిమితిని JECFA ఉపసంహరించింది. పెరిగిన మోతాదు అంచనాలు ఆరోగ్యానికి ఏమి సూచిస్తాయో 2026లో చెప్పలేకపోయింది. | JECFA ने बीटा-कैरोटीन की सेवन सीमा वापस ले ली। 2026 में वह नहीं बता सका कि बढ़े हुए सेवन अनुमानों का स्वास्थ्य के लिए क्या अर्थ है। |
  | Paprika extract gives food an orange to red colour. | పాప్రికా సారం ఆహారానికి నారింజ నుంచి ఎరుపు రంగును ఇస్తుంది. | पैप्रिका अर्क खाने को नारंगी से लाल रंग देता है। |
  | In 2014 JECFA estimated that intake of paprika extract used as a colour was below its daily limit. | రంగుగా వాడే పాప్రికా సారం మోతాదు రోజువారీ పరిమితి కంటే తక్కువగా ఉందని JECFA 2014లో అంచనా వేసింది. | JECFA ने 2014 में अनुमान लगाया कि रंग के रूप में पैप्रिका अर्क का सेवन उसकी दैनिक सीमा से कम था। |
  | This sulphite helps food keep longer and slows colour changes. | ఈ సల్ఫైట్ ఆహారం ఎక్కువ కాలం నిల్వ ఉండటానికి, రంగు మారడాన్ని నెమ్మదించడానికి సహాయపడుతుంది. | यह सल्फाइट खाने को ज़्यादा समय तक टिकाने और उसका रंग बदलना धीमा करने में मदद करता है। |
  | In 2022 EFSA withdrew its intake limit for sulphites because there was not enough data. It raised some safety concerns for people who eat a lot of foods with sulphites. | తగిన సమాచారం లేనందున సల్ఫైట్ల మోతాదు పరిమితిని EFSA 2022లో ఉపసంహరించింది. సల్ఫైట్లు ఉన్న ఆహారాన్ని ఎక్కువగా తినేవారి విషయంలో కొన్ని భద్రతా ఆందోళనలను వ్యక్తం చేసింది. | पर्याप्त आँकड़े न होने के कारण EFSA ने 2022 में सल्फाइट की सेवन सीमा वापस ले ली। उसने सल्फाइट वाले खाद्य ज़्यादा खाने वालों के लिए कुछ सुरक्षा चिंताएँ बताईं। |
  | FSSAI lists sulphite among allergens that must be declared when a food has 10 mg/kg or more. | ఆహారంలో 10 mg/kg లేదా అంతకంటే ఎక్కువ సల్ఫైట్ ఉంటే దాన్ని అలెర్జీ కారకంగా ప్రకటించాలని FSSAI నియమాలు చెబుతున్నాయి. | FSSAI के अनुसार खाने में 10 mg/kg या उससे ज़्यादा सल्फाइट होने पर उसे एलर्जी कारक के रूप में घोषित करना ज़रूरी है। |
  | The ingredient list shows that a sulphite was used. It does not show how much is in the food. | సల్ఫైట్ వాడారని పదార్థాల జాబితా చూపిస్తుంది. ఆహారంలో ఎంత ఉందో చూపించదు. | सामग्री सूची बताती है कि सल्फाइट डाला गया। वह यह नहीं बताती कि खाने में कितना है। |
  | Lecithins help oil and water remain mixed. INS 322 alone does not say which food they come from. | లెసిథిన్లు నూనె, నీరు కలిసేలా ఉంచటానికి సహాయపడతాయి. అవి ఏ ఆహారం నుంచి వచ్చాయో INS 322 మాత్రమే చెప్పదు. | लेसिथिन तेल और पानी को मिला हुआ रखने में मदद करते हैं। केवल INS 322 से पता नहीं चलता कि वे किस खाद्य से आए हैं। |
  | EFSA found no safety concern above one year of age at the exposure it assessed for reported food-additive uses. | నివేదించిన ఉపయోగాలకు పరిశీలించిన మోతాదుల్లో ఒక సంవత్సరం పైబడినవారికి భద్రతాపరమైన ఆందోళన కనిపించలేదని EFSA తెలిపింది. | EFSA को बताए गए खाद्य योजक उपयोगों के आकलित सेवन पर एक वर्ष से अधिक उम्र वालों में सुरक्षा संबंधी चिंता नहीं मिली। |

### Personal allergy check merged with Compare (18 December 2026)

- [x] Merged the latest `main` into `feature/personal-check`. The result order is now "For you", Compare (if used), Choose wisely, then the overview.
- [x] Added Sulphites to "My allergies". It matches printed sulphite statements, sulphite names and INS/E 220 to 228.
- [x] Fixed missed matches on labels with no printed allergen statement. The service marks that section "unavailable" but still returns ingredient evidence, which the panel ignored. "Sugar, whey" now shows a possible milk match.
- [x] A free-from claim after the ingredient list no longer hides the last ingredient. The parser treats the claim as a separator and keeps anything printed after it.
- [x] If nothing matches but the label has a free-from claim, the panel says the check is uncertain. It never says "No match found" in that case. This includes wording the service cannot classify, such as "Contains no milk" or "Dairy-free".
- [x] "Groundnut" and "groundnuts" in a printed statement now count as peanut.
- [x] The AI service suite passed 707 tests and the frontend suite passed 47. `npm run build` passed. No dependency or database changes.
- [ ] The free-from word search is wide on purpose, so "No added sugar" also makes the result uncertain when nothing matches.
- [ ] Have native Telugu and Hindi readers review the new "uncertain" sentence, and check the grammar of the "For you" sentences with plural names such as Sulphites:

  | English | Telugu | Hindi |
  | --- | --- | --- |
  | This check is uncertain, because the label has a “free from” claim. Check the label. | లేబుల్‌పై “ఇది లేదు” అనే ప్రకటన ఉంది, అందుకే ఈ తనిఖీ కచ్చితం కాదు. లేబుల్‌ను చూడండి. | लेबल पर “यह नहीं है” जैसा दावा है, इसलिए यह जाँच पक्की नहीं है। लेबल जाँचें। |

### Visual refresh (18 December 2026)

- [x] Added a warm green, orange and turmeric theme, softer cards and five hand-drawn inline SVG illustrations. Text, routes, API calls, thresholds and dependencies are unchanged.
- [x] Added a hero scan line, drifting illustrations, card lift, a scan line over photos being read, staged result sections, level meters, a count-up, one allergy-panel pulse, button press and page fade.
- [x] All CSS motion uses only transform and opacity and sits behind one check in `index.css`. Assisted mode and reduced motion show the final state at once. The allergy panel never waits for an animation.
- [x] Meters show Low, Medium or High as one, two or three parts, not grams. Missing and unclear levels have no meter.
- [x] Passed 52 frontend tests and the production build. Checked 200 screen states in desktop Chrome at 390 px and 1366 px in three languages, in normal, assisted and reduced-motion modes. None overflowed. The lowest measured text contrast was 5.33:1.
- [ ] Those checks used saved output from the Python analyzer and a stand-in for photo reading. Check the screens with all three services running, on a real phone and in other browsers.

### Recognised ingredient names (18 December 2026)

- [x] Added 5,823 ingredient and additive names from the Open Food Facts taxonomies as a 0.59 MB offline file under ODbL, with a build script. Credit appears in the footer, the README and beside recognised ingredients.
- [x] Matching order is the checked catalog, Open Food Facts, one close spelling, then unknown. Descriptors such as "refined" and "iodised" are ignored. INS and E numbers match in several formats. A bare number counts only alone in the list or after an additive class.
- [x] Recognised names show a category or additive class and "No checked health information yet." Health text is attached only to the checked catalog.
- [x] Open Food Facts allergen tags feed the ingredient-name evidence. Close spellings never do. They make the allergy panel say that some names are unclear.
- [x] Added celery, lupin and molluscs to "My allergies". Printed statements naming these or crustaceans are now read. Crustacean statements were missed before.
- [x] Counts show explained, recognised, to check and unknown. On the three reference labels, explained and recognised names rose from 5 of 6, 1 of 5 and 6 of 8 to 6 of 6, 3 of 5 (2 more to check) and 8 of 8.
- [x] Added reviewed rules for malt and oats, which Open Food Facts does not tag. Malt, malt extract, malt syrup and malt flour report gluten (FDA). Barley malt reports barley, and oat products report oats. The gluten choice covers both. "Malt (ragi)" is not flagged.
- [x] Asafoetida (hing) reports possible wheat and always asks for a check, because FSSAI allows compounded asafoetida to contain cereal flour.
- [x] Added Indian label names as aliases of existing records, with no new records or health text. Catalog 1.3.1: jeera, haldi, kali mirch, kaju, badam, mungphali. Open Food Facts file: dhaniya, mirchi, saunf, methi, kasuri methi, til, dehydrated vegetables.
- [ ] Only 372 source ingredients have Hindi names and 202 have Telugu. Some common Indian names, such as moth bean flour, are still unknown.
- [ ] Have Telugu and Hindi readers check the new strings, and test real packets with all services running.

### US nutrition panels and empty photo results (18 December 2026)

- [x] The "Check the text" step says when photo text has no ingredient list or nutrition rows. The text can still be analysed.
- [x] The nutrition parser reads US Nutrition Facts panels: two columns separated only by spaces, % daily values, "1 cup (255g)" and calories without a unit. These rows were rejected before.
- [x] "Choose wisely" and compare use values per 100 g or 100 mL calculated from per-serving values, marked "Calculated from per serving". This needs one printed serving weight or volume, and no printed values per 100. The per-container column is never used.
- [x] A calculated value is called low only when its rounding range stays low. Compare names a winner only when the ranges do not overlap.
- [ ] Have Telugu and Hindi readers check the two new messages, and repeat the test with the original photo.

### Sideways and coloured label photos (18 December 2026)

- [x] The photo reader picks the colour channel with the strongest text contrast, stretches it and inverts light text. It levels uneven light and softens grainy photos.
- [x] It tries four directions on a small copy, first in English and then in the other allowed languages, and turns the photo only for a clear winner. If no direction is clear, it repeats this at full size.
- [x] In "auto" it reads English first and compares that with a three-language reading. Telugu or Hindi text is kept only when the reader is sure of it and it is clearly better, or clearly adds text.
- [x] Mostly-junk text is returned as empty with the quality issue `unreadable`. The app then shows "Could not read the label clearly".
- [x] Plain borders are trimmed and small print is enlarged within the existing limits of 1,048,576 pixels and 2048 pixels a side. All passes share the existing 15 second limit.
- [x] The label photo step has rotate left and rotate right buttons in English, Telugu and Hindi.
- [x] NumPy is now a runtime requirement in `ai-service/requirements.txt`.
- [ ] Test with the original red carton and more real packets. The measured results come from generated labels and one real photo, so no accuracy figure is claimed.
- [ ] Have Telugu and Hindi readers check the new strings.

### Misread nutrition rows (18 December 2026)

- [x] Nutrition row names may have lost spaces, a leading dash or bar, and one or two wrong letters. Short names must match exactly.
- [x] A value without a unit that ends in 9 after a decimal digit, such as 14.89, is read as 14.8 g and marked "Check this number".
- [x] Sodium above 200 mg per 100 mL is kept as read and marked "Check this number on the pack". Lost decimals are never guessed.
- [x] "Choose wisely" marks every rating built on a flagged number. The rating itself does not change.
- [ ] The sodium check needs a printed "per 100 ml" heading in the photo text.

### Labels without headings (18 December 2026)

- [x] Nutrition rows are found without a heading and are never listed as ingredients. Without a printed basis, the app shows the values and asks the user to check whether they are per 100 g or 100 ml.
- [x] Contact, address, licence, date, price and quantity lines are left out of the ingredient list, with or without an ingredients heading.
- [x] Without a heading, text on a packet counts as an ingredient list only if it has several items and at least one known ingredient. Otherwise the app asks for a close photo of the INGREDIENTS line.
- [ ] `tests/fixtures/carton_without_headings.json` is a stand-in. Replace it with the text read from the real carton photo.
- [ ] Have Telugu and Hindi readers check the three new strings.

### Barcode lookup (18 December 2026)

- [x] "Scan barcode" is the first option on the scan page. It reads EAN-13, EAN-8 and UPC-A from the camera or a photo in the browser, and the number can be typed.
- [x] The service asks Open Food Facts for the product, with a five second limit, and writes the record as label text for the existing analyzer. Up to 200 products stay in memory.
- [x] Values that cannot be right are left out and named on the result. Traces become "May contain". A missing allergen list is never shown as "none".
- [x] Five real records are saved in `ai-service/products/offline_products.json` and are used before the internet. Run `python scripts/save_offline_products.py <barcodes>` from `ai-service` to replace them.
- [x] Added `@zxing/browser` 0.2.1 and `@zxing/library` 0.23.0. `httpx` 0.28.1 is now a runtime requirement.
- [ ] Browsers open the camera only on `localhost` or HTTPS. Test a phone with `adb reverse` or an HTTPS address, and test real packets.
- [ ] Have Telugu and Hindi readers check the new barcode strings.

### Voice navigation, Phase 1 (19 December 2026)

- [x] A push-to-talk button is on every screen after the first language choice. It shows its state in words and works with a mouse, touch, Enter and Space.
- [x] The first press explains the microphone, and says that the browser may send the voice to its maker. The browser asks for permission only after the user accepts.
- [x] Home, back, help, stop and repeat work in English, Telugu and Hindi. Back goes one step inside a screen first, keeps the mode and never leaves the app.
- [x] Continue, yes, no and the numbers one to four are understood. Yes, no and numbers answer an offered choice. No screen offers "continue" yet.
- [x] Questions about freshness, expiry dates and other foods get a plain answer about what FoodWise cannot do yet.
- [x] Two equally likely requests are offered as a choice and never guessed. Voices for another language are never used.
- [x] Checked in desktop Chrome with a fake microphone and fake voices, in all three languages, at 1280 px and 390 px.
- [ ] Test real speech in Chrome on an Android phone and on a computer, in all three languages. The phone needs HTTPS or `adb reverse`.
- [ ] Test with a screen reader. The reply is spoken and is also announced by the live region, so both may be heard together.
- [ ] Have Telugu and Hindi readers check the strings below, and the keyword lists in `intents.js` and `words.js` in `frontend/src/voice/`.
- [ ] Apply the "How much is too much?" patch before Phase 3.
- [ ] After the hackathon, consider a camera inside the app. Until then a label photo needs a tap.

### Voice navigation, Phase 2 (19 December 2026)

- [x] Voice opens the scan, typing, freshness and allergy screens in the current mode. Freshness opens with a plain statement that FoodWise cannot judge freshness yet.
- [x] If a packet is already open, a new scan request never replaces it without asking.
- [x] "Add peanut allergy" asks first and saves only after yes. A request to remove an allergy changes nothing and points to the list.
- [x] Voice changes the language, turns simple mode on or off, and sets the speech speed from 0.7 to 1.2. The speed is saved on the device.
- [x] An open question stays open when the answer was not understood. Yes and no are also buttons.
- [x] Checked in desktop Chrome with a fake microphone and fake voices.
- [ ] Real speech, screen reader and phone checks from Phase 1 are still open.

### How much is too much? (19 December 2026)

- [x] The result compares one packet with an adult's daily limit for added sugar, salt, saturated fat, trans fat, fat and energy. The limits are the FSSAI 2020 reference amounts in `frontend/src/dailyLimits.js`.
- [x] It says how many packets reach each limit, rounded down, and uses the amount the user entered, if any.
- [x] Total sugar is used only when added sugar is missing, and the panel says so. Missing and unclear values never get a percentage.
- [x] The bands at 20%, 50% and 100% are FoodWise display choices, not official figures.
- [ ] The original patch arrived without its strings, styles and tests. They were written again here, so compare them with the original.
- [x] Both FSSAI documents were opened on 19 December 2026, and both give these six limits. The second source is cited on `www.fssai.gov.in`, because its copy on `mail.fssai.gov.in` answered 404.
- [ ] Have Telugu and Hindi readers check the `limit…` strings in `textAnalysisLocales.js`.

### Voice navigation, Phase 3 (19 December 2026)

- [x] When a result is ready, voice asks whether to read it. It stays silent if voice was never used or the user is talking.
- [x] Voice reads a short result, then offers the details. It answers questions about sugar, added sugar, salt, fat, saturated fat, trans fat, energy, allergens and dates.
- [x] Spoken numbers, levels and allergen matches come from the helpers and strings that the screen uses. Unclear values are said to be unclear.
- [x] Saved allergies are read first. Every allergen answer ends with the notice that a missing match proves nothing.
- [x] The doctor note follows the first daily limit only.
- [x] Checked in desktop Chrome against the running local backend, with a fake microphone and fake voices.
- [x] "How many can I eat?" uses `dailyLimitShares` for every nutrient, with packets rounded down to a half.

### Voice navigation, Phase 4 (19 December 2026)

- [x] Voice opens the barcode camera. The camera reads the barcode by itself, so no press is needed.
- [x] A label photo still needs one press, because browsers open the phone camera or file picker only after a real press. Voice moves to the photo button and says the words on it.
- [x] Voice replaces or turns the last photo, reads the label and analyzes it, with the same handlers as the buttons.
- [x] Photo and camera messages that the screen already shows are also spoken. There are no "move closer" or "blurry" messages, because the app does not detect those.
- [x] Voice keeps one packet, starts the scan of the second, and reads the same verdicts as the comparison table. It never names a better packet.
- [x] Checked in desktop Chrome with a fake microphone, camera and voices: label photo, typed labels, comparison in English and Telugu, and the photo button at 390 px. The run had no page errors.
- [ ] Check a real barcode started by voice, and the whole flow with real speech on an Android phone and with a screen reader.


### Voice navigation, Phase 5 (19 December 2026)

- [x] After two tries in a row that were not understood, voice offers three or four likely actions for that screen as large numbered buttons. They can be pressed or spoken. An open question or list is offered again instead.
- [x] "Voice settings" is linked at the bottom of every page and opens by voice. It turns voice on or off, reads results without asking, sets the speed and plays an example. With voice off, nothing listens or speaks.
- [x] Accessibility pass on 84 views in desktop Chrome: seven screens, three languages, normal and simple mode, 1280 px and 390 px. A script checked text contrast, names, control height, page width, and keyboard reach and focus outline (English on every screen; Telugu and Hindi on fewer).
- [x] Fixed in that pass: source links were only 22 px tall, the open voice panel could cover the control with the focus, and high contrast themes hid the chosen language and the switch state. Escape now closes the panel from anywhere, and so does Tab onto a covered control.
- [ ] Check the high contrast rules on a real Windows high contrast theme.
- [ ] Test with a real screen reader, a real microphone and an Android phone.


All voice strings for review:

| Key | English | Telugu | Hindi |
|---|---|---|---|
| `title` | Voice help | వాయిస్ సహాయం | आवाज़ से मदद |
| `ready` | Press and speak | నొక్కి మాట్లాడండి | दबाकर बोलें |
| `listening` | Listening. Speak now | వింటున్నాను. ఇప్పుడు మాట్లాడండి | सुन रहे हैं। अब बोलें |
| `thinking` | One moment… | ఒక్క క్షణం… | एक पल… |
| `speaking` | Speaking. Press to talk | చెబుతున్నాను. మాట్లాడాలంటే నొక్కండి | बता रहे हैं। बोलने के लिए दबाएँ |
| `missed` | Didn’t catch that. Press and try again | అర్థం కాలేదు. నొక్కి మళ్లీ చెప్పండి | समझ नहीं आया। दबाकर फिर बोलें |
| `youSaid` | You said: {{text}} | మీరు అన్నది: {{text}} | आपने कहा: {{text}} |
| `close` | Close | మూసివేయండి | बंद करें |
| `explainTitle` | Use your voice | మీ గొంతుతో వాడండి | अपनी आवाज़ से इस्तेमाल करें |
| `explain` | FoodWise needs the microphone to hear you. It listens only after you press the button. | మీ మాట వినడానికి ఫుడ్‌వైజ్‌కు మైక్రోఫోన్ కావాలి. మీరు బటన్ నొక్కిన తర్వాత మాత్రమే వింటుంది. | आपकी बात सुनने के लिए फ़ूडवाइज़ को माइक्रोफ़ोन चाहिए। यह बटन दबाने के बाद ही सुनता है। |
| `explainPrivacy` | Your browser may send your voice to its maker to turn it into text. FoodWise does not store it. | మీ మాటను అక్షరాలుగా మార్చడానికి మీ బ్రౌజర్ దాన్ని తయారు చేసిన సంస్థకు పంపవచ్చు. ఫుడ్‌వైజ్ దాన్ని దాచుకోదు. | आपकी बात को अक्षरों में बदलने के लिए आपका ब्राउज़र उसे अपनी निर्माता कंपनी को भेज सकता है। फ़ूडवाइज़ उसे सहेजकर नहीं रखता। |
| `start` | Start speaking | మాట్లాడటం మొదలుపెట్టండి | बोलना शुरू करें |
| `notNow` | Not now | ఇప్పుడు వద్దు | अभी नहीं |
| `unsupported` | This browser cannot listen to speech. Please use the buttons on the screen. | ఈ బ్రౌజర్ మాటలను వినలేదు. దయచేసి తెరపై ఉన్న బటన్లను వాడండి. | यह ब्राउज़र आवाज़ नहीं सुन सकता। कृपया स्क्रीन के बटन इस्तेमाल करें। |
| `noVoice` | This device cannot speak this language. Replies will appear here as text. | ఈ పరికరం ఈ భాషలో మాట్లాడలేదు. సమాధానాలు ఇక్కడ అక్షరాలలో కనిపిస్తాయి. | यह डिवाइस इस भाषा में बोल नहीं सकता। जवाब यहाँ लिखे हुए दिखेंगे। |
| `silent` | I did not hear anything. Press the button and speak. | నాకు ఏమీ వినిపించలేదు. బటన్ నొక్కి మాట్లాడండి. | कुछ सुनाई नहीं दिया। बटन दबाकर बोलें। |
| `blocked` | The microphone is not available. Allow it in your browser settings, or use the buttons on the screen. | మైక్రోఫోన్ అందుబాటులో లేదు. బ్రౌజర్ సెట్టింగ్‌లలో అనుమతించండి లేదా తెరపై ఉన్న బటన్లను వాడండి. | माइक्रोफ़ोन उपलब्ध नहीं है। ब्राउज़र सेटिंग में अनुमति दें या स्क्रीन के बटन इस्तेमाल करें। |
| `offline` | Listening needs the internet. Check your connection, or use the buttons on the screen. | వినడానికి ఇంటర్నెట్ కావాలి. కనెక్షన్‌ను చూడండి లేదా తెరపై ఉన్న బటన్లను వాడండి. | सुनने के लिए इंटरनेट चाहिए। कनेक्शन जाँचें या स्क्रीन के बटन इस्तेमाल करें। |
| `language` | This browser cannot understand speech in this language. Please use the buttons on the screen. | ఈ బ్రౌజర్‌కు ఈ భాషలో మాటలు అర్థం కావు. దయచేసి తెరపై ఉన్న బటన్లను వాడండి. | यह ब्राउज़र इस भाषा में बोली गई बात नहीं समझता। कृपया स्क्रीन के बटन इस्तेमाल करें। |
| `failed` | Listening did not work. Press the button to try again. | వినడం కుదరలేదు. మళ్లీ ప్రయత్నించడానికి బటన్ నొక్కండి. | सुनना नहीं हो सका। फिर कोशिश करने के लिए बटन दबाएँ। |
| `notCaught` | I did not understand. Please say it another way, or ask “what can I say”. | నాకు అర్థం కాలేదు. మరోలా చెప్పండి, లేదా “నేను ఏమి చెప్పగలను” అని అడగండి. | समझ नहीं आया। दूसरे तरीके से कहें, या पूछें “मैं क्या बोल सकता हूँ”। |
| `choose` | Say {{list}}. | {{list}} అని చెప్పండి. | {{list}} बोलें। |
| `whichOne` | Which one do you mean? Press a number, or say it. | మీకు ఏది కావాలి? ఒక అంకెను నొక్కండి లేదా చెప్పండి. | आपको क्या चाहिए? कोई नंबर दबाएँ या बोलें। |
| `choice1` | one for “{{name}}” | “{{name}}” కోసం ఒకటి | “{{name}}” के लिए एक |
| `choice2` | two for “{{name}}” | “{{name}}” కోసం రెండు | “{{name}}” के लिए दो |
| `choice3` | three for “{{name}}” | “{{name}}” కోసం మూడు | “{{name}}” के लिए तीन |
| `choice4` | four for “{{name}}” | “{{name}}” కోసం నాలుగు | “{{name}}” के लिए चार |
| `help` | You can say: {{list}}. | మీరు ఇలా చెప్పవచ్చు: {{list}}. | आप यह बोल सकते हैं: {{list}}। |
| `openedHome` | This is the home page. | ఇది హోమ్ పేజీ. | यह होम पेज है। |
| `alreadyHome` | You are already on the home page. | మీరు ఇప్పటికే హోమ్ పేజీలో ఉన్నారు. | आप पहले से होम पेज पर हैं। |
| `wentBack` | I went back one step. | ఒక అడుగు వెనక్కి వెళ్లాను. | एक कदम पीछे आ गए। |
| `continuing` | Going to the next step. | తర్వాతి దశకు వెళ్తున్నాను. | अगले चरण पर जा रहे हैं। |
| `nothingToRepeat` | There is nothing to repeat yet. | మళ్లీ చెప్పడానికి ఇంకా ఏమీ లేదు. | दोहराने के लिए अभी कुछ नहीं है। |
| `notHere` | That does not work on this screen. Ask “what can I say” for help. | ఈ తెరపై అది పనిచేయదు. సహాయం కోసం “నేను ఏమి చెప్పగలను” అని అడగండి. | यह इस स्क्रीन पर काम नहीं करता। मदद के लिए पूछें “मैं क्या बोल सकता हूँ”। |
| `noQuestion` | There is no question to answer right now. | ఇప్పుడు సమాధానం చెప్పాల్సిన ప్రశ్న ఏదీ లేదు. | अभी जवाब देने के लिए कोई सवाल नहीं है। |
| `okay` | Okay. | సరే. | ठीक है। |
| `yes` | Yes | అవును | हाँ |
| `no` | No | వద్దు | नहीं |
| `openedScan` | This is the label scan page. For a label photo, press “{{photos}}”. Shall I open the camera for the barcode? | ఇది లేబుల్ స్కాన్ పేజీ. లేబుల్ ఫోటో కోసం “{{photos}}” నొక్కండి. బార్‌కోడ్ కోసం కెమెరా తెరవాలా? | यह लेबल स्कैन करने का पेज है। लेबल की फ़ोटो के लिए “{{photos}}” दबाएँ। क्या बारकोड के लिए कैमरा खोलें? |
| `pressPhoto` | A photo needs one press. Press “{{photos}}”. | ఫోటో కోసం ఒకసారి నొక్కాలి. “{{photos}}” నొక్కండి. | फ़ोटो के लिए एक बार दबाना होगा। “{{photos}}” दबाएँ। |
| `photosFull` | There is no room for more photos. Say “take another photo” to replace the last one, or “continue”. | ఇంకా ఫోటోలు చేర్చలేరు. చివరిది మార్చడానికి “మరో ఫోటో తీయి”, ముందుకు వెళ్లడానికి “కొనసాగించు” అని చెప్పండి. | और फ़ोटो नहीं जोड़ी जा सकतीं। आखिरी फ़ोटो बदलने के लिए “दूसरी फ़ोटो लो”, आगे जाने के लिए “आगे बढ़ो” बोलें। |
| `photoRemoved` | I removed the last photo. Press “{{photos}}” to add a new one. | చివరి ఫోటోను తీసివేశాను. కొత్తది చేర్చడానికి “{{photos}}” నొక్కండి. | आखिरी फ़ोटो हटा दी गई। नई फ़ोटो के लिए “{{photos}}” दबाएँ। |
| `photoAdded` | Photo added. Say “continue”, or add another photo. | ఫోటో చేర్చాం. “కొనసాగించు” అని చెప్పండి, లేదా మరో ఫోటో చేర్చండి. | फ़ोटो जुड़ गई। “आगे बढ़ो” बोलें, या एक और फ़ोटो जोड़ें। |
| `noPhoto` | There is no photo yet. Say “take a photo” to find the button. | ఇంకా ఫోటో లేదు. బటన్ కోసం “ఫోటో తీయి” అని చెప్పండి. | अभी कोई फ़ोटो नहीं है। बटन के लिए “फ़ोटो लो” बोलें। |
| `rotated` | I turned the last photo. | చివరి ఫోటోను తిప్పాను. | आखिरी फ़ोटो घुमा दी गई। |
| `backToPhotos` | You are back at the photos. Say “take a photo” to add a clearer one. | మళ్లీ ఫోటోల దగ్గరికి వచ్చారు. స్పష్టమైన ఫోటో కోసం “ఫోటో తీయి” అని చెప్పండి. | आप फ़ोटो वाले चरण पर वापस आ गए। साफ़ फ़ोटो के लिए “फ़ोटो लो” बोलें। |
| `labelRead` | I read the label. Check the words with your packet, then say “continue”. | లేబుల్ చదివాను. మాటలను ప్యాకెట్‌తో సరిచూసి, “కొనసాగించు” అని చెప్పండి. | लेबल पढ़ लिया गया। शब्द पैकेट से मिलाएँ, फिर “आगे बढ़ो” बोलें। |
| `compareStarted` | I kept this packet. Now add the second one. Shall I open the camera for its barcode? | ఈ ప్యాకెట్‌ను గుర్తుంచుకున్నాను. ఇప్పుడు రెండోది చేర్చండి. దాని బార్‌కోడ్ కోసం కెమెరా తెరవాలా? | यह पैकेट रख लिया गया है। अब दूसरा जोड़ें। क्या उसके बारकोड के लिए कैमरा खोलें? |
| `compareFirst` | To compare, scan one packet first. When its result opens, say “compare”. Shall I start a scan? | పోల్చడానికి ముందు ఒక ప్యాకెట్‌ను స్కాన్ చేయండి. ఫలితం వచ్చాక “పోల్చు” అని చెప్పండి. స్కాన్ మొదలుపెట్టాలా? | तुलना के लिए पहले एक पैकेट स्कैन करें। परिणाम खुलने पर “तुलना करो” बोलें। क्या स्कैन शुरू करें? |
| `openedType` | Type the words printed on the packet, then press “{{analyze}}”. | ప్యాకెట్‌పై ఉన్న మాటలను టైప్ చేసి, “{{analyze}}” నొక్కండి. | पैकेट पर छपे शब्द टाइप करें, फिर “{{analyze}}” दबाएँ। |
| `packetOpen` | A packet is already open. Say “go back” to change it, or “go home” to start again. | ఒక ప్యాకెట్ ఇప్పటికే తెరిచి ఉంది. మార్చడానికి “వెనక్కి వెళ్లు”, మళ్లీ మొదలుపెట్టడానికి “హోమ్‌కు వెళ్లు” అని చెప్పండి. | एक पैकेट पहले से खुला है। बदलने के लिए “पीछे जाओ”, नए सिरे से शुरू करने के लिए “होम पर जाओ” बोलें। |
| `openedAllergies` | This is your allergy list. Press a food to add or remove it, or say “add milk allergy”. | ఇది మీ అలెర్జీల జాబితా. చేర్చడానికి లేదా తీసివేయడానికి ఆహారాన్ని నొక్కండి, లేదా “పాల అలెర్జీ చేర్చు” అని చెప్పండి. | यह आपकी एलर्जी की सूची है। जोड़ने या हटाने के लिए चीज़ को दबाएँ, या “दूध की एलर्जी जोड़ो” बोलें। |
| `confirmAllergies` | Add this to your allergies: {{list}}? Say yes or no. | మీ అలెర్జీలలో వీటిని చేర్చాలా: {{list}}? అవును లేదా వద్దు అని చెప్పండి. | क्या इसे आपकी एलर्जी में जोड़ें: {{list}}? हाँ या नहीं बोलें। |
| `savedAllergies` | Saved: {{list}}. Always check the packet too. | సేవ్ అయింది: {{list}}. ప్యాకెట్‌ను కూడా ఎప్పుడూ చూడండి. | सेव हो गया: {{list}}। पैकेट भी हमेशा जाँचें। |
| `chooseLanguage` | Which language would you like? | మీకు ఏ భాష కావాలి? | आपको कौन-सी भाषा चाहिए? |
| `language_en` | English | ఇంగ్లీష్ | अंग्रेज़ी |
| `language_te` | Telugu | తెలుగు | तेलुगु |
| `language_hi` | Hindi | హిందీ | हिंदी |
| `languageChanged` | FoodWise is now in English. | ఇప్పుడు ఫుడ్‌వైజ్ తెలుగులో ఉంది. | फ़ूडवाइज़ अब हिंदी में है। |
| `assistedOn` | Simple mode is on. Text and buttons are larger. | సులభ విధానం ఆన్‌లో ఉంది. అక్షరాలు, బటన్లు పెద్దవిగా ఉన్నాయి. | आसान मोड चालू है। अक्षर और बटन बड़े हैं। |
| `assistedOff` | Simple mode is off. | సులభ విధానం ఆఫ్‌లో ఉంది. | आसान मोड बंद है। |
| `speedSlower` | I will speak more slowly. | ఇకపై నెమ్మదిగా మాట్లాడతాను. | अब धीरे बोला जाएगा। |
| `speedFaster` | I will speak faster. | ఇకపై వేగంగా మాట్లాడతాను. | अब तेज़ बोला जाएगा। |
| `speedNormal` | I will speak at normal speed. | ఇకపై సాధారణ వేగంతో మాట్లాడతాను. | अब सामान्य गति से बोला जाएगा। |
| `speedSlowest` | This is the slowest speed. | ఇదే అతి నెమ్మది వేగం. | यह सबसे धीमी गति है। |
| `speedFastest` | This is the fastest speed. | ఇదే అతి ఎక్కువ వేగం. | यह सबसे तेज़ गति है। |
| `datesFromLabel` | FoodWise checks packaged food labels. Scan the packet to read its dates. | ఫుడ్‌వైజ్ ప్యాకెట్ ఆహార లేబుళ్లను మాత్రమే చూస్తుంది. తేదీలను చదవడానికి ప్యాకెట్‌ను స్కాన్ చేయండి. | फ़ूडवाइज़ पैकेट वाले खाने के लेबल जाँचता है। तारीखें पढ़ने के लिए पैकेट स्कैन करें। |
| `noResult` | There is no food result open. Would you like to scan a packet? | ఆహార ఫలితం ఏదీ తెరిచి లేదు. ప్యాకెట్‌ను స్కాన్ చేయాలనుకుంటున్నారా? | अभी कोई परिणाम खुला नहीं है। क्या आप पैकेट स्कैन करना चाहेंगे? |
| `notReady` | The result is not ready yet. Check the words, then press “{{analyze}}”. | ఫలితం ఇంకా సిద్ధం కాలేదు. మాటలను సరిచూసి, “{{analyze}}” నొక్కండి. | परिणाम अभी तैयार नहीं है। शब्द जाँचें, फिर “{{analyze}}” दबाएँ। |
| `askMore` | Would you like to hear more? | ఇంకా వివరంగా వినాలనుకుంటున్నారా? | क्या आप और सुनना चाहेंगे? |
| `askCompare` | Would you like to hear how the two packets compare? | రెండు ప్యాకెట్ల పోలిక వినాలనుకుంటున్నారా? | क्या आप दोनों पैकेट की तुलना सुनना चाहेंगे? |
| `askDetails` | Would you like to hear the details? | వివరాలు వినాలనుకుంటున్నారా? | क्या आप विवरण सुनना चाहेंगे? |
| `unclear` | The packet does not make this clear: {{list}}. | ప్యాకెట్‌పై ఇది స్పష్టంగా లేదు: {{list}}. | पैकेट पर यह साफ़ नहीं है: {{list}}। |
| `notClear` | {{name}}: the packet does not make the amount clear. | {{name}}: ఎంత ఉందో ప్యాకెట్‌పై స్పష్టంగా లేదు. | {{name}}: मात्रा पैकेट पर साफ़ नहीं है। |
| `packetTotal` | {{name}} in the whole packet: about {{amount}}. | మొత్తం ప్యాకెట్‌లో {{name}}: సుమారు {{amount}}. | पूरे पैकेट में {{name}}: लगभग {{amount}}। |
| `printed` | {{name}}, {{basis}}: {{amount}}. | {{name}}, {{basis}}: {{amount}}. | {{name}}, {{basis}}: {{amount}}। |
| `between` | {{low}} to {{high}} | {{low}} నుండి {{high}} వరకు | {{low}} से {{high}} तक |
| `atMost` | {{amount}} or less | {{amount}} లేదా అంతకంటే తక్కువ | {{amount}} या उससे कम |
| `atLeast` | {{amount}} or more | {{amount}} లేదా అంతకంటే ఎక్కువ | {{amount}} या उससे ज़्यादा |
| `level` | {{name}} is {{level}}, {{basis}}. | {{name}}: {{level}}, {{basis}}. | {{name}}: {{level}}, {{basis}}। |
| `line` | {{name}}: {{value}}. | {{name}}: {{value}}. | {{name}}: {{value}}। |
| `dateLine` | {{name}}: {{date}}. | {{name}}: {{date}}. | {{name}}: {{date}}। |
| `noDate` | No end date was found on the label. Check the packet. | లేబుల్‌పై చివరి తేదీ కనిపించలేదు. ప్యాకెట్‌ను చూడండి. | लेबल पर अंतिम तारीख नहीं मिली। पैकेट देखें। |
| `declared` | The label says it contains {{list}}. | ఇందులో ఇవి ఉన్నాయని లేబుల్ చెబుతోంది: {{list}}. | लेबल के अनुसार इसमें ये हैं: {{list}}। |
| `askedNoMatch` | I did not find {{list}} on this label. That does not mean the food is free of it. | ఈ లేబుల్‌పై {{list}} కనిపించలేదు. అంటే ఆహారంలో అది లేదని అర్థం కాదు. | इस लेबल पर {{list}} नहीं मिला। इसका मतलब यह नहीं कि खाने में वह नहीं है। |
| `askedNotChecked` | The allergen check did not finish for this label. | ఈ లేబుల్‌కు అలెర్జీ తనిఖీ పూర్తి కాలేదు. | इस लेबल की एलर्जी जाँच पूरी नहीं हुई। |
| `limitLine` | An adult reaches the daily limit for {{name}} with about {{packets}}. | సుమారు {{packets}} తింటే పెద్దవారి రోజువారీ పరిమితి చేరుతుంది: {{name}}. | लगभग {{packets}} खाने पर वयस्क की दैनिक सीमा पूरी हो जाती है: {{name}}। |
| `share` | One packet has {{percent}}% of the daily limit for {{name}}. | {{name}}: ఒక ప్యాకెట్ రోజువారీ పరిమితిలో {{percent}}%. | {{name}}: एक पैकेट दैनिक सीमा का {{percent}}% है। |
| `packets_one` | {{count}} packet | {{count}} ప్యాకెట్ | {{count}} पैकेट |
| `packets_other` | {{count}} packets | {{count}} ప్యాకెట్లు | {{count}} पैकेट |
| `half1` | 1 and a half packets | ఒకటిన్నర ప్యాకెట్లు | डेढ़ पैकेट |
| `half2` | 2 and a half packets | రెండున్నర ప్యాకెట్లు | ढाई पैकेट |
| `half3` | 3 and a half packets | మూడున్నర ప్యాకెట్లు | साढ़े तीन पैकेट |
| `half4` | 4 and a half packets | నాలుగున్నర ప్యాకెట్లు | साढ़े चार पैकेट |
| `half5` | 5 and a half packets | ఐదున్నర ప్యాకెట్లు | साढ़े पाँच पैकेट |
| `half6` | 6 and a half packets | ఆరున్నర ప్యాకెట్లు | साढ़े छह पैकेट |
| `half7` | 7 and a half packets | ఏడున్నర ప్యాకెట్లు | साढ़े सात पैकेट |
| `half8` | 8 and a half packets | ఎనిమిదిన్నర ప్యాకెట్లు | साढ़े आठ पैकेट |
| `half9` | 9 and a half packets | తొమ్మిదిన్నర ప్యాకెట్లు | साढ़े नौ पैकेट |
| `limitNote` | The limit is for an average adult. Ask your doctor what is right for you. | ఈ పరిమితి సగటు పెద్దవారి కోసం. మీకు ఎంత సరైనదో మీ వైద్యుడిని అడగండి. | यह सीमा औसत वयस्क के लिए है। आपके लिए क्या सही है, यह अपने डॉक्टर से पूछें। |
| `alternativesLimit` | FoodWise cannot suggest other foods yet. After you see a result, you can compare it with another packet. | వేరే ఆహారాలను ఫుడ్‌వైజ్ ప్రస్తుతం సూచించలేకపోతోంది. ఫలితం వచ్చిన తర్వాత దాన్ని మరో ప్యాకెట్‌తో పోల్చవచ్చు. | फ़ूडवाइज़ अभी दूसरे खाने नहीं सुझा सकता। परिणाम आने के बाद आप उसकी तुलना दूसरे पैकेट से कर सकते हैं। |
| `alternativesCompare` | FoodWise cannot suggest other foods yet. Would you like to compare this with another packet? | వేరే ఆహారాలను ఫుడ్‌వైజ్ ప్రస్తుతం సూచించలేకపోతోంది. దీన్ని మరో ప్యాకెట్‌తో పోల్చాలనుకుంటున్నారా? | फ़ूडवाइज़ अभी दूसरे खाने नहीं सुझा सकता। क्या आप इसकी तुलना दूसरे पैकेट से करना चाहेंगे? |
| `stuck` | Let me help you choose. Press a number, or say it. | నేను సహాయం చేస్తాను. ఒక అంకెను నొక్కండి లేదా చెప్పండి. | चलिए, चुनने में मदद करते हैं। कोई नंबर दबाएँ या बोलें। |
| `pressAnswer` | I did not understand. Press yes or no on the screen. | నాకు అర్థం కాలేదు. తెరపై అవును లేదా వద్దు నొక్కండి. | समझ नहीं आया। स्क्रीन पर हाँ या नहीं दबाएँ। |
| `openedSettings` | These are the voice settings. | ఇవి వాయిస్ సెట్టింగ్‌లు. | ये आवाज़ की सेटिंग हैं। |
| `settings` | Voice settings | వాయిస్ సెట్టింగ్‌లు | आवाज़ की सेटिंग |
| `settingsIntro` | Choose how FoodWise speaks and listens. Your choices stay on this device. | ఫుడ్‌వైజ్ ఎలా మాట్లాడాలో, ఎలా వినాలో ఎంచుకోండి. మీ ఎంపికలు ఈ పరికరంలోనే ఉంటాయి. | चुनें कि फ़ूडवाइज़ कैसे बोले और सुने। आपकी पसंद इसी डिवाइस पर रहती है। |
| `on` | On | ఆన్ | चालू |
| `off` | Off | ఆఫ్ | बंद |
| `settingVoice` | Voice help | వాయిస్ సహాయం | आवाज़ से मदद |
| `settingVoiceHelp` | Shows the voice button. When this is off, FoodWise does not listen or speak. | వాయిస్ బటన్‌ను చూపిస్తుంది. ఇది ఆఫ్‌లో ఉంటే ఫుడ్‌వైజ్ వినదు, మాట్లాడదు. | आवाज़ का बटन दिखाता है। यह बंद होने पर फ़ूडवाइज़ न सुनता है, न बोलता है। |
| `settingAuto` | Read results aloud | ఫలితాలను చదివి వినిపించు | परिणाम पढ़कर सुनाएँ |
| `settingAutoHelp` | Reads the whole result when it opens. When this is off, only the main answer is read. | ఫలితం రాగానే మొత్తం చదువుతుంది. ఇది ఆఫ్‌లో ఉంటే ముఖ్యమైన సమాధానం మాత్రమే చదువుతుంది. | परिणाम खुलते ही पूरा पढ़ता है। यह बंद होने पर केवल मुख्य जवाब पढ़ा जाता है। |
| `settingSpeed` | Speaking speed | మాట్లాడే వేగం | बोलने की गति |
| `speed1` | Very slow | చాలా నెమ్మది | बहुत धीमी |
| `speed2` | Slow | నెమ్మది | धीमी |
| `speed3` | Normal | సాధారణం | सामान्य |
| `speed4` | Fast | వేగం | तेज़ |
| `hearExample` | Hear an example | ఉదాహరణ వినండి | उदाहरण सुनें |
| `example` | This is how FoodWise speaks. | ఫుడ్‌వైజ్ ఇలా మాట్లాడుతుంది. | फ़ूडवाइज़ ऐसे बोलता है। |
| `settingsSaved` | Saved on this device. | ఈ పరికరంలో సేవ్ అయింది. | इस डिवाइस पर सेव हो गया। |
| `settingsNotSaved` | Your choice could not be saved on this device. It will be lost when you close this page. | మీ ఎంపికను ఈ పరికరంలో సేవ్ చేయలేకపోయాం. ఈ పేజీని మూసివేస్తే అది పోతుంది. | आपकी पसंद इस डिवाइस पर सेव नहीं हो सकी। पेज बंद करने पर यह मिट जाएगी। |
| `say_go_home` | go home | హోమ్‌కు వెళ్లు | होम पर जाओ |
| `say_go_back` | go back | వెనక్కి వెళ్లు | पीछे जाओ |
| `say_help` | what can I say | నేను ఏమి చెప్పగలను | मैं क्या बोल सकता हूँ |
| `say_stop` | stop | ఆపు | रुको |
| `say_repeat` | say that again | మళ్లీ చెప్పు | फिर से बोलो |
| `say_continue` | continue | కొనసాగించు | आगे बढ़ो |
| `say_expiry_date` | expiry date | గడువు తేదీ | समाप्ति तिथि |
| `say_scan_label` | scan the packet | ప్యాకెట్ స్కాన్ చేయి | पैकेट स्कैन करो |
| `say_type_label` | type the label | లేబుల్ టైప్ చేయాలి | लेबल टाइप करना है |
| `say_my_allergies` | my allergies | నా అలెర్జీలు | मेरी एलर्जी |
| `say_add_allergy` | add milk allergy | పాల అలెర్జీ చేర్చు | दूध की एलर्जी जोड़ो |
| `say_change_language` | change language | భాష మార్చు | भाषा बदलो |
| `say_language_en` | speak in English | ఇంగ్లీష్‌లో మాట్లాడు | अंग्रेज़ी में बोलो |
| `say_language_te` | speak in Telugu | తెలుగులో మాట్లాడు | तेलुगु में बोलो |
| `say_language_hi` | speak in Hindi | హిందీలో మాట్లాడు | हिंदी में बोलो |
| `say_assisted_on` | simple mode | సులభ విధానం | आसान मोड |
| `say_assisted_off` | normal mode | సాధారణ విధానం | सामान्य मोड |
| `say_slower` | speak slowly | నెమ్మదిగా మాట్లాడు | धीरे बोलो |
| `say_faster` | speak faster | వేగంగా మాట్లాడు | तेज़ बोलो |
| `say_normal_speed` | normal speed | సాధారణ వేగం | सामान्य गति |
| `say_is_harmful` | is this harmful | ఇది హానికరమా | क्या यह नुकसानदायक है |
| `say_read_results` | read the results | ఫలితాలు చదువు | परिणाम पढ़ो |
| `say_read_details` | more details | మరిన్ని వివరాలు | पूरी जानकारी |
| `say_too_much` | how many can I eat | నేను ఎన్ని తినవచ్చు | मैं कितने खा सकता हूँ |
| `say_allergens` | what allergens does it have | ఇందులో అలెర్జీ కారకాలు ఉన్నాయా | एलर्जी कारक बताओ |
| `say_nutrient_sugars` | how much sugar is in this packet | ఇందులో ఎంత చక్కెర ఉంది | इसमें कितनी चीनी है |
| `say_nutrient_added_sugars` | how much added sugar | జోడించిన చక్కెర ఎంత | मिलाई गई चीनी कितनी है |
| `say_nutrient_salt` | how much salt | ఉప్పు ఎంత | नमक कितना है |
| `say_nutrient_fat` | how much fat | కొవ్వు ఎంత | वसा कितनी है |
| `say_nutrient_saturated_fat` | how much saturated fat | సంతృప్త కొవ్వు ఎంత | संतृप्त वसा कितनी है |
| `say_nutrient_trans_fat` | how much trans fat | ట్రాన్స్ కొవ్వు ఎంత | ट्रांस वसा कितनी है |
| `say_nutrient_energy` | how many calories | ఎన్ని క్యాలరీలు | कितनी कैलोरी है |
| `say_scan_barcode` | scan the barcode | బార్‌కోడ్ స్కాన్ చేయి | बारकोड स्कैन करो |
| `say_take_photo` | take a photo | ఫోటో తీయి | फ़ोटो लो |
| `say_retake` | take another photo | మరో ఫోటో తీయి | दूसरी फ़ोटो लो |
| `say_rotate` | rotate the photo | ఫోటోను తిప్పు | फ़ोटो घुमाओ |
| `say_compare` | compare with another packet | మరో ప్యాకెట్‌తో పోల్చు | दूसरे पैकेट से तुलना करो |
| `say_voice_settings` | voice settings | వాయిస్ సెట్టింగ్‌లు | आवाज़ की सेटिंग |
| `say_alternatives` | what can I eat instead | దీనికి బదులుగా ఏమి తినాలి | इसके बदले क्या खाऊँ |


### A clear answer on top of the result (19 December 2026)

- [x] The result opens with one answer to "Is this food harmful to eat?". `frontend/src/verdict.js` picks the first rule that applies, from the same helpers as the panels below it. It gives one to three reasons, and each one links to the panel that explains it.
- [x] Red "Do not eat this": an expiry or use-by date has passed, or a saved allergen is declared, in the ingredients list or in a "may contain" line. The last day itself has not passed.
- [x] Red "Harmful if you eat the whole packet": a packet of one serving reaches a daily limit, or one serving alone does. A pack with more servings that is over a limit is amber.
- [x] The number of servings is the printed one, or net quantity divided by serving size when only those are printed. A pack that prints neither counts as one serving, unless it is a large pack (see below).
- [x] Amber "only occasionally": a "Choose wisely" level is high, or a packet uses half of a daily limit.
- [x] Grey "We cannot tell": sugar, salt or the packet totals are unclear, the check for saved allergies did not finish, or only a best-before date has passed.
- [x] A date that the user corrects in "Printed dates" changes the answer, so a misread date does not keep it red.
- [x] Voice says the answer first when a result opens, and for "is this harmful", "can I eat this" and "read the results". It then offers more.
- [x] Checked in desktop Chrome against the local backend, with typed labels: high sugar, normal, expired and missing data in English, Telugu and Hindi. Checked at 390 px in Telugu and Hindi.
- [x] A pack of 500 g or 500 mL or more that prints no servings per packet is amber when the packet is over a daily limit: "This is a large pack. Use a little at a time." The cut-off is FoodWise's own, not an FSSAI figure.
- [x] A drink of 750 mL or less that is over the sugar limit and prints no servings per packet counts as one serving, so it is red. Oil and other liquids stay under the large-pack rule. The 750 mL cut-off is FoodWise's own.
- [x] Anything judged per 100 mL with Medium or High sugar (over 2.5 g) is at least amber. This rule is FoodWise's own and stricter than the UK guide. It also covers drinks with only natural sugar, such as plain milk and fruit juice.
- [ ] Have Telugu and Hindi readers check these strings:

| Key | English | Telugu | Hindi |
|---|---|---|---|
| `verdictQuestion` | Is this food harmful to eat? | ఈ ఆహారం తింటే హానికరమా? | क्या यह खाना नुकसानदायक है? |
| `verdict_do_not_eat` | Do not eat this. | దీన్ని తినవద్దు. | इसे न खाएँ। |
| `verdict_too_much_in_one_packet` | Harmful if you eat the whole packet. Eat a small portion or share it. | మొత్తం ప్యాకెట్ తింటే హానికరం. కొంచెం మాత్రమే తినండి లేదా ఇతరులతో పంచుకోండి. | पूरा पैकेट खाना नुकसानदायक है। थोड़ा ही खाएँ या बाँटकर खाएँ। |
| `verdict_occasionally` | Eating this often or in large amounts can be harmful. Have it only occasionally, in small amounts. | దీన్ని తరచుగా లేదా ఎక్కువగా తింటే హానికరం కావచ్చు. అప్పుడప్పుడు, కొంచెం మాత్రమే తినండి. | इसे बार-बार या ज़्यादा मात्रा में खाना नुकसानदायक हो सकता है। कभी-कभार, थोड़ी मात्रा में ही खाएँ। |
| `verdict_cannot_tell` | We cannot tell from this label. Check the packet or ask someone to help. | ఈ లేబుల్‌ను బట్టి చెప్పలేం. ప్యాకెట్‌ను చూడండి లేదా ఎవరినైనా సహాయం అడగండి. | इस लेबल से हम नहीं बता सकते। पैकेट देखें या किसी से मदद लें। |
| `verdict_normal_amounts` | OK to eat in normal amounts for most adults. | చాలామంది పెద్దలు దీన్ని సాధారణ మోతాదులో తినవచ్చు. | ज़्यादातर वयस्क इसे सामान्य मात्रा में खा सकते हैं। |
| `verdictNote` | Based only on this label. If you have diabetes, high blood pressure, heart or kidney disease, ask your doctor what is right for you. | ఇది ఈ లేబుల్ ఆధారంగా మాత్రమే. మీకు మధుమేహం, అధిక రక్తపోటు, గుండె లేదా కిడ్నీ జబ్బు ఉంటే, మీకు ఏది సరైనదో మీ వైద్యుడిని అడగండి. | यह केवल इस लेबल पर आधारित है। अगर आपको मधुमेह, हाई ब्लड प्रेशर, दिल या किडनी की बीमारी है, तो आपके लिए क्या सही है, यह अपने डॉक्टर से पूछें। |
| `reason_expiry` | The expiry date has passed: {{date}}. | గడువు తేదీ దాటిపోయింది: {{date}}. | समाप्ति तिथि निकल चुकी है: {{date}}। |
| `reason_use_by` | The use-by date has passed: {{date}}. | వాడాల్సిన చివరి తేదీ దాటిపోయింది: {{date}}. | उपयोग करने की आखिरी तारीख निकल चुकी है: {{date}}। |
| `reason_best_before` | The best-before date has passed: {{date}}. | ఉత్తమ నాణ్యత తేదీ దాటిపోయింది: {{date}}. | सर्वोत्तम गुणवत्ता की तारीख निकल चुकी है: {{date}}। |
| `reason_contains` | It contains {{list}}, which you are allergic to. | మీకు అలెర్జీ ఉన్నవి ఇందులో ఉన్నాయి: {{list}}. | इसमें वह है जिससे आपको एलर्जी है: {{list}}। |
| `reason_ingredients` | The ingredients list {{list}}, which you are allergic to. | మీకు అలెర్జీ ఉన్నవి పదార్థాల జాబితాలో ఉన్నాయి: {{list}}. | सामग्री की सूची में वह है जिससे आपको एलर्जी है: {{list}}। |
| `reason_may` | It may contain {{list}}, which you are allergic to. | మీకు అలెర్జీ ఉన్నవి ఇందులో ఉండవచ్చు: {{list}}. | इसमें वह हो सकता है जिससे आपको एलर्जी है: {{list}}। |
| `reason_packetOver` | One packet has more {{list}} than an adult should have in a whole day. | {{list}}: ఒక పెద్దవారికి రోజంతటికీ సరిపోయే దానికంటే ఎక్కువ ఒక్క ప్యాకెట్‌లో ఉంది. | {{list}}: एक वयस्क को पूरे दिन में जितना लेना चाहिए, एक पैकेट में उससे ज़्यादा है। |
| `reason_largePack` | This is a large pack. Use a little at a time. | ఇది పెద్ద ప్యాకెట్. ఒకసారికి కొంచెం మాత్రమే వాడండి. | यह बड़ा पैकेट है। एक बार में थोड़ा ही इस्तेमाल करें। |
| `reason_manyServings` | Don’t eat the whole packet in one day. One packet has more {{list}} than an adult should have in a day. | మొత్తం ప్యాకెట్‌ను ఒకే రోజులో తినవద్దు. {{list}}: ఒక పెద్దవారికి ఒక రోజుకు సరిపోయే దానికంటే ఎక్కువ ఒక్క ప్యాకెట్‌లో ఉంది. | पूरा पैकेट एक ही दिन में न खाएँ। {{list}}: एक वयस्क को एक दिन में जितना लेना चाहिए, एक पैकेट में उससे ज़्यादा है। |
| `reason_servingOver` | Even one serving is over the daily limit for {{list}}. | {{list}}: ఒక్క సర్వింగ్‌తోనే రోజువారీ పరిమితి దాటుతుంది. | {{list}}: एक सर्विंग से ही दैनिक सीमा पार हो जाती है। |
| `reason_high` | High in {{list}}. | {{list}} ఎక్కువగా ఉంది. | {{list}} ज़्यादा है। |
| `reason_sugaryDrink` | Sugary drinks are easy to have too much of. Have them only occasionally. | చక్కెర ఉన్న పానీయాలను తెలియకుండానే ఎక్కువగా తాగేస్తాం. వాటిని అప్పుడప్పుడు మాత్రమే తాగండి. | मीठे पेय आसानी से ज़्यादा पी लिए जाते हैं। इन्हें कभी-कभार ही पिएँ। |
| `reason_half` | One packet uses half or more of a day’s limit for {{list}}. | {{list}}: రోజువారీ పరిమితిలో సగం లేదా అంతకంటే ఎక్కువ ఒక్క ప్యాకెట్‌లో ఉంది. | {{list}}: एक पैकेट में दैनिक सीमा का आधा या उससे ज़्यादा है। |
| `reason_unclear` | The label does not clearly show {{list}}. | లేబుల్‌పై ఇది స్పష్టంగా లేదు: {{list}}. | लेबल पर यह साफ़ नहीं है: {{list}}। |
| `reason_noShare` | We could not work out how much the whole packet has. | మొత్తం ప్యాకెట్‌లో ఎంత ఉందో లెక్కించలేకపోయాం. | पूरे पैकेट में कितनी मात्रा है, यह पता नहीं चल सका। |
| `reason_allergyUnchecked` | We could not check this for your allergies. Read the ingredients on the pack. | మీ అలెర్జీల కోసం దీన్ని తనిఖీ చేయలేకపోయాం. ప్యాకెట్‌పై ఉన్న పదార్థాలను చదవండి. | आपकी एलर्जी के लिए इसकी जाँच नहीं हो सकी। पैकेट पर लिखी सामग्री पढ़ें। |
| `reason_notHigh` | Sugar and salt are not high on this label. | ఈ లేబుల్ ప్రకారం చక్కెర, ఉప్పు ఎక్కువగా లేవు. | इस लेबल के अनुसार चीनी और नमक ज़्यादा नहीं हैं। |

### Freshness removed from scope (19 December 2026)

FoodWise now focuses on packaged-food label analysis. Reading the printed dates on a label stays.

- [x] Removed the freshness screen, its menu link, Home tile, photo limits and strings. Home has one "Scan Packaged Food" tile. Old and mistyped links, such as `/scan/freshness`, open Home in the same mode and language.
- [x] Voice: "Is this food fresh?" and "expiry date" read the printed dates of the open result. With no result open, voice asks the user to scan the packet.
- [x] Removed the `freshness` and `weather` capabilities from both readiness endpoints, the API contracts and the tests. Restart both services to see the change.
- [x] Updated the README, plan, team tasks, wireframes, dependency matrix and API contracts. PROJECT_REQUIREMENTS.md keeps section 9, marked as removed. Earlier entries in this file are unchanged.
- [x] Passed: 145 frontend tests and the build, 997 AI service tests and 28 backend tests.
- [x] Checked in desktop Chrome: five screens in standard and assisted mode, results for four labels, and voice replies, each in English, Telugu and Hindi. None mentions freshness.
- [x] Member 5 now owns testing and evaluation. The first tasks are in [team tasks](TEAM_TASKS.md).
- [x] Removed TensorFlow, Keras and scikit-learn from AGENTS.md and the technology stack, with every other tool that the code does not use. No code imported them.
- [ ] Have Telugu and Hindi readers check these strings:

| Key | English | Telugu | Hindi |
|---|---|---|---|
| `heroText` | Understand the ingredients, allergens, nutrition and dates on food packets in simple language. | ప్యాకెట్ ఆహారంలోని పదార్థాలు, అలెర్జీ కారకాలు, పోషక విలువలు, తేదీలను సులభమైన భాషలో అర్థం చేసుకోండి. | पैकेट वाले खाने की सामग्री, एलर्जी कारक, पोषण और तारीखों को आसान भाषा में समझें। |
| `datesFromLabel` | FoodWise checks packaged food labels. Scan the packet to read its dates. | ఫుడ్‌వైజ్ ప్యాకెట్ ఆహార లేబుళ్లను మాత్రమే చూస్తుంది. తేదీలను చదవడానికి ప్యాకెట్‌ను స్కాన్ చేయండి. | फ़ूडवाइज़ पैकेट वाले खाने के लेबल जाँचता है। तारीखें पढ़ने के लिए पैकेट स्कैन करें। |

### Missing brackets and the allergy check (19 December 2026)

A barcode scan of "Maaza Refresh Mango Drink" (8901764175022, 150 ml) said "We cannot tell" for a user with saved allergies.

- [x] Cause: the Open Food Facts ingredient text has no closing bracket after "331(iii)". The ingredient parser returned no ingredients at all for a list with unbalanced brackets, so the allergy check had nothing to read. The same happened to typed and photographed labels.
- [x] A bracket without a partner is now read as a separator, so every name is kept. The warning stays, and an allergen found in such a list counts as "may contain", never as a definite match. Nesting beyond eight levels still prevents extraction.
- [x] An allergy check that did not finish rules out only the green answer. A red or amber answer stays and gets the allergy line as an extra reason. With no saved allergies, the check is never mentioned.
- [x] Barcode products already used their values per 100 ml and the pack size. Tests now cover this: 10.7 g of sugar per 100 ml is Medium, and 150 ml holds 16 g, which is 32% of the daily limit. The sugary-drink rule makes this amber.
- [x] Restart the AI service to see the change.

### Visual redesign (19 December 2026)

Every screen uses one design. Wording, routes, voice commands and test expectations are unchanged.

- [x] All colours, sizes, corners, shadows and spacing are CSS variables at the top of `frontend/src/index.css`, with matching Tailwind theme tokens.
- [x] Noto Sans covers English, Telugu and Hindi. The three `@fontsource-variable` packages (OFL-1.1) are served with the app, without a CDN. Installed with the user's approval.
- [x] Home has one main card, "Scan Packaged Food". The result opens with the verdict, and its reasons link to the panels. All panels share one card style, and "How much is too much?" has bars where a full bar is one day's limit.
- [x] The microphone is a large circle on a solid bar at the bottom of the screen. Rings show that it is listening. They pulse in normal mode and stay still in assisted mode and with reduced motion.
- [x] Windows high contrast themes and the "more contrast" setting are supported.
- [x] Checked in headless desktop Chrome at 390 and 1280 px: 20 screens and states in English, Telugu and Hindi. Assisted mode was checked in all three languages at 390 px and in Telugu at 1280 px. High contrast was checked in English at 390 px and Telugu at 1280 px.
- [x] No screen scrolls sideways. The lowest text contrast measured is 5.7 to 1, and 4.5 to 1 is needed. Every Tab stop has a visible focus ring and stays clear of the voice bar.
- [ ] Check on a real Android phone, with a screen reader and with a Windows high contrast theme.

### Live barcode scanning (19 December 2026)

The camera did not read barcodes that a photo upload could read. Generated camera videos showed why: the old scanner looked at the whole 1280x720 picture twice a second, so blurred, sideways and noisy barcodes were missed. It also trusted a single reading, and twice gave the number of another product.

- [x] A guide box is shown on the video. Only that part is read, enlarged two times, about every 150 ms and never two at once. It is also read sideways, mirrored and sharpened.
- [x] A striped barcode counts after three readings in a row agree. zxing readings must also look like the bars in the picture. In 120 generated barcodes with random blur and noise, 84 were found and none gave a wrong number.
- [x] QR and Data Matrix codes are read. A GS1 Digital Link gives its product number. Any other QR code is not looked up: the app asks for the striped barcode.
- [x] The browser's own `BarcodeDetector` is used where it exists, such as Chrome on Android. Otherwise zxing is used. Recognition stays in the browser.
- [x] The camera is asked for 1920x1080 with continuous focus and, where supported, two times zoom and a light button. A rear or plugged-in camera is preferred, and "Switch camera" appears when there is more than one.
- [x] After ten seconds without a result, the app offers "Take a photo" and "Type the number". The camera goes on scanning.
- [x] Photos use the same steps. `@zxing/browser` was removed because the app now uses `@zxing/library` directly. Run `npm install` after pulling.
- [x] Passed: 158 frontend tests and the build. Checked in headless desktop Chrome with generated camera videos and photos, at 390 and 1280 px, with screens in English, Telugu and Hindi.
- [x] The laptop's "720p HD Camera" opens and stops. It gives 1280x720 and has no focus control, so a near packet is always a little blurred.
- [ ] Scan real packets with the laptop camera and with an Android phone. No real packet has been tested. The built-in reader, zoom, light and camera switch were tested only with stand-ins.
- [ ] Very strong blur is still not read by the camera. Move the packet a little further away, or use a photo.
- [ ] Have Telugu and Hindi readers check these strings:

| Key | English | Telugu | Hindi |
|---|---|---|---|
| `barcodeAim` | Hold the barcode inside the box, about 15 cm away, in good light. | మంచి వెలుతురులో, బార్‌కోడ్‌ను సుమారు 15 సెం.మీ. దూరంలో, పెట్టె లోపల ఉంచండి. | अच्छी रोशनी में, बारकोड को लगभग 15 सेमी दूर, बॉक्स के अंदर रखें। |
| `otherCode` | This QR code is not the product barcode. Please scan the striped barcode on the pack. | ఈ QR కోడ్ ఉత్పత్తి బార్‌కోడ్ కాదు. దయచేసి ప్యాకెట్‌పై ఉన్న గీతల బార్‌కోడ్‌ను స్కాన్ చేయండి. | यह QR कोड उत्पाद का बारकोड नहीं है। कृपया पैकेट पर बना धारियों वाला बारकोड स्कैन करें। |
| `barcodeSlow` | No barcode found yet. You can also take a photo or type the number. | ఇంకా బార్‌కోడ్ కనిపించలేదు. మీరు ఫోటో తీయవచ్చు లేదా సంఖ్యను టైప్ చేయవచ్చు. | अभी तक बारकोड नहीं मिला। आप फ़ोटो ले सकते हैं या नंबर टाइप कर सकते हैं। |
| `typeNumber` | Type the number | సంఖ్యను టైప్ చేయండి | नंबर टाइप करें |
| `switchCamera` | Switch camera | కెమెరా మార్చండి | कैमरा बदलें |
| `lightOn` | Turn on the light | లైట్ ఆన్ చేయండి | लाइट चालू करें |
| `lightOff` | Turn off the light | లైట్ ఆఫ్ చేయండి | लाइट बंद करें |

### QR codes in uploaded photos (19 December 2026)

Small QR images, and QR images saved with a see-through background, were never read. They gave "no barcode could be read".

- [x] Cause 1: every picture was halved before looking for a QR code, and small ones were never enlarged. The squares of a 3-pixel QR code became 1.5 pixels.
- [x] Cause 2: a see-through background became black, so the code was black on black.
- [x] Also: only one way to separate dark from light was used, at three sizes. QR codes were looked for last, after several seconds of striped readings. On a browser with its own reader, a QR code without a product number was dropped if zxing could not read it.
- [x] Not a cause: the striped-only format hints made no difference to the QR reader, and the striped checks were never used on QR codes. The hints are now separate anyway.
- [x] Now QR codes are looked for early, at eight sizes and with both zxing binarizers. Small images are enlarged, the background is filled with white, and white-on-dark codes are tried. The camera uses the same reader and other sizes.
- [x] Text that starts with `01` or `(01)`, as some packs use, also gives the product number.
- [x] 18 test pictures are in `frontend/test/fixtures/qr`. Run `node scripts/make-qr-fixtures.js` from `frontend` to draw them again.
- [x] In 60 generated phone photos with random size, angle, blur and noise, 55 were read correctly, against 49 before. None gave a wrong answer.
- [x] Passed: 179 frontend tests and the build. All 18 pictures were uploaded in desktop Chrome, and generated camera videos were checked again.
- [ ] Try QR codes on real packets, and on an Android phone. Very small, blurred or decorated QR codes may still not be read.
- [ ] Have Telugu and Hindi readers check this changed string:

| Key | English | Telugu | Hindi |
|---|---|---|---|
| `barcodeUnread` | No code was found in this photo. Try a closer, sharper photo or type the number. | ఈ ఫోటోలో ఏ కోడ్ కనిపించలేదు. దగ్గరగా, స్పష్టంగా తీసిన ఫోటోను ఇవ్వండి లేదా సంఖ్యను టైప్ చేయండి. | इस फ़ोटो में कोई कोड नहीं मिला। पास से साफ़ फ़ोटो लें या नंबर लिखें। |

### Voice listening in Edge, and Telugu and Hindi in English letters (19 December 2026)

In Edge, "హోమ్ కి వెళ్ళు" was heard as "కి వెళ్ళు" and did nothing.

- [x] The button said "Speak now" at once, but Edge opened the microphone 0.3 to 1.3 seconds later, so the first word could be lost. The button now says "Opening the microphone" until the browser reports that it is open.
- [x] One-shot listening ended at the first pause, and Edge sometimes sends a final result with no words. FoodWise now listens without a break, ends after 1.5 seconds without new words or 10 seconds in all, and never lets an empty result or late error remove what was heard.
- [x] The words appear as "You said: …" while the user speaks. Each transcript goes to the browser console as `[FoodWise voice]`, with its language and confidence. Nothing is stored or sent by FoodWise.
- [x] In a short check, Edge 159 returned Telugu in Telugu script with punctuation. Confidence was always 0.5 for unfinished words and 1 for finished ones, and one guess came back although five were asked for. FoodWise therefore does not use the confidence.
- [x] All guesses are tried, best first. Telugu and Hindi in English letters are compared by sound (`frontend/src/voice/sounds.js`), with extra spellings in `intents.js` and `words.js`. Joined words such as "homekivellu" are taken apart.
- [x] After a question, a longer answer such as "అవును చెప్పు" is a yes. Yes and no together are never a yes. The button says "Press, then say yes or no".
- [x] Anything heard but not understood gets numbered choices at once. An open question keeps its yes and no buttons.
- [x] Passed: 212 frontend tests and the build. They cover over 300 phrases in four spellings, and unrelated sentences that must do nothing.
- [x] Checked in headless Edge with a stand-in recognizer, in Telugu and Hindi.
- [ ] Say the commands aloud in Edge and Chrome, in Telugu and Hindi. Read the console lines and add any spelling that is missed.
- [ ] Have Telugu and Hindi readers check these strings and the new spellings in `frontend/test/voiceSpellings.test.js`:

| Key | English | Telugu | Hindi |
|---|---|---|---|
| `opening` | Opening the microphone. Please wait | మైక్రోఫోన్ తెరుస్తున్నాను. కొంచెం ఆగండి | माइक्रोफ़ोन खुल रहा है। ज़रा रुकें |
| `readyAnswer` | Press, then say yes or no | నొక్కి, అవును లేదా వద్దు అని చెప్పండి | दबाकर हाँ या नहीं बोलें |
| `partly` | I didn’t catch that fully. Press a number, or say it. | నాకు పూర్తిగా అర్థం కాలేదు. ఒక అంకెను నొక్కండి లేదా చెప్పండి. | पूरी बात समझ नहीं आई। कोई नंबर दबाएँ या बोलें। |
| `pressAnswer` | I didn’t catch that fully. Press yes or no on the screen. | నాకు పూర్తిగా అర్థం కాలేదు. తెరపై అవును లేదా వద్దు నొక్కండి. | पूरी बात समझ नहीं आई। स्क्रीन पर हाँ या नहीं दबाएँ। |

### Listening for an answer without a press (19 December 2026)

- [x] After FoodWise asks a yes or no question or offers numbered choices aloud, the microphone opens by itself for 6 seconds at most. A short, soft chime and "Listening… Say your answer" show it. The question and its buttons stay on screen.
- [x] It never opens by itself before the user has pressed the microphone once since the page was opened, while speech is off, or in a hidden tab. It closes when the user presses the button, changes page or goes to another tab.
- [x] After two answers in a row that were not understood, it waits for a press, because other people may be talking. No answer is not treated as a mistake.
- [x] Voice settings has "Listen for my answer automatically", on by default. The first-press message explains it. Users who accepted the old message see the new one once before the microphone is used again.
- [x] Passed: 217 frontend tests and the build. Checked in headless Edge with a stand-in recognizer. The real microphone was not used.
- [ ] Try it aloud. Check that the chime is easy to hear and that 6 seconds is long enough.
- [ ] Have Telugu and Hindi readers check these strings:

| Key | English | Telugu | Hindi |
|---|---|---|---|
| `explain` | FoodWise needs the microphone to hear you. It listens after you press the button. After FoodWise asks you a question, it will listen for a few seconds for your answer. | మీ మాట వినడానికి ఫుడ్‌వైజ్‌కు మైక్రోఫోన్ కావాలి. మీరు బటన్ నొక్కిన తర్వాత వింటుంది. ఫుడ్‌వైజ్ మిమ్మల్ని ఒక ప్రశ్న అడిగిన తర్వాత, మీ సమాధానం కోసం కొన్ని సెకన్లు వింటుంది. | आपकी बात सुनने के लिए फ़ूडवाइज़ को माइक्रोफ़ोन चाहिए। यह बटन दबाने के बाद सुनता है। जब फ़ूडवाइज़ आपसे कोई सवाल पूछेगा, तो आपके जवाब के लिए कुछ सेकंड तक सुनेगा। |
| `listeningAnswer` | Listening… Say your answer | వింటున్నాను… మీ సమాధానం చెప్పండి | सुन रहे हैं… अपना जवाब बोलें |
| `settingAnswer` | Listen for my answer automatically | నా సమాధానాన్ని ఆటోమేటిక్‌గా వినండి | मेरा जवाब अपने आप सुनें |
| `settingAnswerHelp` | After FoodWise asks you a question aloud, you hear a soft sound and it listens for up to 6 seconds. This starts only after you have pressed the microphone once. When this is off, it listens only after you press. | ఫుడ్‌వైజ్ మిమ్మల్ని ప్రశ్న అడిగిన తర్వాత ఒక మెల్లని శబ్దం వినిపిస్తుంది, అప్పుడు 6 సెకన్ల వరకు వింటుంది. మీరు ఒకసారి మైక్రోఫోన్ నొక్కిన తర్వాతే ఇది మొదలవుతుంది. ఇది ఆఫ్‌లో ఉంటే, మీరు నొక్కినప్పుడు మాత్రమే వింటుంది. | फ़ूडवाइज़ के बोलकर सवाल पूछने के बाद एक धीमी आवाज़ आती है और वह 6 सेकंड तक सुनता है। यह तभी शुरू होता है जब आप एक बार माइक्रोफ़ोन दबा चुके हों। यह बंद होने पर वह केवल दबाने के बाद सुनता है। |

### Online demo (19 December 2026)

- [x] Prepared the website for GitHub Pages at `/FoodWise-AI/`, with its own API address and working direct links. Local runs are unchanged.
- [x] Added Docker files for both services, a Render blueprint for the free plan, and a check that builds both images and analyzes a label through them.
- [x] The API accepts browser requests from one website only, set by `FOODWISE_ALLOWED_ORIGIN`. Without it, nothing changes.
- [x] Passed: 222 frontend tests, 32 backend tests, 1003 AI service tests and both builds. The Pages build was tried in headless Chrome with the API on another address.
- [x] Docker is not installed on the development laptop, so the images were not built there. The pull request check is their first build.
- [ ] Follow the [steps](DEPLOYMENT.md) on GitHub and Render, then try the website on a phone.
- [ ] Label photo reading does not work online, because it accepts only one Windows copy of Tesseract. The service line therefore says "not connected" online.
- [ ] The earlier public deployment checks are still open: request rates, body deadlines, memory with two large uploads, and a private AI service. The owner asked for the online demo before these are finished.
