# FoodWise AI API contracts

The original Phase 1 examples remain mock fixtures. The Phase 3J.1 text-analysis section documents a working endpoint and uses illustrative manual text. The guest scanner uses the configured Windows OCR worker.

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

### Implemented routes

| Public Spring route | Private FastAPI route | Content |
|---|---|---|
| GET /api/health/live | GET /health/live | Independent process status |
| GET /api/health/ready | GET /health/ready | Configured capability readiness |
| POST /api/food/scan | POST /internal/ocr/raster | Multipart guest input, one bounded RGB raster per private call |
| POST /api/food/text-analysis | POST /internal/v1/text-analysis | Implemented manual label text with optional consumption |
| GET /v3/api-docs | GET /openapi.json | Each service exposes its own OpenAPI document |

### Planned routes

| Public Spring route | Private FastAPI route | Content |
|---|---|---|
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

The implemented POST routes validate their documented request schemas. Both text-analysis boundaries reject unknown fields, including caller-supplied provenance or diagnostics, with HTTP 422. The scanner also rejects unknown fields in its metadata JSON. Spring maps private failures to public error codes and omits upstream stack traces. Public liveness measures Spring only. Public readiness consults FastAPI with a short timeout and returns HTTP 503 when the configured OCR capability is unavailable.

## Phase 3J.1 manual text analysis

`POST /api/food/text-analysis` is the guest entry point. Spring forwards the validated body to `POST /internal/v1/text-analysis` on the private FastAPI service. Neither route requires an account or MySQL.

- Use UTF-8 `application/json`, with optional `charset=UTF-8` and identity content encoding. Both boundaries cap the request at **128 KiB** and count at most **16,384 Unicode code points** of nonblank label text. The wire-size cap also applies when text is JSON-escaped. Duplicate JSON keys, invalid UTF-8, trailing JSON and unknown fields are rejected. The server sets `source` to `manual`.
- Send `text` and optionally `consumption`. Omit it or send `null` to skip consumption. When present, it must contain exactly `amount` and `unit`. Amount is a nonnegative decimal **string**, with up to seven integer digits and six fractional digits, no exponent, no sign and no redundant leading zero. Accepted units are `packets`, `servings`, `g` and `mL`. Maxima are 10,000 packets or servings and 1,000,000 g or mL. Zero is allowed. Units are case-sensitive.
- Both services admit at most two concurrent text requests per process, separately from image admission. Spring has a two-second upstream connect timeout and a ten-second text response deadline, with no automatic retry. Both services cap the encoded result at 4 MiB. Spring checks upstream correlation, schema version, provenance, echoed text, section structure and decimal encoding.
- Success uses the existing `requestId`, `locale`, `warnings` and `data` envelope. Inside `data`, existing schema-v1 keys retain their snake_case names. These include `schema_version`, `status`, `source`, `original_text`, `normalized_text`, `ingredients`, `allergens`, `nutrition`, `whole_packet`, `consumption` and orchestration `warnings`. Sections have their own `status` and `data` with evidence and warnings. Status is `complete`, `partial`, `unavailable` or `ambiguous`. Decimal values remain strings. Source spans index Unicode code points in `original_text`, and are end-exclusive. Unresolved evidence can accompany HTTP 200. An absence claim remains printed evidence.
- Allergen statements can include `alternative_groups`. Each group has candidate `allergens` and `unresolved_terms`. The parent statement retains its declaration kind, original text and span. Candidate alternatives do not appear in the parent `allergens` list and produce an `ambiguous_allergen_alternatives` warning.
- Explicit net weight and volume declarations carry `expected_dimension`. A contradictory printed unit remains in `amount` as evidence and produces a `contradictory_package_unit` warning. Calculations that depend on the disputed net quantity are withheld. Independent results can remain available.
- Ingredient candidates include the matched identity, selected functional classes and references. The catalog version identifies the data snapshot independently of the response schema. Telugu and Hindi aliases are FoodWise-authored lookup terms. Citations support the underlying identities, codes or functional classes within their stated scope.
- `ingredients.data.ingredients[].health` holds localized findings, limitations and sources for a confirmed identity, and `null` otherwise. Nested ingredients follow the same rule.
- `allergens.data.ingredient_evidence` lists allergens matched from ingredient names. It stays separate from printed `statements`. `sulphite` is also matched from INS or E codes 220–228. INS 322 alone never names an allergen.
- A printed salt row is returned as the nutrient `salt`, separate from `sodium`. The service does not convert one into the other.
- Nutrition values without a printed basis have `basis: "unknown"` and an `unknown_basis` warning. When the text has no ingredients heading and no ingredient list, `ingredients.data.warnings` contains `no_ingredient_list`.
- `GET /api/food/barcode/{code}` accepts 8, 12 or 13 digits. `data` has `barcode`, `productName`, `brands`, `quantity`, `labelText`, `missing`, `omitted`, `source` (`open_food_facts`) and `savedOn` (a date for a saved copy, else `null`). Send `labelText` to the text-analysis route. Errors are `INVALID_BARCODE` (422), `PRODUCT_NOT_FOUND` (404), `TOO_MANY_REQUESTS` (429) and `PRODUCT_LOOKUP_UNAVAILABLE` (503).
- `nutrition.data.printed_dates` lists labelled dates with `kind`, `status` (`read`, `calculated` or `unreadable`), an ISO `date` or `null`, `precision` and `order_assumed`. `date_warnings` lists conflicts. Clients must ask the user to confirm a date before showing a countdown.
- Responses include `X-Request-Id`, `Content-Language`, `Vary: Accept-Language` and `Cache-Control: no-store`. The services process text in memory. Keep label text in the JSON body and keep body logging disabled at gateways and proxies.

