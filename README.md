# FoodWise AI

FoodWise AI is a guest-first food analysis project by VISIONARY6. The Phase 2 candidate connects React, Spring Boot, and a private FastAPI fixture service for loopback development. Upload only synthetic or non-sensitive test images. The result is a fixed demo response, visibly labeled in the API and UI.

| Directory | Role |
|---|---|
| frontend/ | React, Vite and Tailwind. English, Telugu and Hindi, standard and assisted home, label upload, and freshness placeholder. |
| backend/ | Java 17 and Spring Boot. Public health routes, validated multipart uploads and the FastAPI gateway. |
| ai-service/ | Private FastAPI health and mock label endpoint using the project .venv. |
| docs/ | [Plan](docs/DEVELOPMENT_PLAN.md), [progress](docs/DEVELOPMENT_PROGRESS.md), [contracts](docs/API_CONTRACTS.md), [wireframes](docs/UI_WIREFRAMES.md) and [dependencies](docs/DEPENDENCY_MATRIX.md). |

## Prerequisites and installation

Use PowerShell from this Git repository. The verified baseline is Python 3.12.10 in .venv, JDK 17, Node 26.13.0 and npm 11.12.1. Global Maven is unnecessary. The first wrapper run downloads the pinned Maven 3.9.16 distribution and verifies the configured SHA-256. The first build fetches Java dependencies. Obtain approval before downloads or installs.

```powershell
# From the repository root. Omit -dev from the requirements path for runtime only.
.\.venv\Scripts\python.exe -m pip install -r ai-service/requirements-dev.txt

Push-Location frontend
npm.cmd ci
Pop-Location

Push-Location backend
.\mvnw.cmd --version
.\mvnw.cmd clean install
Pop-Location
```

Python pins and resolved Windows constraints are under ai-service/. The frontend uses package-lock.json. The Spring Boot parent manages versions in backend/pom.xml; direct exceptions are pinned there. The environment examples contain only local addresses and ports. PowerShell can set environment variables before starting processes. Vite also reads the optional local frontend/.env file.

## Run locally

Use three PowerShell terminals, initially at the repository root.

```powershell
# Terminal 1. Private fixture service
.\.venv\Scripts\python.exe -m uvicorn main:app --app-dir ai-service --host 127.0.0.1 --port 8000 --no-access-log
```

```powershell
# Terminal 2. Public API on loopback
Set-Location backend
.\mvnw.cmd spring-boot:run
```

```powershell
# Terminal 3. React
Set-Location frontend
npm.cmd run dev
```

Open [FoodWise AI](http://127.0.0.1:5173) or [assisted mode](http://127.0.0.1:5173/assisted?lang=te). Spring listens on 8080 and serves [/api/health/live](http://127.0.0.1:8080/api/health/live), [/api/health/ready](http://127.0.0.1:8080/api/health/ready) and [/v3/api-docs](http://127.0.0.1:8080/v3/api-docs). FastAPI listens privately on 8000 with [/health/live](http://127.0.0.1:8000/health/live), [/health/ready](http://127.0.0.1:8000/health/ready), and [/openapi.json](http://127.0.0.1:8000/openapi.json). The browser uses /api through the Vite proxy. Stop the local services with Ctrl+C. If a proposed port is already in use, either stop the owner-approved process or change the service and its corresponding caller together.

## Test

```powershell
.\.venv\Scripts\python.exe -m pip check
.\.venv\Scripts\python.exe -m pytest ai-service/tests

Push-Location backend
.\mvnw.cmd test
Pop-Location

Push-Location frontend
npm.cmd run build
npm.cmd test
Pop-Location
```

With all services running, select a language, open Scan packaged food, and upload a JPEG, PNG or WebP test image. The page should display an explicit mock result. The smoke script under tests/ additionally uses a local headless Chrome session with a loopback DevTools port to exercise guest entry, real browser input, upload validation, and the FastAPI-offline path.

For the browser smoke run, launch Chrome with a fresh, dedicated temporary user-data directory. The script expects the language chooser on first entry. Use a disposable path for the generated PNG and remove the temporary profile and image after stopping that Chrome session.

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

## Current limits

Phase 2 includes the multilingual guest flow, assisted navigation, keyboard focus handling, and a separately verified read-only MySQL runtime profile. The default guest flow is database-free. Independent teammate reproduction, full manual accessibility acceptance, and physical-phone testing remain open. Public deployment is blocked pending the controls below. See the [development progress](docs/DEVELOPMENT_PROGRESS.md) for verification results.

Spring admits at most two concurrent scanner uploads per process, before multipart parsing. A request arriving while both slots are occupied receives HTTP 429 with a request ID and localized retry guidance. Uploads are limited to three images, 5 MiB per image, 16 MiB per multipart request, and 20 million pixels per image.

Public deployment requires additional ingress controls. Enforce upload size, body and header deadlines, connection and request rates, and service-wide concurrency at the reverse proxy. Verify multipart part and header limits and rejected-body draining with the deployed connector. Measure memory usage with two maximum-size accepted uploads, restrict public API documentation and management routes, and keep FastAPI private. Review npm, Python, and Maven advisories and select compatible patched versions before exposure.

The current embedded Tomcat defaults allow 50 multipart parts, 512 bytes of headers per part, and 2 MiB of rejected-body draining. An oversized fixed-length request that keeps writing after rejection can see a connection reset. Verify a client-readable HTTP 413 at the deployment ingress.

The label gateway decodes supported image formats in memory and caps the upload before forwarding. The private fixture checks multipart limits and the image signature and relies on the gateway for full decoding. The mock returns no learned OCR output. MySQL stores only the language catalog in this slice. Guest uploads and reports remain session-only. The package label review and nutrition features, freshness prediction, voice, NFC/QR/PWA, accounts and weather are future work. No dataset, trained weights or heavyweight ML runtime is needed to run this batch.
