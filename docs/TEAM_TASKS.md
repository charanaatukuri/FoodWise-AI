# FoodWise AI team tasks

The confirmed GitHub repository is charanaatukuri/FoodWise-AI. Use the existing origin and main tracking branch. Proposed branches are names for future work after authorization. Review [API contracts](API_CONTRACTS.md), [wireframes](UI_WIREFRAMES.md) and [dependency matrix](DEPENDENCY_MATRIX.md) together before shared implementation.

| Member / branch | Ownership and assigned paths | Dependency | First acceptance criteria |
|---|---|---|---|
| 1. Technical lead · feature/integration-contract-checks | Contract review, integration fixtures, CI proposal, phone access. Own docs/ and tests/e2e/ integration cases, coordinate .github/workflows/ and hardware/. | Public/private envelopes, request ID and error-code sign-off with Members 2–4. | Demonstrate fixture review for successful upload, invalid media and unavailable OCR; record an NFC and QR phone check. CI eventually uses the checked-in wrapper. |
| 2. Frontend and accessibility · feature/frontend-guest-shell | Own frontend/ routes, locales, components and accessible input states. | Approved scaffold, locale keys, public health and upload contracts. Fixtures can substitute for a running service with explicit mock labeling. | Guest reaches scanner from a deep link, switches English/Telugu/Hindi, handles denied permission, and can read confirmation with keyboard and screen reader. |
| 3. Backend and database · feature/backend-health-upload | Own backend/ and future database/ migrations. Spring wrapper, health, validation, private client and request IDs. No persistence for scans in this slice. | Approved wrapper/dependencies and private health/OCR fixtures. Separate approval for any database work. | Wrapper builds and tests on Java 17; public liveness responds and upload forwards request ID and resolved locale, with tested 413/415/503/504 mapping. |
| 4. OCR, nutrition and voice · feature/ai-ocr-confirmation | Own ai-service/routes/, schemas/, ocr/, preprocessing/, nutrition/, ingredient_analysis/ and voice/ for OCR and related processing. | Agree labels with Member 6; approved Python dependencies and OCR weights for real inference. | Produce editable OCR fields with provenance; demonstrate nutritional scaling including zero vs missing, and record held-out numeric and allergen extraction results once data is approved. |
| 5. Testing and evaluation · feature/label-evaluation | Own device testing, the packet photo set and its results, and the demo rehearsal. First tasks are listed below. | An Android phone with Chrome, a USB cable, adb (Android platform-tools) on the laptop, and real packets. Coordinate with Members 2, 4 and 6. | The three first tasks are done, with results and failed cases written down. |
| 6. Data and recommendations · feature/data-reviewed-seed | Own data/, ai-service/recommendations/; coordinate glossary with Member 2. | Representative labels, reference sources and locale glossary review. | Provide reviewed starter ingredient cards and alternatives with units, restrictions, source/review dates and multilingual content. |

## First tasks for Member 5

1. **Test voice on a real Android phone** in English, Telugu and Hindi. Say the main commands in each language, such as "scan the packet", "read the results", "is this harmful" and "how many can I eat". Note the phone, the browser, what was said, what was heard and what FoodWise did.
   - HTTPS is not needed. Turn on USB debugging on the phone, plug it in by USB and start the app on the laptop.
   - Run `adb reverse tcp:5173 tcp:5173` and `adb reverse tcp:8080 tcp:8080`.
   - Open `http://localhost:5173` in Chrome on the phone. Chrome treats localhost as secure, so the microphone works.
   - Keep the phone online, because Chrome may use the internet to recognise speech.
2. **Collect 10–15 real packet photos.** Include the ingredient list, nutrition table and date. Mix small packets with packs of 500 g or more, different lighting and Indian languages. Write down the correct values for each, and get permission before sharing a photo. Keep the raw photos out of Git.
3. **Rehearse the demo** from start to finish on the phone and laptop that will be used. Time it, and agree what to do if the network, microphone or photo reading fails.

## Parallel start and integration order

1. **Review gate.** All owners agree on DTO shapes, UI copy keys, provenance, error outcomes and shared paths. Member 1 compiles contract examples. Members 3 and 4 agree on private routes and owner boundaries so the FastAPI foundation has a single writer. Get scaffold and downloads approved.
2. **Foundation.** Members 2 and 3 can scaffold different directories in parallel. Member 4 owns the minimal FastAPI service. Member 1 prepares fixture expectations and physical phone checks. Member 5 can collect packet photos and Member 6 can curate references without waiting on running services, subject to event and data permissions.
3. **First integration milestone.** Member 4 serves private health and a clearly labeled upload fixture; Member 3 routes the request; Member 2 shows progress, result/error and confirmation. Member 1 verifies the browser–Spring–FastAPI journey. Replace the mock only after real OCR weights and data are approved.
4. **Ingredient work.** Member 4 integrates OCR and nutrition while Member 6 adds reviewed content and recommendation rules. Member 5 measures the results on the packet photos. Member 2 verifies localization and accessibility.

Use short-lived branches and small reviewable pull requests once publishing is approved. Ask the producing and consuming owners to review shared contract changes. Track fixture provenance and keep weights, raw datasets, secrets and environments out of Git. Maintain the Phase 1 tracker and request phase review before advancing.
