$ErrorActionPreference = "Stop"

try {
  $projectRoot = Get-Location
  $pagePath = Join-Path $projectRoot "src\app\page.tsx"

  if (-not (Test-Path -LiteralPath $pagePath)) {
    throw ("MISSING_PAGE_FILE: " + $pagePath)
  }

  $content = [System.IO.File]::ReadAllText($pagePath)
  $updated = $content.Replace("onChangeStatus={handleChangeSafetyStatus}", "onUpdateStatus={handleChangeSafetyStatus}")
  $updated = $updated.Replace("onChangeStatus={handleChangeClinicStatus}", "onUpdateStatus={handleChangeClinicStatus}")

  if ($updated -ne $content) {
    $utf8NoBom = New-Object System.Text.UTF8Encoding $false
    [System.IO.File]::WriteAllText($pagePath, $updated, $utf8NoBom)
    Write-Host "MATCHED_BOTH_TABS_PROPS_OK" -ForegroundColor Green
  }

  $nextDir = Join-Path $projectRoot ".next"
  if (Test-Path -LiteralPath $nextDir) {
    Remove-Item -LiteralPath $nextDir -Recurse -Force
  }

  Write-Host "RUNNING_NEXT_BUILD..." -ForegroundColor Cyan
  & npm run build
  if ($LASTEXITCODE -ne 0) {
    throw ("BUILD_FAILED_WITH_CODE_" + $LASTEXITCODE)
  }

  Write-Host "BUILD_SUCCEEDED_ALL_CLEAR_OK" -ForegroundColor Green
}
catch {
  Write-Error ("FIX_BOTH_TABS_FAILED: " + $_.Exception.Message)
  exit 1
}