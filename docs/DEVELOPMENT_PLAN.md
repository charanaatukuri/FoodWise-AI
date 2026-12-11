# FoodWise AI — Approved development plan

**Team:** VISIONARY6. **Purpose:** 24-hour national hackathon and academic project.
**Status:** Approved by the project owner. The current Phase 1 authorization covers documentation and inspection only. See [development progress](DEVELOPMENT_PROGRESS.md) for the live workspace state and approval gates. [Development instructions](../AGENTS.md) and [project requirements](../PROJECT_REQUIREMENTS.md) govern implementation.

## Product and release scope

FoodWise AI is one guest-first application with two guided workflows. Packaged-food analysis is the highest priority. It explains ingredients, allergens, consumption-based nutrition and practical alternatives. The second workflow describes the visible condition of supported produce and presents reviewed storage guidance. Both share English, Telugu and Hindi, assisted mode and accessible reports.

| Release level | Deliverables |
|---|---|
| Essential working prototype | A guest can capture or upload a real Indian food label, confirm OCR findings, read reviewed ingredient and allergen cards, and adjust consumption quantities. Establish all three locales and accessible controls from the start. |
| Hackathon-ready MVP | Add rule-based alternatives, side-by-side comparison, validated apple and banana freshness, reviewed storage with live weather context, spoken guidance, assisted and caregiver modes, PWA, NFC, QR and direct scanner links. |
| Professional enhancements | Barcode and product search, advanced speech and authentication, accounts and password reset, trusted sessions, favorites, saved comparisons and history, inventory and reminders, home-screen shortcuts, automatic capture and reduced-motion-aware animations. Google sign-in, OTP and other providers are optional. |
| Future development and research | Validate oranges, tomatoes, potatoes and cucumbers after the initial crops. Consider additional languages, device voice shortcuts, WhatsApp, sensors, native widgets and access buttons. Shelf-life regression requires genuine longitudinal data. |

Confirm hackathon rules on code, data, pretraining and weights before preparing event work. Favor one reliable end-to-end demonstration with real inputs and measured results.

## Architecture and boundaries

```mermaid
flowchart LR
    A["Web, PWA, NFC, QR, direct links"] --> R["React"]
    R -->|"Public HTTPS REST API"| S["Spring Boot"]
    S --> D[("MySQL")]
    S --> E["Weather and optional product providers"]
    S -->|"Private versioned REST API"| F["One FastAPI service"]
    F --> I["OCR, ingredients, nutrition and recommendations"]
    F --> V["Freshness inference and storage rules"]
    K["Reviewed versioned knowledge data"] --> F
    T["Offline model training and evaluation"] --> V
```

React owns the capture, confirmation, localization, accessible UI, charts, PWA, QR and browser speech. Spring owns public validation, limits, orchestration, provider calls, persistence and eventual account authorization. A single FastAPI service contains separately testable OCR, ingredient, nutrition, recommendation, freshness and storage modules. It consumes reviewed, versioned data bundles and the selected model. Keep model training offline. Use Vite's development proxy and one public HTTPS origin in staging. Carry request IDs across services. Bound upload size, decoded image dimensions, concurrency and timeouts. Guest reports are session-only and temporary uploads are cleaned up.

## Toolchain and dependency policy

| Area | Proposed baseline |
|---|---|
| Frontend | React 19, Vite 8, React plugin 6, Tailwind CSS 4 via PostCSS, React Router 7, React i18next, Recharts, Lucide, Fetch, vite-plugin-pwa 1.3 and qrcode.react. Add ZXing and Framer Motion with their features. |
| Java | Existing JDK 17, Spring Boot 4.2, MVC, Validation, Actuator, Boot-managed MySQL Connector/J, springdoc 3.2.1, and JPA/Flyway when persistence needs them. Add Spring Security for accounts. |
| Python | Existing Python 3.12 and project .venv. FastAPI, Uvicorn, Pydantic 2 and multipart uploads. OpenCV headless, EasyOCR with CPU PyTorch and torchvision. TensorFlow 2.21 and compatible Keras 3 for freshness. Rules and aliases first. Introduce RapidFuzz, spaCy or scikit-learn when a concrete need and evaluation justify them. |
| Platform and tests | Reuse MySQL Server 8.0, Node 26 and npm 11. Vitest, Testing Library, JUnit, Spring MVC tests, pytest, Playwright, Swagger and Postman. Use permitted GPU training only if needed. |

