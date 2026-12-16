$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

function Invoke-Checked {
    param([string]$Tool, [string[]]$Arguments)
    & $Tool @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Tool failed with exit code $LASTEXITCODE" }
}

if ($env:RUNNER_OS -ne 'Windows' -or $env:RUNNER_ARCH -ne 'X64') {
    throw 'This proof requires a Windows x64 runner.'
}

$root = Join-Path $env:RUNNER_TEMP "foodwise-ocr-$env:GITHUB_RUN_ID-$env:GITHUB_RUN_ATTEMPT"
New-Item -ItemType Directory -Path $root | Out-Null
$proof = New-Item -ItemType Directory -Path (Join-Path $root 'proof')
$tesseractCommit = '4292f6890aa86ef64eba32090358f40f69dd6d28'
$tesseractTag = '9a4ea5129422277b3bf316e2c29bd57544981aae'
$leptonicaCommit = 'c493a776e6bc6cfb1d8d15152a0b74f3d15b33fd'
$tessSource = Join-Path $root 'tesseract'
$leptSource = Join-Path $root 'leptonica'

$provenanceToken = $env:OCR_PROVENANCE_TOKEN
Remove-Item Env:OCR_PROVENANCE_TOKEN -ErrorAction SilentlyContinue
if ([string]::IsNullOrWhiteSpace($provenanceToken)) {
    throw 'The GitHub Actions provenance token is missing.'
}
try {
    # This fixed public endpoint is the only recipient of the authorization header.
    $tag = Invoke-RestMethod -Method Get `
        -Uri "https://api.github.com/repos/tesseract-ocr/tesseract/git/tags/$tesseractTag" `
        -Authentication Bearer -Token (ConvertTo-SecureString $provenanceToken -AsPlainText -Force) `
        -Headers @{ Accept = 'application/vnd.github+json' } -MaximumRedirection 0 -TimeoutSec 30 `
        -Verbose:$false -Debug:$false
}
catch {
    throw 'Authenticated access to the upstream Tesseract tag API failed or returned a redirect.'
}
finally {
    Remove-Variable provenanceToken
}
if ($tag.sha -cne $tesseractTag -or $tag.tag -cne '5.5.5' -or $tag.object.sha -cne $tesseractCommit -or
    $tag.object.type -cne 'commit' -or -not $tag.verification.verified) {
    throw 'Tesseract annotated tag verification failed.'
}

Invoke-Checked git @('init', '--quiet', $tessSource)
Invoke-Checked git @('-C', $tessSource, 'fetch', '--depth=1', '--no-tags',
    'https://github.com/tesseract-ocr/tesseract.git', 'refs/tags/5.5.5:refs/tags/5.5.5')
$actualTag = Invoke-Checked git @('-C', $tessSource, 'rev-parse', 'refs/tags/5.5.5')
if ($actualTag -cne $tesseractTag) { throw 'Fetched Tesseract tag differs from the verified tag.' }
Invoke-Checked git @('-C', $tessSource, '-c', 'core.autocrlf=false', 'checkout', '--detach', $tesseractCommit)

Invoke-Checked git @('init', '--quiet', $leptSource)
Invoke-Checked git @('-C', $leptSource, 'fetch', '--depth=1', '--no-tags',
    'https://github.com/DanBloomberg/leptonica.git', $leptonicaCommit)
Invoke-Checked git @('-C', $leptSource, '-c', 'core.autocrlf=false', 'checkout', '--detach', $leptonicaCommit)
if ((Invoke-Checked git @('-C', $tessSource, 'rev-parse', 'HEAD')) -cne $tesseractCommit -or
    (Invoke-Checked git @('-C', $leptSource, 'rev-parse', 'HEAD')) -cne $leptonicaCommit) {
    throw 'Unexpected OCR source revision.'
}

$vswhere = Join-Path ${env:ProgramFiles(x86)} 'Microsoft Visual Studio/Installer/vswhere.exe'
$vs = Invoke-Checked $vswhere @('-latest', '-products', '*', '-version', '[17.0,18.0)',
    '-requires', 'Microsoft.VisualStudio.Component.VC.Tools.x86.x64', '-format', 'json')
$installation = (($vs -join "`n") | ConvertFrom-Json -AsHashtable) | Select-Object -First 1
if (-not $installation) { throw 'Visual Studio 2022 with x64 MSVC was not found.' }
$vsPath = $installation.installationPath
$vcVersion = (Get-Content -Raw (Join-Path $vsPath 'VC/Auxiliary/Build/Microsoft.VCToolsVersion.default.txt')).Trim()
$vcBin = Join-Path $vsPath "VC/Tools/MSVC/$vcVersion/bin/Hostx64/x64"
$dumpbin = Join-Path $vcBin 'dumpbin.exe'
$sdkLib = Join-Path ${env:ProgramFiles(x86)} 'Windows Kits/10/Lib'
$sdk = Get-ChildItem -LiteralPath $sdkLib -Directory |
    Where-Object { $_.Name -match '^10\.\d+\.\d+\.\d+$' -and
        (Test-Path -LiteralPath (Join-Path $_.FullName 'um/x64/kernel32.lib')) } |
    Sort-Object { [version]$_.Name } -Descending | Select-Object -First 1
