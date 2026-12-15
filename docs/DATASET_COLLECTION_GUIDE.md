# Packaged-food label collection

Target approximately 40 distinct Indian packaged-food products for a small evaluation pilot. Seek English, Telugu, Hindi and mixed-language labels. Document gaps, especially in Telugu and mixed-script samples. This convenience sample cannot establish coverage of all Indian packaged foods.

## Private workspace

The approved path `C:\Users\jaswa\Documents\Jashu\FoodWise-AI-Evaluation` is a sibling of FoodWise AI, but Git discovers an enclosing `C:\.git` and refuses to inspect it because of ownership. Workspace creation is paused until a location can be verified outside Git. Do not put photographs in the proposed location while that boundary is unresolved.

```text
FoodWise-AI-Evaluation/
  raw/
    english/
    telugu/
    hindi/
    mixed/
  annotations/
    labels.jsonl
  manifests/
    products.jsonl
    rights.jsonl
  splits/
    v1.json
  derived/
  results/
```

Keep originals, derivatives, filled manifests for photographs, and results in this private workspace. Share access only within recorded permission scopes. The repository holds the tooling and small, clearly marked synthetic schema examples.

Once a private location is verified and approved, copy the empty [collection templates](evaluation-templates/) into it. Place `products.jsonl`, `rights.jsonl` and `collection-progress.csv` under `manifests/`, and `labels.jsonl` under `annotations/`. Keep `splits/` empty until genuine records are reviewed and file hashes verified.

## Phone collection checklist

- Pick roughly 40 distinct products across snacks, biscuits, cereals, instant foods, drinks, dairy and staple mixes. Assign one product ID across views, sessions, and derivatives. Do not count three views as three products.
- Aim for three useful shots when possible: a sharp overview, a readable close-up, and a challenging view. Between them capture ingredients, nutrition, any explicit or precautionary allergen statements, net quantity and serving information. Add another view if a panel is missing.
- Capture the clear views in diffuse light, then vary glare, shadows, angle, rotation or focus on selected views. Keep the clear reference and record only the scripts actually visible, including gaps in Telugu or mixed-language coverage.
- Use a plain background and exclude faces, receipts, personal labels and reflections. Disable location capture where possible. Use stable names such as `p001-s01-v01.jpg`, with the original extension, and retain the exact file bytes.
- Place each image in the corresponding private language folder. Record permission, redistribution conditions, and attribution before admitting it to evaluation. Transcribe the exact printed text and mark obscured regions unreadable on that view. Have a second reviewer check allergens, serving bases, numbers and units.

## Collection protocol

1. Assign a stable product ID to the specific product and formulation. Use one ID for its packaging views, captures across sessions, and derived versions. Closely related packaging with materially identical labels should be grouped together or excluded from the holdout. Record product variants and package sizes privately.
2. Take a legible reference view in diffuse light, then record close-ups of ingredients, nutrition panels, allergen and precautionary statements, net quantity, and serving information. Capture overlap when a section spans several frames. Assign each frame its own image ID and each capture session a session ID.
3. Add realistic secondary views for selected products. Record glare and reflections, shadows, slight rotation, focus blur, low contrast, overexposure, underexposure, and curved packaging. Preserve a legible reference so annotators can distinguish the obscured image from the printed label. Annotate an obscured field as unreadable on that image even if another view reveals it.
4. Use a neutral background and frame only the package. Keep faces, receipts, addresses, reflections of people, and unrelated background details out of frame. Disable location capture where possible and check metadata before any permitted redistribution. Preserve the original file bytes and record their SHA-256. Store any redaction, crop, or preprocessing output as a separately identified derivative.
5. Record photographer or source, date, evidence of evaluation permission, conditions for redistribution, and attribution requirements. Obtain or record the basis for permission before use. Public availability does not establish reuse rights. Log restrictive conditions even when internal evaluation is allowed, and keep underlying permission evidence private.
6. Have a second reviewer compare critical values and statements directly with the image. Flag ambiguous OCR ground truth, decimal separators, nutrition bases, and allergen text. Retain exact spellings and script. Freeze the reviewed snapshot before tuning on validation examples.

Synthetic fixtures test geometry, exposure and numerical behavior. They do not stand in for food photographs, verified nutrition values, script coverage, or OCR accuracy. Real permission-cleared photographs are needed for label typography, layout, packaging curvature, glint, and reading-order evaluation.

## Version 1 JSONL schema

Each file is UTF-8 JSONL with one JSON object per nonblank line. Use JSON escapes for embedded newlines. Each record includes integer `schema_version: 1`. IDs are case-sensitive ASCII letters, digits, hyphens or underscores, starting with a letter or digit and at most 64 characters. The synthetic examples in `ai-service/tests/fixtures/evaluation/` are metadata examples only. Their checksum corresponds to test bytes `abc`, with no package photograph attached.