Version lines are planning candidates. Before each approved installation, verify stable upstream releases, npm engine and peer ranges, Java requirements, Python 3.12 Windows wheels, and shared NumPy/native dependencies. After installation, verify a clean build and representative inference before locking versions. Benchmark OCR alone, freshness alone and both together for peak RAM, cold startup, first-request latency and warm inference. Start CPU-first. Compare eager startup with one-time lazy initialization if measurements warrant it. Request approval before downloads, including wrapper distributions, packages, datasets, pretrained weights and runtime artifacts.

Use the official Maven Wrapper exclusively for Spring Boot builds, tests, packaging and development runs. Use Windows scripts locally and Linux scripts in CI. Track backend/mvnw, backend/mvnw.cmd, backend/.mvn/wrapper/, backend/pom.xml and backend/src/. Pin the Maven distribution and checksum. Maven 3.9.16 is the proposed baseline. A global Maven installation is unnecessary and its absence is no blocker.

```powershell
# From backend/ after download approval
.\mvnw.cmd --version
.\mvnw.cmd clean install
.\mvnw.cmd test
.\mvnw.cmd spring-boot:run
```

Document these in README.md once scaffolded, along with npm.cmd ci from frontend/ and .\.venv\Scripts\python.exe -m pip install -r ai-service/requirements.txt from the root when the manifests exist. Reuse existing Windows security settings and PowerShell execution policy. [Apache Maven Wrapper](https://maven.apache.org/tools/wrapper/) · [Vite 8](https://vite.dev/blog/announcing-vite8) · [Spring Boot requirements](https://docs.spring.io/spring-boot/system-requirements.html) · [TensorFlow wheels](https://www.tensorflow.org/install/pip) · [EasyOCR](https://github.com/JaidedAI/EasyOCR)

## Packaged-food flow

1. Take or upload one or more images, with manual ingredient and nutrition entry available. OpenCV checks image quality and corrects orientation, contrast and perspective where useful. EasyOCR proposes product, brand, ingredients, nutrition, package and serving amounts, allergens, additive codes, readable dates and storage text. Barcode and name search are secondary.
2. Preserve raw label text, source regions and field confidence. Offer visual and spoken correction for ambiguous allergens, decimal values, units, serving sizes and matches. Distinguish declared allergens, precautionary statements, reviewed ingredient matches and unknown coverage. Use rules for nested ingredients and additive codes.
3. Provide full packet, half packet, per serving, custom quantity and multiple packets. Recalculate calories, protein, carbohydrates, total and added sugars, fats, saturated fat, sodium, fibre and all other available declared nutrients. Preserve per-100-g, per-100-mL and per-serving bases. Display a declared zero as zero and a missing value as unavailable. Ask for missing package or serving information before computing results. Require documented conversions between mass and volume.
4. Show professional ingredient health cards with name, purpose, code, allergens, evidence-based considerations, excess consumption context, affected population, sources and uncertainty. Put key findings first, with a detailed expandable view and Read Aloud. Preserve the distinction between presence, exposure and individual risk. Use daily references only when the applicable standard and population are documented. Ingredient presence alone cannot predict individual symptoms or disease.
5. Filter alternatives for restrictions and rank transparently by category, intended use, preparation, portion, nutrition and preferences. Curate chips versus roasted makhana, instant noodles versus homemade vegetable noodles, and fried versus steamed momos. Offer dairy paneer against non-dairy alternatives when the user specifically prefers dairy and has no relevant restriction. Show amount-based trade-offs, reasons, sources and missing fields in an adjustable side-by-side chart and table. Offer three to five options when evidence supports them. Evaluate scikit-learn similarity only if it improves relevance over rules. [FSSAI labelling regulations](https://fssai.gov.in/docs/food-law/regulations/Comp_Labelling_Display_Version_IX_04_12_2026.pdf)

## Freshness and storage flow

Accept a photo and manual crop selection, with optional age, whole/cut state, storage method, measured temperature and city or consented coarse location. Start with apples and bananas subject to data quality and licence. Compare a custom CNN and MobileNetV2 on identical grouped splits. Deploy one selected .keras artifact with preprocessing, labels, thresholds, model version and checksum. Confirm automatic crop recognition after validation. Start with classes supported by the data and add intermediate deterioration only with reliable labels. Return uncertain or unsupported outcomes explicitly.

Use Open-Meteo for timestamped outdoor context and a manual city fallback. Keep actual storage measurements separate. Reviewed FoodKeeper and other applicable guidance informs storage and preservation tips. Show a conditional freshness window only when source and input support it. A photo describes visible condition and cannot establish food safety or an exact remaining shelf life. Localize the report, uncertainty, storage guidance and Read Aloud. [Open-Meteo](https://open-meteo.com/en/pricing) · [FoodKeeper](https://www.foodsafety.gov/keep-food-safe/foodkeeper-app)

## Data shortlist and evaluation

| Candidate | Size, licence and use |
|---|---|
| Fresh and Rotten Fruits Dataset for Machine-Based Evaluation of Fruit Quality | 3,200 original images and 12,335 published augmentations, CC BY 4.0. Eight fruits including apples, bananas and oranges. First binary-label training candidate. Audit specimen grouping and use originals for independent splitting. [Mendeley Data](https://data.mendeley.com/datasets/bdd69gyhv8/1) |
| FruitNet | 14,700+ processed images, CC BY 4.0. Six fruits including apples, bananas and oranges. Audit what good, bad and mixed labels mean before mapping. [Mendeley Data](https://data.mendeley.com/datasets/b6fftwbr2v/1) |
| Fruits fresh and rotten for classification | 3.8 GB archive, listed as CC BY 4.0 on Zenodo. Apples, bananas and oranges. Backup subject to provenance, duplicate and split checks. [Zenodo](https://zenodo.org/records/4788775) |
| PackSense India | 25,894 Indian packaged-product records derived from Open Food Facts. ODbL database and separately governed contents. Candidate for product sampling, with no images or verified OCR annotations. [Dataset card](https://huggingface.co/datasets/PackSense/packsense-india) |
| Team-collected photos | Start with a proposed 30–50 distinct Indian products and an independent produce phone test set. Clear collection and redistribution permissions. Annotate allergens, ingredients, numeric values, units and bases. Capture across scripts, lighting and layouts. Group labels by product and produce by specimen or capture session. |

Audit licences, provenance and permitted uses before downloading. Keep duplicates and specimens together and use proposed 70/15/15 grouped splits where counts allow. Augment training only. Measure held-out OCR numeric/unit correctness and missed allergen declarations. For freshness report accuracy, per-class precision, recall and F1, confusion matrix, rejection coverage and latency. Inspect spoiled samples classified as fresh-looking, normal ripening errors and incorrect crop selections. Validate on independent phones. Publish measured results and gaps.

Start with a small reviewed ingredient and alternative set for demo foods and expand toward 100–200 records. Capture language, ingredient aliases, evidence and review dates. Use FSSAI, WHO/JECFA, ICMR-NIN, FoodKeeper and FoodData Central where applicable. Add Open Food Facts for secondary lookup and USDA FoodData Central live API if necessary. Check quotas, attribution, reuse terms and server-side key handling. A paid generative AI API is unnecessary. [Open Food Facts API](https://openfoodfacts.github.io/documentation/docs/Product-Opener/api/) · [FoodData Central API](https://fdc.nal.usda.gov/api-guide/)

## REST API and data design

Spring publishes OpenAPI and a Postman collection. Agree on examples before parallel implementation. Send JSON for structured input, multipart images plus JSON metadata for uploads, and Accept-Language en, te or hi. Return data, warnings and requestId. Errors carry a code, translation key, request ID and optional field errors.

| Public route | Input and result |
|---|---|
| GET /api/health/live, /api/health/ready | Process and capability readiness. |
| POST /api/food/scan | Images and optional OCR language → editable fields, raw text, source and quality flags. |
| POST /api/food/analyze, /api/food/nutrition | Confirmed label, basis, quantities and optional restrictions → analysis, allergens, computed values, missing fields and sources. |
| POST /api/food/alternatives, /api/food/compare | Category, restrictions, foods and portions → ranking, reasons and comparable nutrition with evidence. |
| POST /api/freshness/predict, /api/freshness/storage | Crop and photo or storage context → visible outcome, model version, uncertainty and sourced guidance. |
| GET /api/weather, /api/languages, /api/access/qr | City/coarse coordinates or allowlisted route and locale → outdoor context, language list or public link. |
| POST /api/voice/intent | Transcript and locale → command or clarification. Optional voice recognition endpoint later. |
| Secondary | Barcode/product lookup, register/login/logout/reset/profile, saved reports, comparisons, preferences, favorites, reminders and inventory. Validate ownership for private resources. |

FastAPI exposes private /health/live and /health/ready and versioned /internal/v1 operations. Reject malformed, oversized, unsupported media and invalid combinations with appropriate HTTP status codes. Use 429 for throttling and 503 for unavailable required capabilities. A valid but uncertain assessment returns 200 with the uncertainty explicitly represented.

Introduce migrations only when a feature needs persistence. Seed a dedicated schema from approved reviewed inputs when needed. Use utf8mb4, UTC timestamps, decimal quantities with explicit units, source and review dates, and indexed foreign keys and owner queries. Preserve report/model versions. Use Flyway, SQL bootstrap and reviewed seeds. Guest report and image persistence are outside the prototype.

```mermaid
erDiagram
    INGREDIENTS ||--o{ INGREDIENT_ALIASES : has
    INGREDIENTS ||--o{ INGREDIENT_TRANSLATIONS : localizes
    LANGUAGES ||--o{ INGREDIENT_TRANSLATIONS : defines
    INGREDIENTS ||--o{ HEALTH_REFERENCES : documents
    SOURCE_REFERENCES ||--o{ HEALTH_REFERENCES : supports
    SOURCE_REFERENCES ||--o{ FOOD_ALTERNATIVES : supports
    SOURCE_REFERENCES ||--o{ STORAGE_GUIDELINES : supports
    PRODUCTS ||--o{ PRODUCT_INGREDIENTS : lists
    INGREDIENTS ||--o{ PRODUCT_INGREDIENTS : appears_in
    PRODUCTS ||--o{ NUTRITION_INFORMATION : declares
    USERS ||--o| USER_PREFERENCES : has
    USERS ||--o{ USER_ALLERGIES : declares
    USERS ||--o{ USER_DIETARY_PREFERENCES : declares
    USERS ||--o{ FOOD_SCANS : saves
    USERS ||--o{ FRESHNESS_SCANS : saves
    USERS ||--o{ FOOD_COMPARISONS : saves
    FOOD_COMPARISONS ||--|{ FOOD_COMPARISON_ITEMS : includes
    USERS ||--o{ FAVORITE_ALTERNATIVES : saves
    FOOD_ALTERNATIVES ||--o{ FAVORITE_ALTERNATIVES : appears_in
    USERS ||--o{ KITCHEN_INVENTORY : owns
    KITCHEN_INVENTORY ||--o{ REMINDERS : schedules
```

Use parameterized access, validation, rate limits, upload decoding and size caps, restricted CORS where needed, and environment secrets. Clean temporary uploads. Avoid logging images, health data, credentials or precise location. For accounts, use Spring Security, BCrypt, secure HTTP-only cookies, CSRF protection and owner checks. Require consent and deletion controls for stored sensitive data. Ensure public links grant no authentication.

## Accessibility and interface

- Five assisted actions: Scan packaged food, Check food freshness, Speak to FoodWise, Change language and Help. Guide one step at a time with large targets, predictable navigation, adjustable text and speech speed, keyboard focus, high contrast, screen-reader labels and text warnings. Use the project palette, accessible chart equivalents and reduced-motion-aware transitions.
- Translate navigation, instructions, reports, recommendations, errors and warnings into English, Telugu and Hindi. Provide spoken language names where available. Prefer an explicit deep-link locale, then a saved preference, then language selection. Preserve original label text, units and additive codes.
- Use interaction-triggered speech, push-to-talk where supported, ambiguity clarification and visual alternatives. Verify Telugu and Hindi on actual phones early, together with QR and NFC access.
- Provide /access/nfc, /scan/ingredients, /scan/freshness, /assisted, /assisted?lang=te and /assisted?lang=hi. Use public short HTTPS NDEF URI records on NTAG213 tags, and printable QR cards for home, scans, assisted mode, language and installation help. Add PWA manifest, icons, service worker, offline shell, updates and localized install guidance. Live analysis needs connectivity. Add shortcuts as supported, enabling My Kitchen with inventory.
- Let caregivers configure language, text size, speech, default mode and preferred scan. Keep non-sensitive defaults locally. Maintain immediate guest access. Use spoken and visual camera guidance and manual capture.

## Team and repository

| Member | Initial work, dependency and acceptance |
|---|---|
| 1. Lead and integration | Draft contracts and review Git setup; agree examples with all service owners and record initial NFC/QR results. |
| 2. Frontend and accessibility | Wireframe assisted and correction flows using agreed fields; verify keyboard/touch flow and Telugu/Hindi speech or fallback on target phones. |
| 3. Backend and database | Prepare wrapper, upload validation and database gate after approvals; demonstrate wrapper build/test and a structured invalid-upload error. |
| 4. OCR, NLP and voice | Agree annotations with Member 6 and use permitted images; quantify held-out numeric/unit/allergen extraction and demonstrate correction. |
| 5. Deep learning | Audit candidate data and event rules; review split manifest and evaluation protocol before reproducible CNN/MobileNetV2 comparison. |
| 6. Data and recommendations | Use representative labels and UX examples; deliver reviewed multilingual ingredients, nutrition, alternatives, weather and storage with sources and gaps. |

Use one monorepo. API contracts precede parallel implementation. Use protected main, short-lived feature branches and small pull requests with a teammate review and passing checks. Review shared contract changes with both owners. Review the initial tracked baseline and confirm the authorized GitHub remote in Phase 1. Commit or push only with approval. Track locks, wrapper, reviewed reference data and permitted small fixtures. Keep environments, secrets, large datasets and weights, dependencies and generated builds outside Git.

```text
FoodWise-AI/
├── AGENTS.md, PROJECT_REQUIREMENTS.md, README.md, .gitignore, .env.example
├── .github/workflows/
├── docs/
│   ├── DEVELOPMENT_PLAN.md
│   ├── DEVELOPMENT_PROGRESS.md
│   └── api/, wireframes/
├── frontend/
│   ├── package.json, package-lock.json, vite.config.*, public/
│   ├── src/
│   │   ├── components/, pages/, layouts/, services/, hooks/, context/
│   │   └── locales/{en,te,hi}/, accessibility/, assets/
│   └── tests/
├── backend/
│   ├── .mvn/wrapper/maven-wrapper.properties
│   ├── mvnw, mvnw.cmd, pom.xml
│   └── src/
│       ├── main/java/com/foodwise/
│       │   └── controllers/, services/, repositories/, models/, dto/, security/, configuration/
│       ├── main/resources/db/migration/
│       └── test/
├── ai-service/
│   ├── main.py, requirements.txt
│   ├── routes/, schemas/, preprocessing/, ocr/
│   ├── ingredient_analysis/, nutrition/, recommendations/
│   └── freshness/, storage/, voice/, integrations/, models/, tests/
├── ml-training/notebooks/, training/, evaluation/
├── data/
│   └── ingredients.csv, ingredient_translations.json, alternatives.csv, storage_guidelines.csv
├── database/schema.sql, seed_data.sql
├── tests/e2e/, fixtures/
└── hardware/nfc_setup.md, qr_access.md
```

## Roadmap and completion gates

| Phase | Exit criteria |
|---|---|
| 1. Foundation and environment | Save approved plan, validate event rules, review existing Git baseline and remote, agree contracts, schema and wireframes, verify allowed dependency combinations and reproducible wrapper/Windows setup, confirm approved dedicated MySQL connectivity and early phone tests. |
| 2. Basic app | React, Spring and FastAPI connect; guest locale selection, health checks and upload work. Show localized recovery for invalid upload, denied permission and unavailable AI. |
| 3. Ingredient intelligence | One real label completes the guest workflow. OCR correction, reviewed health cards, allergen confirmation and all quantities pass tests including unavailable versus zero. Essential prototype complete. |
| 4. Recommendations | Rule-based filtering, ranking, charts and comparison work on reviewed examples with source, restriction and quantity tests. |
| 5. Freshness intelligence | Audit data, compare both models, deploy evaluated apple/banana coverage, verify rejection, independent phone data and CPU inference. |
| 6. Storage and environment | Weather and manual city fallback work. Tested rules cover whole/cut status, conditions and provider failure. Conditional estimates are sourced. |
| 7. Accessibility | Deliver assisted and caregiver modes, PWA, NFC/QR, speech and links. Walk both scans in all three languages on physical devices, with permission, offline and keyboard/screen-reader checks. |
| 8. Professional enhancements | Deliver approved secondary features incrementally with ownership, consent, retention/deletion and account tests. Defer these from the hackathon release when needed. |
| 9. Verification and release | Run regression and deployment checks, rehearse and report measured model results and limits. Verify migrations and rollback, release over HTTPS and update documentation. |

At each gate record the decisions, files, commands, examples, errors and test results. Use labeled fixtures during development and replace them with tested live behavior for completed flows. Maintain README.md and the progress tracker and obtain review before advancing.

### 24-hour event schedule

| Window | Work |
|---|---|
| 0–3 h | Confirm event rules, allowed assets, interfaces, service startup, phone access and demo inputs. |
| 3–10 h | Connect guest UI, Java upload and OCR while reviewing reference data and running permitted model work. Integrate as each approved gate is met. |
| 10–17 h | Integrate recommendations, validated freshness, weather/storage and assisted access. |
| 17–21 h | Freeze scope, run mobile and multilingual checks and rehearse deployment and recovery. |
| 21–24 h | Rehearse and present measured outcomes, with time reserved to fix demo issues. Explain actual freshness coverage if its release gate is missed. |

### Verification and deployment

Unit-test parsing, unit conversion, allergens, ranking, storage rules, localization and intents. Contract-test Spring–FastAPI and provider failures. Use an isolated test schema, end-to-end Playwright flows and real phones for NFC, QR, offline behavior, permission denial and speech. Test reflective/blurred labels, unknown fields, incorrect crops, poor lighting and low confidence. Deploy React and Spring behind public TLS on measured Linux capacity with private FastAPI and MySQL. Pin releases and models, verify readiness and migrations, and maintain a rollback version and rehearsed local fallback.

Demonstrate physical QR/NFC access, Telugu assisted mode, a real label and correction, portion comparison, then evaluated produce with guidance. Show actual metrics and limits. Identify sample reports as examples if used for connectivity recovery.
