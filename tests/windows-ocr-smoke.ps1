param(
    [Parameter(Mandatory=$true)][string]$ImagePath,
    [string[]]$ExpectedText = @(),
    [ValidateRange(1,65535)][int]$Port = 8080
)

$ErrorActionPreference = 'Stop'
$image = Get-Item -LiteralPath $ImagePath
$mime = @{ '.jpg'='image/jpeg'; '.jpeg'='image/jpeg'; '.png'='image/png'; '.webp'='image/webp' }[$image.Extension.ToLowerInvariant()]
if (-not $mime) { throw 'Select a JPEG, PNG or WebP label.' }

Add-Type -AssemblyName System.Net.Http
$client = [System.Net.Http.HttpClient]::new()
$form = [System.Net.Http.MultipartFormDataContent]::new()
try {
    $photo = [System.Net.Http.StreamContent]::new($image.OpenRead())
    $form.Add($photo, 'images', ('label' + $image.Extension))
    $photo.Headers.ContentType = [System.Net.Http.Headers.MediaTypeHeaderValue]::new($mime)
    $metadata = [System.Net.Http.StringContent]::new('{"ocrLanguage":"auto"}', [Text.Encoding]::UTF8, 'application/json')
    $form.Add($metadata, 'metadata')
    $response = $client.PostAsync("http://127.0.0.1:$Port/api/food/scan", $form).GetAwaiter().GetResult()
    try {
        $body = $response.Content.ReadAsStringAsync().GetAwaiter().GetResult() | ConvertFrom-Json
        if (-not $response.IsSuccessStatusCode) { throw "Scan failed with HTTP $([int]$response.StatusCode) and $($body.error.code)." }
        $page = $body.data.pages[0]
        if ($body.data.mock -ne $false -or $body.data.pages.Count -ne 1 -or
            [string]::IsNullOrWhiteSpace($page.rawText) -or $page.analysis.source -ne 'ocr' -or
            $page.rawText -cne $page.analysis.original_text) { throw 'OCR text or analysis provenance verification failed.' }
        foreach ($section in 'ingredients', 'allergens', 'nutrition') {
            if (-not $page.analysis.$section.status) { throw "Missing analysis section $section." }
        }
        foreach ($token in $ExpectedText) {
            if ($page.rawText.IndexOf($token, [StringComparison]::OrdinalIgnoreCase) -lt 0) {
                throw 'An expected label fragment was absent.'
            }
        }
        [pscustomobject]@{ HttpStatus=[int]$response.StatusCode; Status=$body.data.status;
            Models=($page.recognitionModels -join ','); Characters=$page.rawText.Length;
            Analysis=$page.analysis.status; MatchedFragments=$ExpectedText.Count }
    } finally { $response.Dispose() }
} finally {
    $form.Dispose()
    $client.Dispose()
}