| Record | Required fields and meaning |
|---|---|
| Product | `schema_version`, `product_id`. Each listed product has at least one annotated image. |
| Image identity | `schema_version`, `image_id`, `product_id`, `session_id`, `image_path`, `sha256`, `origin`, `source_image_id`. Use lowercase 64-digit SHA-256 and forward-slash relative paths under the workspace root. Origin is `photo`, `synthetic`, or `derived`. A derivative references an original image of the same product. Originals use a null source ID. Keep one canonical file per exact hash. |
| Image description | `dimensions` is an object with positive integer `width` and `height`, or null if unavailable. `languages` accepts `en`, `te`, `hi`, `und`. `scripts` accepts `Latn`, `Telu`, `Deva`, `Zyyy`. `conditions` accepts `clean`, `glare`, `shadow`, `rotated`, `blur`, `curved`, `low_contrast`, `overexposed`, and `underexposed`. Use arrays of distinct tags and include all observed languages and scripts. |
| Text and review | `ground_truth`, `ingredients`, `declared_allergens`, and `precautionary_allergens` are reading objects. `regions` stores polygons and reading order. `unreadable_region_ids` matches unreadable regions in order. `review_status` is `draft` or `reviewed`. `rights_id` refers to the rights manifest. |
| Nutrition | `nutrition` has `status` and `fields`. A present table contains fields with `name_printed`, numeric reading `value`, `unit`, `unit_printed`, `basis`, and `basis_printed`. Other statuses use an empty list. Canonical units are `g`, `mg`, `µg`, `kcal`, `kJ`, `%`, `IU`, `mL`. Canonical bases are `per_100_g`, `per_100_ml`, `per_serving`, `per_packet`. Preserve the actual header wording in the printed basis. |
| Quantities | `packet_quantity` and `serving_size` each have numeric reading `value`, `unit`, and `unit_printed`. Canonical units are `g`, `kg`, `mL`, `L`, and `piece`. |
| Rights | `schema_version`, `rights_id`, `image_id`, `source`, `collected_on` (YYYY-MM-DD), `permission_scope`, `redistribution_conditions`, `attribution`, `sha256`, `may_evaluate`, and `may_redistribute`. Flags are JSON booleans. Each record matches one annotation ID and hash. Derivatives cannot expand the original's redistribution permission. |

A reading stores `status` and `printed`. Numeric readings also store `normalized`. Preserve exact printed strings, including qualifiers, decimal precision, and native digits. A normalized value is an optional nonnegative ASCII decimal **string**. Use null when normalization would discard a qualifier or require guessing. The status values mean:

- `present`: observable text, preserved verbatim.
- `missing`: absent from the photographed section.
- `unreadable`: visible region, unreliable transcription.
- `unknown`: presence or interpretation cannot be established.
- `not_applicable`: field does not apply to this record.

Unavailable readings have null printed and normalized values. Canonical unit and basis fields also accept the four unavailable states. Their printed field may still carry legible but unclassified wording for `unknown`. An unreadable or missing allergen field does not assert that a product is allergen-free.

Each region has `id`, `order`, `polygon`, and reading object `text`. Use original stored raster coordinates, before orientation correction, with the top left at `(0,0)`, x increasing right, and y increasing down. Vertices are integer pixel-edge coordinates within `[0,width] × [0,height]`. List at least three distinct vertices around the boundary with nonzero area. A box is represented by four vertices. Do not repeat the first vertex. Region order starts at 1, is contiguous, and follows the JSON array. Review polygon shape and transcription manually.

## Validate and freeze

Run from `ai-service` in PowerShell after the private workspace is approved and the manifests exist.

```powershell
$root = 'C:\Users\jaswa\Documents\Jashu\FoodWise-AI-Evaluation'
$products = Join-Path $root 'manifests/products.jsonl'
$annotations = Join-Path $root 'annotations/labels.jsonl'
$rights = Join-Path $root 'manifests/rights.jsonl'
$split = Join-Path $root 'splits/v1.json'
..\.venv\Scripts\python.exe -m evaluation validate $root $products $annotations $rights --verify-files
..\.venv\Scripts\python.exe -m evaluation freeze $root $products $annotations $rights $split
..\.venv\Scripts\python.exe -m evaluation validate $root $products $annotations $rights --split $split --verify-files
```

File verification streams bytes to compare SHA-256 without decoding images. Metadata validation checks required fields, rights and product references, safe relative paths under the workspace, and duplicate IDs, paths and hashes. A reviewer must still verify the truth of permissions and annotations and detect near-duplicate photos across products.

The split ranks product IDs by SHA-256 of seed `foodwise-phase3a-v1`, a null separator, and the product ID. It assigns counts by largest remainder at **70% development, 15% validation, and 15% held-out**, resolving ties in that order. Forty products give **28 / 6 / 6**. Language counts are per image and can overlap. The mixed count includes images with more than one known language or script. Inspect coverage before freezing. The split file stores a fingerprint of the metadata and is created exclusively. Preserve the frozen files. Corrections require a separately named and recorded dataset revision, with a new holdout decision if evaluation membership changes.