Illustrative manual request:

```json
{
  "text": "Ingredients: Citric acid\nAllergens: milk\nNutrition Facts: per packet\nProtein 4.25 g",
  "consumption": {"amount": "0.5", "unit": "packets"}
}
```

Response excerpt, with other sections and nested evidence omitted:

```json
{
  "requestId": "c319fea9-7d36-4189-b3c8-5239592e811a",
  "locale": "en",
  "warnings": [],
  "data": {
    "schema_version": 1,
    "status": "complete",
    "source": "manual",
    "consumption": {
      "status": "complete",
      "data": {
        "requested": {"amount": "0.5", "unit": "packets"},
        "normalized_amount": "0.5",
        "normalized_unit": "packets",
        "nutrients": [{"nutrient": "protein", "status": "value", "unit": "g", "value": "2.125"}]
      }
    }
  }
}
```

| HTTP | Error code | Condition |
|---|---|---|
| 400 | `MALFORMED_REQUEST` | Invalid JSON, encoding or duplicate keys |
| 413 | `REQUEST_TOO_LARGE` | Declared or streamed body exceeds the byte cap |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | Unsupported media type or encoding |
| 422 | `INVALID_INPUT` | Invalid fields, text, quantity or unit |
| 422 | `ANALYSIS_RESULT_TOO_LARGE` | Result exceeds the response cap |
| 429 | `TOO_MANY_REQUESTS` | Both text admission slots are occupied |
| 503 | `ANALYSIS_UNAVAILABLE` | Private service failure or unexpected response |
| 504 | `ANALYSIS_TIMEOUT` | Spring's upstream response deadline expired |

Errors use the existing envelope with generic message keys and no copy of the submitted text or upstream body. Loopback operation remains the supported deployment. Per-process limits do not replace public ingress limits, connection deadlines, abuse controls or private-service network isolation.

## Label scan and correction

POST /api/food/scan requires images and metadata such as:

```json
{"ocrLanguage":"auto"}
```

The accepted language selections are `auto`, `en`, `te` and `hi`. Spring validates the multipart request, decodes each page and sends an FWR1 raster to the private route with its OCR language selection and request ID. A successful response has `data.mock=false`. Pages are in upload order. Each page carries its zero-based image index, raw text, recognition models, quality issues and available analysis. Read the original text when checking units, additive codes and warnings. Recognition model IDs specify the requested scripts and do not identify the language of individual words.

Analysis uses the existing schema-v1 engine with server-assigned OCR provenance. Evidence offsets refer to the individual page. OCR can miss, reorder or misread label content. Review the transcription before drawing conclusions. Manual text analysis remains available independently. See the [Windows integration check](WINDOWS_LABEL_OCR.md#guest-backend-verification).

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
