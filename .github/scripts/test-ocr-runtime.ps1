$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

$root = Join-Path $env:RUNNER_TEMP "foodwise-ocr-runtime-$env:GITHUB_RUN_ID-$env:GITHUB_RUN_ATTEMPT"
$exe = Join-Path $root 'tesseract.exe'
if ((Get-FileHash -LiteralPath $exe).Hash -ine '1467ea700fb3e70cc35c3727d8dfa4753e6e6fbe85979f2001d3af9f78fcf7d9') {
    throw 'Extracted Tesseract executable SHA-256 mismatch.'
}

function Write-OcrDiagnostic {
    param([string]$Argument, [string]$Stream, [string]$Text)

    $limit = 2048
    $escaped = [Text.StringBuilder]::new()
    foreach ($character in $Text.ToCharArray()) {
        $code = [int]$character
        # Escape control characters, non-ASCII text and workflow command delimiters.
        $segment = if ($code -lt 32 -or $code -gt 126 -or $character -in ':', '\') {
            '\u{0:X4}' -f $code
        } else { [string]$character }
        if ($escaped.Length + $segment.Length -gt $limit) { break }
        $null = $escaped.Append($segment)
    }
    Write-Host "Tesseract $Argument ${Stream}: $escaped"
}

function Assert-OcrVersion {
    param([string]$Output)

    # The pinned Leptonica MSVC build includes its build timestamp and compiler configuration.
    $leptonica = '(?m)^[ \t]*leptonica-1\.88\.0 \([A-Z][a-z]{2} [ 0-9][0-9] [0-9]{4}, [0-9]{2}:[0-9]{2}:[0-9]{2}\) \[MSC v\.[0-9]+ LIB Release x64\][ \t]*\r?$'
    if ($Output -cnotmatch '(?m)^tesseract[ \t]+v?5\.5\.5[ \t]*\r?$' -or $Output -cnotmatch $leptonica) {
        throw 'Unexpected Tesseract or Leptonica version output.'
    }
}

function Invoke-OcrCheck {
    param([ValidateSet('--version', '--help')][string]$Argument)

    $info = [Diagnostics.ProcessStartInfo]::new($exe, $Argument)
    $info.WorkingDirectory = $root
    $info.UseShellExecute = $false
    $info.CreateNoWindow = $true
    $info.RedirectStandardOutput = $true
    $info.RedirectStandardError = $true
    $info.Environment.Clear()
    $info.Environment['SystemRoot'] = $env:SystemRoot
    $info.Environment['PATH'] = [Environment]::SystemDirectory
    try { $process = [Diagnostics.Process]::Start($info) }
    catch { throw "Unable to start Tesseract $Argument. $($_.Exception.GetBaseException().Message)" }
    try {
        $stdout = $process.StandardOutput.ReadToEndAsync()
        $stderr = $process.StandardError.ReadToEndAsync()
        if (-not $process.WaitForExit(10000)) {
            $process.Kill($true)
            throw "Tesseract $Argument exceeded the ten-second timeout."
        }
        $standardOutput = $stdout.GetAwaiter().GetResult()
        $standardError = $stderr.GetAwaiter().GetResult()
        Write-OcrDiagnostic $Argument 'stdout' $standardOutput
        Write-OcrDiagnostic $Argument 'stderr' $standardError
        if ($process.ExitCode -ne 0) { throw "Tesseract $Argument exited with code $($process.ExitCode)." }
        $standardOutput + "`n" + $standardError
    }
    finally { $process.Dispose() }
}

$version = Invoke-OcrCheck '--version'
Assert-OcrVersion $version
Write-Output 'Tesseract 5.5.5 and Leptonica 1.88.0 version check passed.'

$help = Invoke-OcrCheck '--help'
if ($help -notmatch '(?im)^Usage:[ \t\r\n]+[^\r\n]*\btesseract(?:\.exe)?[ \t]+--help\b' -or
    $help -notmatch '(?m)--version\b') {
    throw 'Unexpected Tesseract CLI usage output.'
}
Write-Output 'Tesseract help check passed.'
