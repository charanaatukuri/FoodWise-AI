# FoodWise AI — Development progress

**Updated:** 12 December 2026

**Stage:** Phase 2F local candidate verified on `feature/phase-2-acceptance`. Git release awaits approval. Public deployment remains blocked.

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
- [ ] Local development release awaits approval to stage and commit, followed by an approved push, pull request, and passing hosted Linux Foundation CI. Public deployment remains blocked by the Phase 2E ingress, fixed-length rejection, memory, endpoint exposure, and dependency requirements above.
- [ ] Manual accessibility acceptance, independent teammate reproduction, and physical-phone checks remain outstanding. Phase 3 implementation has not started.