if (-not $sdk -or -not (Test-Path -LiteralPath $dumpbin)) {
    throw 'The x64 Windows SDK or dumpbin was not found.'
}
$cmake = (Get-Command cmake.exe -CommandType Application).Source
$cmakeVersion = @(Invoke-Checked $cmake @('--version'))[0]
$generator = @('-G', 'Visual Studio 17 2022', '-A', 'x64', '-T', "v143,version=$vcVersion",
    "-DCMAKE_GENERATOR_INSTANCE=$vsPath", "-DCMAKE_SYSTEM_VERSION=$($sdk.Name)")

$leptBuild = Join-Path $root 'build-leptonica'
$tessBuild = Join-Path $root 'build-tesseract'
$leptPrefix = Join-Path $root 'leptonica-install'
$tessPrefix = Join-Path $root 'tesseract-install'
$codecsOff = @('ENABLE_ZLIB', 'ENABLE_PNG', 'ENABLE_JPEG', 'ENABLE_TIFF', 'ENABLE_GIF',
    'ENABLE_WEBP', 'ENABLE_OPENJPEG')
$leptOptions = @('-DBUILD_SHARED_LIBS:BOOL=OFF', '-DBUILD_PROG=OFF', '-DFETCHCONTENT_FULLY_DISCONNECTED=ON') +
    @($codecsOff | ForEach-Object { "-D$_=OFF" })
Invoke-Checked $cmake (@('-S', $leptSource, '-B', $leptBuild) + $generator + $leptOptions)
Invoke-Checked $cmake @('--build', $leptBuild, '--config', 'Release', '--parallel', '2')
Invoke-Checked $cmake @('--install', $leptBuild, '--config', 'Release', '--prefix', $leptPrefix)

$leptConfig = @(Get-ChildItem -LiteralPath $leptPrefix -Filter '*leptonica*config.cmake' -File -Recurse)
$leptLibrary = @(Get-ChildItem -LiteralPath $leptPrefix -Filter '*.lib' -File -Recurse)
if ($leptConfig.Count -ne 1 -or $leptLibrary.Count -ne 1) {
    throw 'Expected exactly one installed Leptonica CMake config and static library.'
}
$tessOff = @('BUILD_TRAINING_TOOLS', 'BUILD_TESTS', 'OPENMP_BUILD', 'ENABLE_NATIVE')
$tessOn = @('DISABLE_CURL', 'DISABLE_ARCHIVE', 'DISABLE_TIFF', 'DISABLED_LEGACY_ENGINE',
    'GRAPHICS_DISABLED', 'FETCHCONTENT_FULLY_DISCONNECTED')
$tessOptions = @('-DBUILD_SHARED_LIBS:BOOL=OFF', "-DLeptonica_DIR=$($leptConfig[0].DirectoryName)") +
    @($tessOff | ForEach-Object { "-D$_=OFF" }) + @($tessOn | ForEach-Object { "-D$_=ON" })
Invoke-Checked $cmake (@('-S', $tessSource, '-B', $tessBuild) + $generator + $tessOptions)
Invoke-Checked $cmake @('--build', $tessBuild, '--config', 'Release', '--parallel', '2')
Invoke-Checked $cmake @('--install', $tessBuild, '--config', 'Release', '--prefix', $tessPrefix)

