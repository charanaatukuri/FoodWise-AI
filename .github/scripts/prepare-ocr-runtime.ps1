$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

if ($env:GITHUB_REPOSITORY -cne 'charanaatukuri/FoodWise-AI' -or
    $env:RUNNER_OS -cne 'Windows' -or $env:RUNNER_ARCH -cne 'X64') {
    throw 'Expected the FoodWise AI Windows x64 runner.'
}

$token = $env:OCR_ARTIFACT_TOKEN
Remove-Item Env:OCR_ARTIFACT_TOKEN -ErrorAction SilentlyContinue
if ([string]::IsNullOrWhiteSpace($token)) { throw 'The artifact API token is missing.' }

$runId = '49754700682'
$artifactId = '16978551655'
$zipSha256 = '8bb1aac2bf0efc2510fda34e74b3efd97e1a880638f6af5efe1108692d35d2d7'
$api = 'https://api.github.com/repos/charanaatukuri/FoodWise-AI/actions'
$handler = [Net.Http.HttpClientHandler]::new()
$handler.AllowAutoRedirect = $false
$client = [Net.Http.HttpClient]::new($handler)
$client.Timeout = [TimeSpan]::FromSeconds(30)
$client.MaxResponseContentBufferSize = 32MB
try {
    $client.DefaultRequestHeaders.UserAgent.ParseAdd('FoodWise-OCR-Runtime-Validation')
    $client.DefaultRequestHeaders.Authorization = [Net.Http.Headers.AuthenticationHeaderValue]::new('Bearer', $token)
    $metadata = $client.GetStringAsync("$api/artifacts/$artifactId").GetAwaiter().GetResult() | ConvertFrom-Json
    if ([string]$metadata.workflow_run.id -cne $runId -or [string]$metadata.id -cne $artifactId -or
        $metadata.workflow_run.head_sha -cne '0eef1e0bcc8cdc0fefead37b4ea1bbe3a3c88bd0' -or
        $metadata.expired -ne $false -or $metadata.digest -cne "sha256:$zipSha256") {
        throw 'Artifact run, commit, expiry or digest metadata did not match the approved proof.'
    }
    $response = $client.GetAsync("$api/artifacts/$artifactId/zip").GetAwaiter().GetResult()
    try {
        $location = $response.Headers.Location
        if ([int]$response.StatusCode -ne 302 -or $null -eq $location -or -not $location.IsAbsoluteUri -or
            $location.Scheme -cne 'https' -or $location.UserInfo) {
            throw 'GitHub did not return the expected HTTPS artifact download location.'
        }
    }
    finally { $response.Dispose() }

    # The signed redirect URL is sufficient for the download. Never forward the API token.
    $client.DefaultRequestHeaders.Authorization = $null
    $bytes = $client.GetByteArrayAsync($location).GetAwaiter().GetResult()
}
catch {
    # HTTP exceptions can include the signed storage URL.
    throw 'The pinned artifact could not be retrieved or its metadata failed verification. Check retention and permissions.'
}
finally {
    $client.Dispose()
    Remove-Variable token
}

$files = @('dependency-inventory.json', 'tesseract.exe', 'tesseract-LICENSE.txt', 'leptonica-LICENSE.txt',
    'pe-headers.txt', 'pe-imports.txt', 'pe-dependents.txt', 'link-inputs.txt', 'leptonica-options.txt', 'tesseract-options.txt')
$stream = [IO.MemoryStream]::new($bytes, $false)
try {
    if ((Get-FileHash -InputStream $stream).Hash -ine $zipSha256) { throw 'ZIP SHA-256 mismatch.' }
    $stream.Position = 0
    $archive = [IO.Compression.ZipArchive]::new($stream, [IO.Compression.ZipArchiveMode]::Read, $true)
    try {
        $allowed = $files + 'SHA256SUMS.txt'
        if ($archive.Entries.Count -ne $allowed.Count -or
            (Compare-Object -ReferenceObject $allowed -DifferenceObject @($archive.Entries.FullName) -CaseSensitive) -or
            ($archive.Entries | Measure-Object Length -Sum).Sum -gt 32MB) {
            throw 'Unexpected ZIP entries or uncompressed size.'
        }

        $reader = [IO.StreamReader]::new($archive.GetEntry('SHA256SUMS.txt').Open())
        try { $manifest = $reader.ReadToEnd().TrimEnd("`r", "`n") -split '\r?\n' }
        finally { $reader.Dispose() }
        $hashes = @{}
        foreach ($line in $manifest) {
            if ($line -cnotmatch '^([0-9a-f]{64})  ([\w.-]+)$') { throw 'Malformed SHA-256 manifest.' }
            $expected = $Matches[1]
            $name = $Matches[2]
            if ($files -cnotcontains $name -or $hashes.ContainsKey($name)) { throw 'Unexpected manifest entry.' }
            $entryStream = $archive.GetEntry($name).Open()
            try {
                if ((Get-FileHash -InputStream $entryStream).Hash -ine $expected) { throw "SHA-256 mismatch for $name." }
            }
            finally { $entryStream.Dispose() }
            $hashes[$name] = $expected
        }
        if ($hashes.Count -ne 10) { throw 'Expected ten verified manifest entries.' }

        $root = Join-Path $env:RUNNER_TEMP "foodwise-ocr-runtime-$env:GITHUB_RUN_ID-$env:GITHUB_RUN_ATTEMPT"
        New-Item -ItemType Directory -Path $root | Out-Null
        foreach ($name in $allowed) {
            $entryStream = $archive.GetEntry($name).Open()
            try {
                $destination = [IO.File]::Open((Join-Path $root $name), [IO.FileMode]::CreateNew)
                try { $entryStream.CopyTo($destination) }
                finally { $destination.Dispose() }
            }
            finally { $entryStream.Dispose() }
        }
        Write-Output 'Pinned ZIP and all ten manifest entries verified before extraction.'
    }
    finally { $archive.Dispose() }
}
finally { $stream.Dispose() }
