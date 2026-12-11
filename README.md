# FoodWise AI

FoodWise AI is a guest-first food analysis project by VISIONARY6. Phase 1C connects the React interface to Spring Boot and a private FastAPI fixture service. Upload only synthetic or non-sensitive test images. The result is a fixed demo response, visibly labeled in the API and UI.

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

## Current limits

The label gateway decodes supported image formats in memory and caps the upload before forwarding. The private fixture checks multipart limits and the image signature and relies on the gateway for full decoding. The mock returns no learned OCR output. The package label review and nutrition features, freshness prediction, voice, NFC/QR/PWA, accounts, weather and MySQL persistence are future work. No dataset, trained weights or heavyweight ML runtime is needed to run this batch.
