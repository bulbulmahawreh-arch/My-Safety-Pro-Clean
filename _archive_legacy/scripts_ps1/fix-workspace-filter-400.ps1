$ErrorActionPreference = "Stop"
$svcPath = Join-Path (Get-Location) "src\services\safetyStorageService.ts"
if (-not (Test-Path -LiteralPath $svcPath)) { throw "لم يتم العثور على $svcPath" }

$content = [System.IO.File]::ReadAllText($svcPath)
if ($content.Contains("isUuidWorkspaceId")) {
  Write-Host "ALREADY_FIXED_400_FILTER"
  exit 0
}

$helperBlock = @"
function isUuidWorkspaceId(id?: string): boolean {
  if (!id) return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id.trim());
}

"@

$anchor = "export async function loadSafetyRecords"
$idx = $content.IndexOf($anchor)
if ($idx -lt 0) { throw "تعذر العثور على loadSafetyRecords" }

$updated = $content.Insert($idx, $helperBlock)
$updated = $updated.Replace("if (workspaceId) {", "if (isUuidWorkspaceId(workspaceId)) {")

$utf8Bom = New-Object System.Text.UTF8Encoding $true
[System.IO.File]::WriteAllText($svcPath, $updated, $utf8Bom)
Write-Host "FIXED_400_WORKSPACE_FILTER_OK"
