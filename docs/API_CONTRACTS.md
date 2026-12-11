# FoodWise AI API contracts

Phase 1 contract for review. **Every request and response below is a mock fixture.** Names, values, identifiers, model versions and weather are illustrative. Fixtures in an application must carry an unmistakable demo label and stay out of production data.

## Transport and ownership

React calls Spring on the same origin under /api. Spring validates requests, generates a request ID, calls one private FastAPI service, and owns database and external provider access. FastAPI owns OCR, analysis, calculation, ranking, image inference and storage-rule evaluation. The browser never calls FastAPI directly. Configure network access so only the backend and operations tooling can reach it. Spring propagates X-Request-Id and the resolved Accept-Language. Never put images, label text, allergy preferences, locations or secrets in logs. Guest state stays in memory across the flow and images expire with the request. No guest account or saved database scan is required.

- JSON uses camelCase and UTF-8. Uploads use multipart/form-data, repeated images parts (or one image part for freshness) and one metadata part of type application/json. React lets the browser set the multipart boundary.
- Resolve Accept-Language by quality order and canonical base language en, te or hi. Fall back to en for unsupported preferences. Include Content-Language and Vary: Accept-Language on localized responses. Stable codes and identifiers stay identical across locales. React translates UI and operational messageKey values. Reviewed findings and explanations use localized text with an explicit locale when a reviewed translation is unavailable. The UI labels any fallback and does not speak English with a Telugu/Hindi voice by default. Keep label text and evidence in the original script. OCR script selection is independent.
- Success envelope fields are requestId, locale, warnings (array of objects with code, messageKey and optional params), and data. Error envelope has requestId, locale and error containing code, messageKey, retryable and fieldErrors (array of path, code and messageKey). Unknown fields and invalid enum values are rejected. Locale and content provenance are never treated as confidence.
- Proposed limits for initial testing: 1–3 label images or one produce image, up to 5 MiB each, at most 16 MiB per request, JPEG/PNG/WebP validated by signature and safe decode, at most 20 megapixels per decoded image. Reject oversized or invalid inputs before inference. The public and private services enforce limits. Manual entry and JPEG re-capture are fallbacks for unsupported formats.
- Starting timeout budgets are 30 seconds for OCR/inference through Spring and 3 seconds for weather. Confirm by measurement. Cap concurrent image work. User retry may resend a read-only request. No automatic retry of heavy upload/inference. Clear temporary files after success, failure or timeout.

| Status | Meaning | Example code |
|---|---|---|
| 200 | Result including a well-formed inconclusive outcome | OCR recapture, uncertain freshness, weather unavailable |
| 400 | Malformed JSON/multipart or missing part | MALFORMED_REQUEST |
| 413 | Upload/resource size limit | IMAGE_TOO_LARGE |
| 415 | Unsupported or mismatched media | UNSUPPORTED_IMAGE_TYPE |
| 422 | Structurally valid request with invalid field or combination | INVALID_QUANTITY |
| 429 | Rate/concurrency limit | TOO_MANY_REQUESTS; include Retry-After when known |
| 503 | Required capability unavailable | OCR_UNAVAILABLE, MODEL_UNAVAILABLE |
| 504 | Required upstream exceeded its deadline | ANALYSIS_TIMEOUT |

```json
{"requestId":"mock-err","locale":"te","error":{"code":"INVALID_QUANTITY","messageKey":"errors.invalidInput","retryable":false,"fieldErrors":[{"path":"/consumption/amount","code":"POSITIVE_REQUIRED","messageKey":"errors.quantityPositive"}]}}
```

## Public and private route map

| Public Spring route | Private FastAPI route | Content |
|---|---|---|
| GET /api/health/live | GET /health/live | Independent process status |
| GET /api/health/ready | GET /health/ready | Configured capability readiness |
| POST /api/food/scan | POST /internal/v1/ocr | Multipart label images |
| POST /api/food/analyze | POST /internal/v1/ingredients | Confirmed evidence and initial portion |
| POST /api/food/nutrition | POST /internal/v1/nutrition | Recalculate with confirmed nutrition |
| POST /api/food/alternatives | POST /internal/v1/alternatives | JSON ranking parameters |
| POST /api/food/compare | POST /internal/v1/compare | JSON foods and selected portions |
| POST /api/freshness/predict | POST /internal/v1/freshness | One multipart produce image |
| POST /api/freshness/storage | POST /internal/v1/storage | JSON crop and storage context |
| GET /api/weather | None | Spring calls Open-Meteo |
| GET /api/languages | None | Supported locales |
| GET /api/access/qr | None | Allowlisted URL for client-side QR |
| POST /api/voice/intent | None initially | Spring accepts optional transcript intent matching |

