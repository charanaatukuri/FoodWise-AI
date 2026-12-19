# FoodWise AI

FoodWise AI is a guest-first food label analysis prototype by VISIONARY6. Paste printed label text to review ingredients, allergen declarations, nutrition and optional consumption totals in English, Telugu or Hindi. Packaged-food image uploads use the configured Windows OCR runtime and return page text for review. Use synthetic or non-sensitive inputs for loopback development.

| Directory | Role |
|---|---|
| frontend/ | React, Vite and Tailwind. Standard and assisted text analysis, image upload and voice help. |
| backend/ | Java 17 and Spring Boot. Guest health, validated image upload and manual text analysis API. |
| ai-service/ | Private FastAPI service with a manual label analysis engine, small cited ingredient catalog and private raster OCR endpoint. |
| docs/ | [Plan](docs/DEVELOPMENT_PLAN.md), [progress](docs/DEVELOPMENT_PROGRESS.md), [contracts](docs/API_CONTRACTS.md), [wireframes](docs/UI_WIREFRAMES.md) and [dependencies](docs/DEPENDENCY_MATRIX.md). |

## Prerequisites and installation

Use PowerShell from the repository root with Python 3.12.10, Temurin 17.0.21.1+2 and Node.js 26.13.0 LTS with npm. Set `JAVA_HOME` to the patched JDK directory and verify it with the Maven Wrapper. The first wrapper run downloads Maven 3.9.16 and verifies its configured SHA-256. Dependency installation and the first backend build require network access.

```powershell
# On a fresh Windows checkout, create the environment once.
py -3.12 --version
py -3.12 -m venv .venv
$foodwisePython = '.\.venv\Scripts\python.exe'
& $foodwisePython -m pip install --only-binary=:all: -r ai-service/requirements-dev.txt -r ai-service/requirements-preprocess.txt

Push-Location frontend
npm.cmd ci
Pop-Location

Push-Location backend
.\mvnw.cmd --version
.\mvnw.cmd clean verify
Pop-Location
```

Confirm `py -3.12 --version` reports 3.12.10 for the reproduced Windows baseline. For runtime-only Python setup, install `ai-service/requirements.txt` instead. The full test setup also installs NumPy for offline preprocessing tests. Both use the committed Python constraints. The frontend uses `package-lock.json`, and the Spring Boot parent and overrides in `backend/pom.xml` manage Java dependencies.

On the workstation that ran Phase 3J.6A, use the validated Python interpreter below. The original project `.venv` serves as a rollback environment on that workstation. Use the fresh-checkout commands to reproduce the candidate on another computer.

```powershell
$foodwisePython = Join-Path $env:LOCALAPPDATA 'FoodWiseTools\foodwise-phase-3j6a-py312\Scripts\python.exe'
& $foodwisePython --version
& $foodwisePython -m pip check
```

## Run locally

Use three PowerShell terminals, initially at the repository root. Set `$foodwisePython` in the first terminal using the path for your environment above. The default guest flow uses loopback addresses and starts without MySQL credentials. The environment examples document optional overrides.

```powershell
# Terminal 1. Private AI service
& $foodwisePython -m uvicorn main:app --app-dir ai-service --host 127.0.0.1 --port 8000 --no-access-log
```

```powershell
# Terminal 2. Public API on loopback
Set-Location backend
.\mvnw.cmd spring-boot:run '-Dspring-boot.run.profiles=default'
```

```powershell
# Terminal 3. React
Set-Location frontend
npm.cmd run dev -- --host 127.0.0.1 --strictPort
```

