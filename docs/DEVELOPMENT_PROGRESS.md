# FoodWise AI — Development progress

**Updated:** 11 December 2026  
**Stage:** Phase 1C scaffold implemented. Review before Phase 2.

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
- [ ] **Linux runtime verification:** After the workflow is pushed to the branch for PR #1, open its **Checks** tab and confirm the **Linux Maven Wrapper** job passes. Check the logs for the executable check, `./mvnw --version`, and `./mvnw -B -ntp clean verify`. No hosted run has been verified yet. Manual runs become available once the workflow file is present on the repository's default branch.
- [ ] **Required before public deployment:** Bound concurrent upload-body intake and multipart parsing before request bodies are buffered in memory at the Spring gateway. The existing semaphore limits decoding and forwarding after parsing. Verify the limit with concurrent uploads and keep the scaffold loopback-only until the deployment check passes.