Private POST requests use the same input fields and HTTP/response envelope as their public counterparts. Spring strips unrecognized data and user-supplied diagnostic fields, maps private errors to public codes, and exposes no upstream stack traces. Private health uses the same response form. Public liveness measures Spring only. Public readiness consults private readiness with a short timeout and reports only named capabilities. The configured required profiles determine status 503; pending MVP capabilities are disabled and optional weather failure does not fail readiness.

## Label scan and correction

POST /api/food/scan requires images and metadata such as:

```json
{"ocrLanguage":"auto"}
```

ocrLanguage is auto, en, te or hi. File index and normalized [x,y,width,height] bounds point to the source region when available. Bounds lie within [0,1]. OCR confidence values, if available, refer to extraction only. status values are review_required and retake_recommended. Each extraction path points into the validated report input. Unknown fields use a null value. Correction happens in React with original text alongside editable values. The browser submits the reviewed structure to /food/analyze; no separate OCR correction record is needed. Manual entry follows the same structure.

```json
{"requestId":"mock-01","locale":"en","warnings":[{"code":"CHECK_UNIT","messageKey":"ocr.checkUnit"}],"data":{"status":"review_required","pages":[{"imageIndex":0,"rawText":"Example snack; sugar 10 g per 100 g; contains milk","qualityIssues":[]}],"fields":[{"path":"/label/productName","rawText":"Example snack","value":"Example snack","confidence":0.94,"imageIndex":0,"bounds":[0.1,0.1,0.5,0.1],"requiresConfirmation":false},{"path":"/label/nutrition/nutrients/totalSugar","rawText":"10 g","value":{"value":"10","unit":"g"},"confidence":0.66,"imageIndex":0,"bounds":[0.1,0.5,0.4,0.1],"requiresConfirmation":true},{"path":"/label/allergenText","rawText":"contains milk","value":"contains milk","confidence":0.84,"imageIndex":0,"bounds":[0.1,0.7,0.4,0.1],"requiresConfirmation":true}]}}
```

## Ingredients, allergens and consumption

POST /api/food/analyze accepts label plus optional consumption. label includes productName (optional up to 200 chars), ingredientText and allergenText (each nullable, max 4,000 and 1,000 chars respectively), optional packageSize and servingSize as amount/unit, optional servingsPerPacket decimal, and optional nutrition. At least one ingredient, allergen or nutrition input must be supplied. Confirm reviewed fields before submission. Missing fields stay null. The report includes ingredient matches, allergen findings, coverage, and nutrition when available. An empty array of findings does not assert absence. Ingredient matches may be confirmed, ambiguous or unknown. Findings distinguish declared, precautionary and ingredient_match evidence. Each ingredient card contains original, ingredientId (nullable), match, displayName, purpose (nullable), additiveCode (nullable), considerations and sourceIds. A consideration carries localized text, applicablePopulation (nullable), uncertainty (nullable), and sourceIds. Returned source references contain sourceId, title, url, and reviewedOn (ISO date); cards cite sourceIds. Missing or uncertain clinical claims stay absent.

```json
{"label":{"productName":"Example snack","ingredientText":"Rice, milk powder","allergenText":"Contains milk","packageSize":{"amount":"50","unit":"g"},"servingSize":null,"nutrition":{"basis":"per_100_g","nutrients":{"totalSugar":{"value":"10","unit":"g"},"fibre":{"value":null,"unit":"g"},"transFat":{"value":"0","unit":"g"}}},"reviewed":true},"consumption":{"mode":"full_packet"}}
```