Open [FoodWise AI](http://127.0.0.1:5173) or [assisted mode](http://127.0.0.1:5173/assisted?lang=te). Spring listens on 8080 and serves [/api/health/live](http://127.0.0.1:8080/api/health/live), [/api/health/ready](http://127.0.0.1:8080/api/health/ready) and [/v3/api-docs](http://127.0.0.1:8080/v3/api-docs). FastAPI listens privately on 8000 with [/health/live](http://127.0.0.1:8000/health/live), [/health/ready](http://127.0.0.1:8000/health/ready), and [/openapi.json](http://127.0.0.1:8000/openapi.json). The browser uses /api through the Vite proxy. Stop the local services with Ctrl+C. If a proposed port is already in use, either stop the owner-approved process or change the service and its corresponding caller together.

Open [manual label analysis](http://127.0.0.1:5173/analyze/text) or [assisted manual analysis](http://127.0.0.1:5173/assisted/analyze/text). Paste label text and optionally enter a consumed quantity. The browser calls `POST /api/food/text-analysis` through the proxy. Spring forwards it to the private `POST /internal/v1/text-analysis` route. See the [API contract](docs/API_CONTRACTS.md#phase-3j1-manual-text-analysis) for an example.

On the result screen, select **Compare with another packet** to add a second label and see both side by side. The comparison stays in memory and is cleared by a page refresh.

## Test

```powershell
& $foodwisePython -m pip check
& $foodwisePython -m pytest ai-service/tests

Push-Location backend
.\mvnw.cmd -B -ntp clean verify
Pop-Location

Push-Location frontend
npm.cmd run build
npm.cmd test
Pop-Location
```

With all services running, select a language, open Scan packaged food, and upload a JPEG, PNG or WebP test image. The page should display recognized text or a retake message. The smoke script under tests/ additionally uses a local headless Chrome session with a loopback DevTools port to exercise guest entry, real browser input, upload validation, and the FastAPI-offline path.

For the browser smoke run, launch Chrome with a fresh, dedicated temporary user-data directory. The script expects the language chooser on first entry. Use a disposable path for the generated PNG and remove the temporary profile and image after stopping that Chrome session.

## Put it online

For the demo, the website runs on GitHub Pages and both services run on Render's free plan. Follow [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). Reading label photos works only on Windows, so it does not work online.

## Optional MySQL foundation

The default app and Linux CI run without MySQL, even with the JDBC driver installed. Use the `mysql` profile for the Spring read-only language repository and `mysql-migrate` for a separate, non-web migration run. The profiles accept only loopback URLs targeting `foodwise_dev` or `foodwise_test`. Do not enable both together.

Set the corresponding variables from [backend/.env.example](backend/.env.example) in the launching PowerShell process. Spring does not load this example file. Enter passwords privately via your local secret store or PowerShell 7 masked input such as `$env:FOODWISE_DB_PASSWORD = Read-Host -MaskInput 'FoodWise runtime password'`. Avoid command arguments or committed files containing secrets. Remove the process variables or close that terminal afterward.

After separate approval for provisioning, migrations and test writes, follow [the MySQL setup guide](docs/MYSQL_SETUP.md). From `backend/`, use the wrapper:

```powershell
# Dedicated migration credentials, authorized schema only
.\mvnw.cmd spring-boot:run '-Dspring-boot.run.profiles=mysql-migrate'

# Runtime credentials in a separate terminal
.\mvnw.cmd spring-boot:run '-Dspring-boot.run.profiles=mysql'

# Test-only credentials, after foodwise_test is migrated
.\mvnw.cmd -B -ntp '-Dtest=MySqlPersistenceIT' '-Dfoodwise.mysql.it=true' test
```

## Ingredient names and credit

Ingredient names from Open Food Facts, ODbL. The file `ai-service/ingredients/off_taxonomy_v1.json` is a derived database under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). See its [licence note](ai-service/ingredients/OFF_TAXONOMY_LICENCE.md).

FoodWise looks in its own checked catalog first, then in these names. A name found only in Open Food Facts shows a category and no health information. The app reads the bundled file and never downloads it. To refresh it, run this command and review the changes before committing:

```powershell
.\.venv\Scripts\python.exe ai-service\scripts\build_off_taxonomy.py
```

## Is this food harmful to eat?

Every result starts with one plain answer: do not eat this, harmful if you eat the whole packet, only occasionally, we cannot tell, or OK in normal amounts for most adults. It uses only what the label prints: dates, allergens you saved, nutrient levels and daily limits. It is general information, not medical advice, and it cannot tell whether food has gone bad.

## Voice

Press the voice button and speak in the app language. English, Telugu and Hindi each have their own commands. Ask "What can I say?" for examples. Every action also works by touch and keyboard. Wait for "Speak now", because the browser needs a moment to open the microphone. Your words appear as you speak, and FoodWise acts after a short silence. Telugu and Hindi also work in English letters, such as "homeki vellu". If FoodWise understands only part of a command, it offers up to four numbered buttons. Press one or say its number.

Open "Voice settings" from the bottom of any page to turn voice off, to have results read without being asked, to choose whether FoodWise listens for your answer by itself, or to choose the speaking speed. The choices stay on the device.

Voice can open every screen, go home or back, add an allergy after you confirm it, change the language, turn simple mode on or off, and speak slower or faster. It can also read a result and answer questions about nutrients, allergens and dates. On the scan page it can open the barcode camera, turn or replace the last photo, read the label, analyze it and compare two packets. A label photo still needs one press: voice moves to the photo button and says its name.

- Listening uses the browser's Web Speech API. A browser without it shows a short note in place of the button.
- FoodWise never records, stores or receives audio. The browser may send it to its maker to turn it into text. Chrome normally does this, so listening there needs the internet.
- After FoodWise asks a question aloud, it listens for your answer for up to 6 seconds, after a soft chime. This starts only once you have pressed the microphone since opening the page, and can be turned off.
- The microphone needs `localhost` or HTTPS.
- To check what was heard, open the browser console (F12). Each transcript is shown as `[FoodWise voice]`. It stays on the device.
- Spoken replies need a voice for the language on the device. Without one, replies appear as text only.
- Real Telugu, Hindi and English speech has not been tested on a phone yet. Recognition and voices depend on the device and browser.

## Current limits

Manual analysis uses the text you provide and a small identity catalog. The result can be incomplete or ambiguous. Printed allergen claims and ingredient identities do not establish food safety. "My allergies" keeps the chosen allergens in this browser only and compares them with each result. If nothing matches but the label has a "free from" claim, it says the check is uncertain. Physical-phone and screen-reader testing, representative real-label evaluation and teammate reproduction remain open. The online demo does not have all the controls below, so do not treat it as a finished public service. See the [development progress](docs/DEVELOPMENT_PROGRESS.md) for verification results.

Spring admits at most two concurrent scanner uploads per process, before multipart parsing. A request arriving while both slots are occupied receives HTTP 429 with a request ID and localized retry guidance. Uploads are limited to three images, 5 MiB per image, 16 MiB per multipart request, and 20 million pixels per image.

A finished public service requires additional ingress controls. Enforce upload size, body and header deadlines, connection and request rates, and service-wide concurrency at the reverse proxy. Verify multipart part and header limits and rejected-body draining with the deployed connector. Measure memory usage with two maximum-size accepted uploads, restrict public API documentation and management routes, and keep FastAPI private. Review npm, Python, and Maven advisories and select compatible patched versions before exposure.

The current embedded Tomcat defaults allow 50 multipart parts, 512 bytes of headers per part, and 2 MiB of rejected-body draining. An oversized fixed-length request that keeps writing after rejection can see a connection reset. Verify a client-readable HTTP 413 at the deployment ingress.

The label gateway decodes supported images in memory and caps uploads before forwarding. Spring sends bounded RGB rasters to the private Windows OCR worker. NFC/QR/PWA and accounts remain future work. The prototype and CI use synthetic test data and run without trained weights or a heavyweight ML runtime.

## Standalone Windows label OCR

The offline label reader and its acceptance commands are documented in [Windows label OCR](docs/WINDOWS_LABEL_OCR.md). The standalone adapter extracted text from a real English label using UB-Mannheim Tesseract 5.4.0. The guest API uses the same adapter. See the [backend verification commands](docs/WINDOWS_LABEL_OCR.md#guest-backend-verification).
