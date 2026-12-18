# Standalone Windows label OCR

From the repository root, use the owner-verified UB-Mannheim Tesseract v5.4.0.20240606 installation, its installed DLLs, the existing patched Temurin decoder and the validated Python environment. Use a trusted installation directory protected against other users writing DLLs. The adapter pins the executable and each requested model by SHA-256. These pins identify the verified local files. Dependency vulnerability assessment and independent publisher verification are separate from this functional test.

The following process-scoped settings show the defaults. Paths can be overridden with absolute local paths to the same verified files. The private test image stays local.

```powershell
$python = Join-Path $env:LOCALAPPDATA 'FoodWiseTools\foodwise-phase-3j6a-py312\Scripts\python.exe'
$env:FOODWISE_TESSERACT_EXE = Join-Path $env:ProgramFiles 'Tesseract-OCR\tesseract.exe'
$env:FOODWISE_TESSDATA_DIR = Join-Path $env:LOCALAPPDATA 'FoodWiseTools\ocr-tessdata'
Push-Location ai-service
try {
    & $python -m ocr ..\test-label.jpg --languages eng hin tel
    if ($LASTEXITCODE -ne 0) { throw 'Inspect the JSON error code.' }
} finally { Pop-Location }
```

The genuine English label returned ingredients, E331, E332 and the choking-hazard warning for children under 36 months. All three requested models loaded. Hindi and Telugu recognition quality requires reference labels in those scripts. The earlier 5.5.5 hosted artifact is separate from this installation.

Output is one JSON document on stdout with the engine's words, line by line, encoded as a JSON string, requested language order, models used, a nullable error code and warnings. Models specify recognition settings. The engine does not identify the language of each token. Treat stdout as private. Zero text yields a warning. Mostly-junk text is withheld and yields the warning `unreadable`. Failures return an empty transcription and a nonzero CLI exit. The reader does not correct numbers, translate content or persist the transcription.

Java decodes the first image into RGB on white, with a 5 MiB input limit, 20-million-pixel source cap, 2048-pixel axis limit and 1,048,576 output pixels. Python validates the full FWR1 header and payload, prepares one grey plane (colour channel, contrast, direction and size), sends it as a PGM through stdin, caps the text at 128 KiB and gives all recognition passes 15 seconds together. Use one operator-driven invocation at a time. Small print may be lost to subsampling. Quarter turns are corrected automatically. Small tilts, WebP, complex nutrition-table reading order, service admission and an OS-enforced OCR memory limit remain outside this local prototype. No label accuracy estimate is available. Use independent reference transcriptions and the [evaluation protocol](OCR_EVALUATION_PLAN.md) before assessing ingredients, INS suffixes, quantities, units and script-specific accuracy.

To score an approved pair of private UTF-8 text files from `ai-service`, use the command below. The prediction file must contain the decoded `text` field alone. The scorer reports edit counts and reference denominators. Divide total character errors by total reference characters for CER, and total word errors by total reference words for WER. Report by language and review units, decimal points and INS suffixes separately.

```powershell
& $python -m evaluation.ocr_score $referenceFile $predictionFile
```

## Guest backend verification

Use three PowerShell terminals at the repository root on the configured Windows workstation.

```powershell
# Terminal 1
$env:FOODWISE_TESSERACT_EXE = Join-Path $env:ProgramFiles 'Tesseract-OCR\tesseract.exe'
$env:FOODWISE_TESSDATA_DIR = Join-Path $env:LOCALAPPDATA 'FoodWiseTools\ocr-tessdata'
$python = Join-Path $env:LOCALAPPDATA 'FoodWiseTools\foodwise-phase-3j6a-py312\Scripts\python.exe'
& $python -m uvicorn main:app --app-dir ai-service --host 127.0.0.1 --port 8000 --no-access-log
```

```powershell
# Terminal 2
$env:JAVA_HOME = Join-Path $env:LOCALAPPDATA 'FoodWiseTools\temurin-17.0.21.1+2\jdk-17.0.21.1+2'
Set-Location backend
.\mvnw.cmd -o spring-boot:run '-Dspring-boot.run.profiles=default'
```

```powershell
# Terminal 3
.\tests\windows-ocr-smoke.ps1 -ImagePath .\test-label.jpg -ExpectedText 'E331','E332','choking hazard'
```

The smoke test posts multipart form data to Spring, checks the original text against the analysis evidence and prints a summary without printing the label. For a different private image, supply terms from that image. Stop each service with Ctrl+C.