```json
{"requestId":"mock-02","locale":"en","warnings":[],"data":{"knowledgeVersion":"fixture","ingredients":[{"original":"milk powder","ingredientId":"fixture-milk","match":"confirmed","displayName":"Milk powder","purpose":null,"additiveCode":null,"considerations":[],"sourceIds":[]}],"allergens":{"coverage":"partial","findings":[{"allergenId":"milk","evidence":"declared","originalText":"Contains milk","messageKey":"allergens.declared"}]},"nutrition":{"status":"calculated","nutrients":{"totalSugar":{"value":"5","unit":"g"},"fibre":{"value":null,"unit":"g"},"transFat":{"value":"0","unit":"g"}}},"sources":[]}}
```

POST /api/food/nutrition accepts label containing the same nutrition, package and serving fields plus consumption. Each nutrient name is a stable key (energy, protein, carbohydrates, totalSugar, addedSugar, totalFat, saturatedFat, transFat, sodium, fibre and other agreed declared nutrient keys). Each entry is a nonnegative base-10 decimal string or null and a compatible unit (kcal/kJ for energy, g/mg for mass). Bounds for decimal input are up to 9 integer and 6 fractional digits. Canonicalize comparable units and retain declared values. Compute with decimal arithmetic and round only for display. Normalize basis to per_100_g, per_100_ml or per_serving. A missing row and an explicit null are unavailable; zero remains measurable mock data. Never convert mass to volume without a separately reviewed density source. If fields are valid but incomplete, return status needs_input, keep all calculated fields unavailable, and identify requiredFields. If /analyze has no nutrition/consumption, return nutrition null. Conflicting package/serving values require user correction. Modes: full_packet and half_packet take no extra fields; per_serving takes no fields; custom uses positive amount and g, ml or serving unit; multiple_packets uses positive integer count. An applicable volume/mass or serving basis is required for conversion.

```json
{"label":{"nutrition":{"basis":"per_serving","nutrients":{"sodium":{"value":"125","unit":"mg"}}}},"consumption":{"mode":"full_packet"}}
```

```json
{"requestId":"mock-03","locale":"en","warnings":[{"code":"MISSING_CONVERSION_INPUT","messageKey":"nutrition.needsServingCount"}],"data":{"status":"needs_input","requiredFields":["label.servingsPerPacket"],"nutrients":{"sodium":{"value":null,"unit":"mg"}}}}
```

## Recommendations and comparison

POST /api/food/alternatives receives categoryId, optional preparationId and intendedUseId, optional nutrition (same basis schema), and preferences containing optional dietTags and excludedAllergenIds from an agreed catalogue. Keep preferences request-scoped. Filter first and treat unknown coverage conservatively when an allergen is excluded. Return ranked options with reviewed suggestedPortion, reason message keys, nutrient basis, missingFields and sourceIds. A successful empty result carries an explanatory warning. Use facts about the quantities selected rather than a universal health score.

```json
{"categoryId":"snacks","preparationId":"fried","intendedUseId":"snack","preferences":{"excludedAllergenIds":["milk"],"dietTags":[]}}
```

```json
{"requestId":"mock-04","locale":"en","warnings":[],"data":{"rankingVersion":"fixture","options":[{"optionId":"fixture-makhana","displayName":"Roasted makhana","suggestedPortion":{"amount":"30","unit":"g"},"reasonKeys":["alternatives.sameUse"],"nutrition":null,"missingFields":["nutrition"],"sourceIds":[]}],"sources":[]}}
```

POST /api/food/compare accepts 2–4 items, each with unique itemId, displayName, label nutrition/portion fields and consumption. Scale each selected quantity before comparing, use canonical units, and calculate differences only when both values exist. Return comparison rows with an itemId-to-value map and explicit nulls. Mark reviewed estimates and input declarations separately. A failed conversion for one item does not erase valid values for others.

```json
{"items":[{"itemId":"a","displayName":"Example A","label":{"nutrition":{"basis":"per_100_g","nutrients":{"totalSugar":{"value":"10","unit":"g"}}}},"consumption":{"mode":"custom","amount":"50","unit":"g"}},{"itemId":"b","displayName":"Example B","label":{"nutrition":{"basis":"per_100_g","nutrients":{"totalSugar":{"value":null,"unit":"g"}}}},"consumption":{"mode":"custom","amount":"30","unit":"g"}}]}
```

```json
{"requestId":"mock-05","locale":"en","warnings":[],"data":{"rows":[{"nutrient":"totalSugar","unit":"g","values":{"a":"5","b":null},"difference":null}]}}
```

