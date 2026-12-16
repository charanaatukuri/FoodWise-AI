# Phase 3B.2 — Windows x64 OCR build-only proof

## Preflight result

The workstation reports AMD64. Checks of PATH, the Visual Studio Installer and registered tool locations, and the standard Visual Studio, Windows SDK, CMake, LLVM and MSYS2 directories found no usable local C++ toolchain, Windows SDK, CMake or PE import inspector. Git and PowerShell are available. The proof stopped before checkout or build. There are no OCR binaries, import results, or build hashes to report.

| Source | Verified public metadata |
| --- | --- |
| Tesseract 5.5.5 | GitHub reports a valid signature on annotated tag object `9a4ea5129422277b3bf316e2c29bd57544981aae`, pointing to commit `4292f6890aa86ef64eba32090358f40f69dd6d28`. The pinned release addresses nine upstream advisories, including engine issues reachable through image or model processing. |
| Leptonica | The CNA record links CVE-2026-137063 to commit `c493a776e6bc6cfb1d8d15152a0b74f3d15b33fd`. The upstream commit modifies `src/bytearray.c`. It is 168 commits ahead of the `1.87.0` tag, identifies itself as 1.88.0 development source, and requires review as a development snapshot. |

[Tesseract release](https://github.com/tesseract-ocr/tesseract/releases/tag/5.5.5) · [Tesseract advisories](https://github.com/tesseract-ocr/tesseract/security/advisories) · [Leptonica fix](https://github.com/DanBloomberg/leptonica/commit/c493a776e6bc6cfb1d8d15152a0b74f3d15b33fd) · [CNA record](https://cveawg.mitre.org/api/cve/CVE-2026-137063)

The pinned sources expose the switches below. Turning them off is intended to exclude the optional archive, network and image-codec libraries from this worker. CMake configuration, link inputs and the resulting PE import tables are required to demonstrate that exclusion. Leptonica still supplies built-in PNM processing, and native engine and model handling remain in scope. Keep uploads behind Java decode-once, and restrict the eventual worker to bounded application-generated raster data and fixed local models. [Tesseract build source](https://github.com/tesseract-ocr/tesseract/blob/5.5.5/CMakeLists.txt) · [Leptonica build source](https://github.com/DanBloomberg/leptonica/blob/c493a776e6bc6cfb1d8d15152a0b74f3d15b33fd/CMakeLists.txt)

## Reproduce after toolchain approval

Use a supported MSVC x64 compiler and linker, a Windows SDK, CMake 3.22 or later, and `dumpbin` from the same toolchain. The previously reviewed Windows runner image lists Visual Studio 2022 **17.14.37906.3** and CMake **3.31.6**. Record the actual image or installer identity, compiler and linker versions, Windows SDK and CMake versions, and use the same toolchain for both projects. Run from an x64 Visual Studio Developer PowerShell. [Microsoft C++ command-line tools](https://learn.microsoft.com/en-us/cpp/build/building-on-the-command-line) · [Windows runner inventory](https://github.com/actions/runner-images/blob/main/images/windows/Windows2025-Readme.md)

Use a new, dedicated directory outside the repository. Place only the two reviewed source checkouts there, named `leptonica` and `tesseract`. Verify both full commit IDs above before configuring. Save source provenance, tool versions and the build output with the proof. The following build recipe has not yet been run.

```powershell
Set-Location -LiteralPath '<new isolated OCR build directory>'

function Invoke-BuildCMake {
    & cmake @args
    if ($LASTEXITCODE -ne 0) { throw 'CMake failed. Stop and retain the build log.' }
}

if ((git -C leptonica rev-parse HEAD) -ne 'c493a776e6bc6cfb1d8d15152a0b74f3d15b33fd' -or
    (git -C tesseract rev-parse HEAD) -ne '4292f6890aa86ef64eba32090358f40f69dd6d28') {
    throw 'Unexpected OCR source revision.'
}
if (@(git -C leptonica status --porcelain).Count -or @(git -C tesseract status --porcelain).Count) {
    throw 'OCR source checkout has local changes.'
}

$generator = @('-G', 'Visual Studio 17 2022', '-A', 'x64')
$leptPrefix = Join-Path (Get-Location) 'leptonica-install'
$tessPrefix = Join-Path (Get-Location) 'tesseract-install'
Invoke-BuildCMake -S leptonica -B build-leptonica @generator '-DBUILD_SHARED_LIBS:BOOL=OFF' -DBUILD_PROG=OFF `
    -DENABLE_ZLIB=OFF -DENABLE_PNG=OFF -DENABLE_GIF=OFF -DENABLE_JPEG=OFF `
    -DENABLE_TIFF=OFF -DENABLE_WEBP=OFF -DENABLE_OPENJPEG=OFF
Invoke-BuildCMake --build build-leptonica --config Release --parallel 2
Invoke-BuildCMake --install build-leptonica --config Release --prefix $leptPrefix

$leptConfigs = @(Get-ChildItem -LiteralPath $leptPrefix -Filter '*leptonica*config.cmake' -Recurse)
if ($leptConfigs.Count -ne 1) { throw 'Expected exactly one installed Leptonica CMake config.' }
Invoke-BuildCMake -S tesseract -B build-tesseract @generator "-DLeptonica_DIR=$($leptConfigs[0].DirectoryName)" `
    '-DBUILD_SHARED_LIBS:BOOL=OFF' -DDISABLE_CURL=ON -DDISABLE_ARCHIVE=ON -DDISABLE_TIFF=ON `
    -DDISABLED_LEGACY_ENGINE=ON -DGRAPHICS_DISABLED=ON -DOPENMP_BUILD=OFF `
    -DBUILD_TRAINING_TOOLS=OFF -DBUILD_TESTS=OFF -DFETCHCONTENT_FULLY_DISCONNECTED=ON
Invoke-BuildCMake --build build-tesseract --config Release --parallel 2
Invoke-BuildCMake --install build-tesseract --config Release --prefix $tessPrefix
```

Before handoff, inspect both CMake caches and link inputs for the selected source prefix and disabled features. Inspect each staged executable and DLL with `dumpbin /headers` and `dumpbin /imports`. Require x64 PE output and account for every imported DLL, including the Microsoft runtime and system libraries. Check static link inputs too because they do not appear in PE imports. Stop if curl, libarchive, OpenSSL or external image codecs enter the closure. Record dependency versions, licenses, and a `Get-FileHash -Algorithm SHA256` manifest for the output. This is a build-only gate. Leave OCR binaries and language models unused during this proof.

## Rollback

Keep the output outside the repository and off PATH. For a failed proof, retain its logs and retire only the named isolated build directory. No application setting, Miniforge environment, or system PATH needs restoration. A future replacement should be built in a new side-by-side directory and use its own manifest.

## Phase 3B.2A — Proposed hosted proof

The local draft is [Windows OCR build proof](../.github/workflows/ocr-windows-build.yml). It uses one standard `windows-2025` x64 runner. GitHub lists **2 vCPU, 8 GB RAM and 14 GB SSD** for this private-repository runner. The published image `20261207.357.1` lists Visual Studio 2022 **17.14.37906.3**, the x86/x64 MSVC component **17.14.36510.44**, CMake **3.31.6**, and Windows SDK **10.0.26100** (component **17.14.37902.18**). The label can roll to a newer image. The [build script](../.github/scripts/build-ocr-windows.ps1) records the actual toolchain, SDK and image from the run. [Runner specification](https://docs.github.com/en/actions/reference/runners/github-hosted-runners) · [Installed software](https://github.com/actions/runner-images/blob/main/images/windows/Windows2025-Readme.md)

- Manual dispatch only, one concurrent proof, a 20-minute job timeout and two-way build parallelism. The Foundation CI workflow remains separate.
- The workflow token has `contents: read`, checkout does not persist credentials, and checkout and upload-artifact use full official commit SHAs. The job verifies the signed Tesseract tag object and exact fetched source IDs. It uses no repository secrets and no build cache.
- The build runs in a fresh runner-temp directory with the pinned Leptonica source. It disables optional codecs, curl, libarchive, the legacy engine and training tools. The job checks the CMake options, the exact Leptonica archive in the native link records, excluded libraries and the AMD64 PE import allowlist.
- A successful job publishes the inspected executable, licenses, PE and link reports, source/toolchain inventory and `SHA256SUMS.txt`. The upload is limited to 32 MiB uncompressed and three days of retention. The workflow does not run the OCR executable or fetch language models.

Allow **5–15 runner minutes** as an unmeasured planning estimate. The standard Windows x64 rate is **$0.010 per minute** rounded up per job, so expect **$0.05–$0.15** of compute usage against the plan allowance, or that amount as overage if the allowance is exhausted. The 20-minute timeout is approximately **$0.20** of compute usage for one attempt. GitHub's general hosted job limit is six hours. Artifact storage draws from a separate shared allowance. The actual account balance and spending controls have not been verified. [Runner rates](https://docs.github.com/en/billing/reference/actions-runner-pricing) · [Compute and storage allowances](https://docs.github.com/en/billing/concepts/product-billing/github-actions) · [Actions limits](https://docs.github.com/en/actions/reference/limits)

Before running, approve publishing the workflow through the normal repository review process, verify the account's Actions allowance or approve potential overage, and approve one manual dispatch. GitHub requires the workflow to exist on the default branch for manual dispatch. Review the hosted proof and hashes before approving any transfer for execution or model downloads. [Manual dispatch requirements](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow)