$leptCache = Get-Content -Raw (Join-Path $leptBuild 'CMakeCache.txt')
$tessCache = Get-Content -Raw (Join-Path $tessBuild 'CMakeCache.txt')
foreach ($option in $codecsOff + @('BUILD_SHARED_LIBS', 'BUILD_PROG')) {
    if ($leptCache -notmatch "(?m)^${option}:BOOL=OFF\r?$") { throw "Unexpected Leptonica option: $option" }
}
foreach ($option in $tessOff + 'BUILD_SHARED_LIBS') {
    if ($tessCache -notmatch "(?m)^${option}:BOOL=OFF\r?$") { throw "Unexpected Tesseract option: $option" }
}
foreach ($option in $tessOn) {
    if ($tessCache -notmatch "(?m)^${option}:(?:BOOL|UNINITIALIZED)=ON\r?$") { throw "Unexpected Tesseract option: $option" }
}
$configPath = $leptConfig[0].DirectoryName.Replace('\', '/')
if ($tessCache.Replace('\', '/') -notmatch "(?m)^Leptonica_DIR:(?:PATH|UNINITIALIZED)=$([regex]::Escape($configPath))\r?$") {
    throw 'Tesseract did not resolve the pinned Leptonica build.'
}

$binaries = @(Get-ChildItem -LiteralPath $tessPrefix -File -Recurse | Where-Object Extension -in '.exe', '.dll')
if ($binaries.Count -ne 1 -or $binaries[0].Name -cne 'tesseract.exe') {
    throw 'Expected exactly one installed executable and no application DLLs.'
}
$exe = $binaries[0]
$pe = @(Invoke-Checked $dumpbin @('/NOLOGO', '/HEADERS', $exe.FullName))
if (($pe -join "`n") -notmatch '(?im)^\s*8664 machine \(x64\)\s*$') { throw 'Expected an AMD64 PE executable.' }
$imports = @(Invoke-Checked $dumpbin @('/NOLOGO', '/IMPORTS', $exe.FullName))
$dependents = @(Invoke-Checked $dumpbin @('/NOLOGO', '/DEPENDENTS', $exe.FullName))
$dlls = @($imports + $dependents | ForEach-Object {
    if ($_ -match '^\s*([\w.-]+\.dll)\s*$') { $Matches[1].ToLowerInvariant() }
} | Sort-Object -Unique)
$allowed = '^(?:kernel32|kernelbase|ntdll|user32|gdi32|advapi32|shell32|shlwapi|ole32|oleaut32|psapi|ucrtbase|msvcp140(?:_[12])?|vcruntime140(?:_1)?|api-ms-win-crt-[\w-]+)\.dll$'
if (-not $dlls.Count -or ($dlls | Where-Object { $_ -notmatch $allowed })) {
    throw "Unexpected PE import set: $($dlls -join ', ')"
}

# PE imports cannot reveal statically linked codecs. Inspect the native linker records as well.
$linkRecords = @(Get-ChildItem -LiteralPath $tessBuild -Filter 'link.command.*.tlog' -File -Recurse)
$linkCommands = ($linkRecords | ForEach-Object { Get-Content -Raw -LiteralPath $_.FullName }) -join "`n"
if (-not $linkCommands.Replace('\', '/').Contains($leptLibrary[0].FullName.Replace('\', '/'),
        [StringComparison]::OrdinalIgnoreCase)) {
    throw 'Native link record did not identify the verified Leptonica static library.'
}
$excludedLibraries = '(?i)(?:^|[\s"\\/])(?:lib)?(?:curl|archive|ssl|crypto|zlib|zlibstatic|z|zstd|bz2|lzma|png\d*|jpeg(?:-turbo)?|tiff|gif(?:lib)?|webp(?:mux|demux)?|openjp2|openjpeg)[\w.-]*\.lib\b'
if ($linkCommands -match $excludedLibraries) { throw 'An excluded native library appeared in the linker inputs.' }

$pe | Set-Content (Join-Path $proof.FullName 'pe-headers.txt')
$imports | Set-Content (Join-Path $proof.FullName 'pe-imports.txt')
$dependents | Set-Content (Join-Path $proof.FullName 'pe-dependents.txt')
$linkCommands | Set-Content (Join-Path $proof.FullName 'link-inputs.txt')
$leptOptions | Set-Content (Join-Path $proof.FullName 'leptonica-options.txt')
$tessOptions | Set-Content (Join-Path $proof.FullName 'tesseract-options.txt')
Copy-Item -LiteralPath $exe.FullName -Destination $proof.FullName
Copy-Item -LiteralPath (Join-Path $tessSource 'LICENSE') -Destination (Join-Path $proof.FullName 'tesseract-LICENSE.txt')
Copy-Item -LiteralPath (Join-Path $leptSource 'leptonica-license.txt') -Destination (Join-Path $proof.FullName 'leptonica-LICENSE.txt')

[ordered]@{
    workflowCommit = $env:GITHUB_SHA
    architecture = 'AMD64'
    runnerImage = $env:ImageVersion
    visualStudio = $installation.installationVersion
    msvc = $vcVersion
    compilerFileVersion = (Get-Item -LiteralPath (Join-Path $vcBin 'cl.exe')).VersionInfo.FileVersion
    linkerFileVersion = (Get-Item -LiteralPath (Join-Path $vcBin 'link.exe')).VersionInfo.FileVersion
    windowsSdk = $sdk.Name
    cmake = $cmakeVersion
    tesseract = @{ version = '5.5.5'; commit = $tesseractCommit; signedTag = $tesseractTag }
    leptonica = @{ version = '1.88.0 development'; commit = $leptonicaCommit
        staticLibrarySha256 = (Get-FileHash -LiteralPath $leptLibrary[0].FullName -Algorithm SHA256).Hash }
    windowsImports = $dlls
} | ConvertTo-Json -Depth 5 | Set-Content (Join-Path $proof.FullName 'dependency-inventory.json')

$files = @(Get-ChildItem -LiteralPath $proof.FullName -File | Sort-Object Name)
if (($files | Measure-Object -Property Length -Sum).Sum -gt 32MB) {
    throw 'Build proof exceeds the 32 MiB uncompressed artifact limit.'
}
$files | ForEach-Object {
    '{0}  {1}' -f (Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash.ToLowerInvariant(), $_.Name
} | Set-Content (Join-Path $proof.FullName 'SHA256SUMS.txt')