## Freshness, weather and storage

POST /api/freshness/predict accepts one image with metadata containing cropId. For MVP use a known crop catalogue; known crops outside deployed model coverage return unsupported. Unknown identifiers produce 422. outcome is fresh_looking, visibly_spoiled, uncertain or unsupported, with deteriorating added only after validation. Include modelVersion when inference was attempted, image quality flags and reason codes. Uncertainty is a valid outcome. This route makes no shelf-life or consumption-safety decision.

```json
{"cropId":"apple"}
```

```json
{"requestId":"mock-06","locale":"en","warnings":[{"code":"LOW_IMAGE_QUALITY","messageKey":"freshness.retake"}],"data":{"cropId":"apple","outcome":"uncertain","modelVersion":"fixture","reasonCodes":["LOW_IMAGE_QUALITY"],"qualityFlags":["BLUR"]}}
```

GET /api/weather accepts either a configured cityId or consented coarse lat/lon and consent=true. Latitude and longitude must be in range, with at most two decimal places; redact coordinates from access logs. Spring returns weather observed or forecast time, provider, units and status. On provider timeout or missing data return status unavailable and conditions null, allowing guidance to continue. Never infer indoor or refrigerator conditions from weather.

```json
{"requestId":"mock-07","locale":"en","warnings":[],"data":{"status":"available","conditions":{"provider":"Open-Meteo","timestamp":"2026-12-11T12:00:00Z","outdoorTemperatureC":25,"outdoorRelativeHumidityPct":58}}}
```

POST /api/freshness/storage accepts cropId, optional cutState (whole, cut, unknown), storageMethod (ambient, refrigerated, frozen, unknown), optional nonnegative ageDays (up to 3650), optional measuredStorageTemperatureC (-50 to 70) and optional visibleOutcome. Decisions use reviewed storage rules and reported conditions. Weather is a separate UI block. For an unsupported or unmatched rule return guidance empty and a reason. Guidance entries carry ruleId, localized title and text, and sourceIds. A conditional window contains minimum, maximum, unit, applicableConditions and sourceIds when supported, otherwise null. Return source citations and a reason if unavailable.

```json
{"cropId":"apple","cutState":"whole","storageMethod":"unknown","ageDays":null,"measuredStorageTemperatureC":null,"visibleOutcome":"uncertain"}
```

```json
{"requestId":"mock-08","locale":"en","warnings":[],"data":{"guidance":[],"conditionalWindow":null,"reasonCodes":["STORAGE_CONDITIONS_UNKNOWN"],"sources":[]}}
```

## Health, entry and localization examples

GET health routes accept no body. Liveness uses status up. Readiness reports ready or degraded for enabled capabilities with ready, unavailable or disabled values per capability. Return 503 when an enabled required capability is unavailable.

```json
{"requestId":"mock-09","locale":"en","warnings":[],"data":{"status":"ready","capabilities":{"ocr":"ready","freshness":"disabled","weather":"disabled"}}}
```

GET /api/languages returns languages with code and nativeName. GET /api/access/qr?target=assisted&lang=te accepts only known targets (home, ingredients, freshness, assisted, install) and supported locale codes; generates an HTTPS URL against the configured public origin. POST /api/voice/intent optionally accepts a transcript of at most 200 characters and locale. Return a stable intent from scan_ingredients, scan_freshness, read_report, change_language or clarify and an array of choice keys for clarification. UI buttons work independently.

```json
{"requestId":"mock-10","locale":"te","warnings":[],"data":{"languages":[{"code":"en","nativeName":"English"},{"code":"te","nativeName":"తెలుగు"},{"code":"hi","nativeName":"हिन्दी"}]}}
```

```json
{"requestId":"mock-11","locale":"te","warnings":[],"data":{"url":"https://foodwise.example/assisted?lang=te"}}
```

```json
{"requestId":"mock-12","locale":"hi","warnings":[],"data":{"intent":"clarify","choiceKeys":["voice.scanIngredients","voice.scanFreshness"]}}
```

Before parallel work, Members 1–4 review the endpoint map, example DTOs and translation keys. Validate success/error fixtures against both sides of the contract and include denied permissions, zero vs missing, OCR corrections, uncertain images, and weather outages in integration tests.
