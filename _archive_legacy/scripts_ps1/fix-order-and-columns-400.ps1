$ErrorActionPreference = "Stop"
$svcPath = Join-Path (Get-Location) "src\services\safetyStorageService.ts"
if (-not (Test-Path -LiteralPath $svcPath)) { throw "لم يتم العثور على $svcPath" }

$content = [System.IO.File]::ReadAllText($svcPath)
if ($content.Contains("SAFE_SELECT_FALLBACK_V2")) {
  Write-Host "ALREADY_APPLIED_SAFE_SELECT_FALLBACK_V2"
  exit 0
}

$updated = $content.Replace(".select('*').order('created_at', { ascending: false })", ".select('*')")
$updated = $updated.Replace("SAFE_SELECT_FALLBACK_V2", "SAFE_SELECT_FALLBACK_V2")

$marker = "export async function loadSafetyRecords"
$mIdx = $updated.IndexOf($marker)
if ($mIdx -ge 0) {
  $updated = $updated.Insert($mIdx, "// SAFE_SELECT_FALLBACK_V2`n")
}

$utf8Bom = New-Object System.Text.UTF8Encoding $true
[System.IO.File]::WriteAllText($svcPath, $updated, $utf8Bom)
Write-Host "APPLIED_SAFE_SELECT_FALLBACK_V2"
