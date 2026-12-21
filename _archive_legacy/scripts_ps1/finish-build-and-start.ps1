$ErrorActionPreference = "Stop"

try {
  $projectRoot = Get-Location
  $pagePath = Join-Path $projectRoot "src\app\page.tsx"

  if (-not (Test-Path -LiteralPath $pagePath)) {
    Write-Error ("MISSING_PAGE_FILE: " + $pagePath)
    exit 1
  }

  $content = [System.IO.File]::ReadAllText($pagePath)
  $updated = $content

  # إرجاع أسماء خصائص SafetyRecordsTab إلى onAddRecord / onChangeStatus / onDeleteRecord
  $updated = $updated.Replace("onAdd={handleAddSafety}", "onAddRecord={handleAddSafety}")
  $updated = $updated.Replace("onUpdateStatus={handleChangeSafetyStatus}", "onChangeStatus={handleChangeSafetyStatus}")
  $updated = $updated.Replace("onDelete={handleDeleteSafety}", "onDeleteRecord={handleDeleteSafety}")

  if ($updated -ne $content) {
    $utf8NoBom = New-Object System.Text.UTF8Encoding $false
    [System.IO.File]::WriteAllText($pagePath, $updated, $utf8NoBom)
    Write-Host "RESTORED_SAFETY_TAB_PROPS_OK" -ForegroundColor Green
  }

  # تنظيف السكربتات المؤقتة القديمة
  $oldScripts = @("fix-safety-tab-events.ps1", "complete-fix-and-run.ps1")
  foreach ($sName in $oldScripts) {
    $sPath = Join-Path $projectRoot $sName
    if (Test-Path -LiteralPath $sPath) {
      Remove-Item -LiteralPath $sPath -Force
    }
  }

  $nextDir = Join-Path $projectRoot ".next"
  if (Test-Path -LiteralPath $nextDir) {
    Remove-Item -LiteralPath $nextDir -Recurse -Force
  }

  Write-Host "RUNNING_NEXT_BUILD..." -ForegroundColor Cyan
  & npm run build
  if ($LASTEXITCODE -ne 0) {
    throw "BUILD_FAILED_WITH_CODE_$LASTEXITCODE"
  }

  Write-Host "BUILD_PASSED_SUCCESSFULLY_ALL_SET_OK" -ForegroundColor Green
}
catch {
  Write-Error ("FINISH_BUILD_FAILED: " + $_.Exception.Message)
  exit 1
}