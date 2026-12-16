$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

$root = Join-Path $env:RUNNER_TEMP "foodwise-ocr-runtime-$env:GITHUB_RUN_ID-$env:GITHUB_RUN_ATTEMPT"
$exe = Join-Path $root 'tesseract.exe'
if ((Get-FileHash -LiteralPath $exe).Hash -ine '1467ea700fb3e70cc35c3727d8dfa4753e6e6fbe85979f2001d3af9f78fcf7d9') {
    throw 'Extracted Tesseract executable SHA-256 mismatch.'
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
        if ($process.ExitCode -ne 0) { throw "Tesseract $Argument exited with code $($process.ExitCode)." }
        $stdout.GetAwaiter().GetResult() + "`n" + $stderr.GetAwaiter().GetResult()
    }
    finally { $process.Dispose() }
}

$version = Invoke-OcrCheck '--version'
if ($version -notmatch '(?im)^tesseract[ \t]+v?5\.5\.5[ \t]*\r?$' -or
    $version -notmatch '(?im)^[ \t]*leptonica-1\.88\.0[ \t]*\r?$') {
    throw 'Unexpected Tesseract or Leptonica version output.'
}
Write-Output 'Tesseract 5.5.5 and Leptonica 1.88.0 version check passed.'

$help = Invoke-OcrCheck '--help'
if ($help -notmatch '(?im)^Usage:[ \t\r\n]+[^\r\n]*\btesseract(?:\.exe)?[ \t]+--help\b' -or
    $help -notmatch '(?m)--version\b') {
    throw 'Unexpected Tesseract CLI usage output.'
}
Write-Output 'Tesseract help check passed.'
