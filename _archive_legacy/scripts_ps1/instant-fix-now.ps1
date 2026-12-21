$ErrorActionPreference = "Stop"

try {
  # تحديد مسار المشروع والملفات المستهدفة
  $projectRoot = Get-Location
  $pagePath = Join-Path $projectRoot "src\app\page.tsx"
  $tabPath = Join-Path $projectRoot "src\components\tabs\SafetyRecordsTab.tsx"

  if (-not (Test-Path -LiteralPath $pagePath)) {
    throw ("MISSING_PAGE_TSX: " + $pagePath)
  }

  $pageContent = [System.IO.File]::ReadAllText($pagePath)
  $tabContent = if (Test-Path -LiteralPath $tabPath) {
    [System.IO.File]::ReadAllText($tabPath)
  } else {
    ""
  }

  # قراءة الخصائص المعرّفة في SafetyRecordsTabProps إن أمكن لمطابقتها بدقة
  $hasOnAdd = $tabContent -match "\bonAdd\s*:"
  $hasOnAddRecord = $tabContent -match "\bonAddRecord\s*:"
  $hasOnUpdateStatus = $tabContent -match "\bonUpdateStatus\s*:"
  $hasOnChangeStatus = $tabContent -match "\bonChangeStatus\s*:"
  $hasOnDelete = $tabContent -match "\bonDelete\s*:"
  $hasOnDeleteRecord = $tabContent -match "\bonDeleteRecord\s*:"

  $updatedPage = $pageContent

  # مواءمة أسماء الخصائص مع تعريف المكوّن الفعلي
  if ($hasOnAddRecord -and -not $hasOnAdd) {
    $updatedPage = $updatedPage.Replace("onAdd={handleAddSafety}", "onAddRecord={handleAddSafety}")
  }
  elseif ($hasOnAdd -and -not $hasOnAddRecord) {
    $updatedPage = $updatedPage.Replace("onAddRecord={handleAddSafety}", "onAdd={handleAddSafety}")
  }

  if ($hasOnChangeStatus -and -not $hasOnUpdateStatus) {
    $updatedPage = $updatedPage.Replace("onUpdateStatus={handleChangeSafetyStatus}", "onChangeStatus={handleChangeSafetyStatus}")
  }
  elseif ($hasOnUpdateStatus -and -not $hasOnChangeStatus) {
    $updatedPage = $updatedPage.Replace("onChangeStatus={handleChangeSafetyStatus}", "onUpdateStatus={handleChangeSafetyStatus}")
  }

  if ($hasOnDeleteRecord -and -not $hasOnDelete) {
    $updatedPage = $updatedPage.Replace("onDelete={handleDeleteSafety}", "onDeleteRecord={handleDeleteSafety}")
  }
  elseif ($hasOnDelete -and -not $hasOnDeleteRecord) {
    $updatedPage = $updatedPage.Replace("onDeleteRecord={handleDeleteSafety}", "onDelete={handleDeleteSafety}")
  }

  # إزالة أي خصائص إضافية (مثل departments أو zones) إذا لم تكن معرّفة داخل SafetyRecordsTabProps
  if ($tabContent -and ($tabContent -notmatch "\bdepartments\s*:")) {
    $updatedPage = $updatedPage -replace "\s*departments=\{departments\}\s*\r?\n", [Environment]::NewLine
  }
  if ($tabContent -and ($tabContent -notmatch "\bzones\s*:")) {
    $updatedPage = $updatedPage -replace "\s*zones=\{zones\}\s*\r?\n", [Environment]::NewLine
  }

  if ($updatedPage -ne $pageContent) {
    $utf8NoBom = New-Object System.Text.UTF8Encoding $false
    [System.IO.File]::WriteAllText($pagePath, $updatedPage, $utf8NoBom)
    Write-Host "MATCHED_SAFETY_RECORDS_TAB_PROPS_OK" -ForegroundColor Green
  }
  else {
    Write-Host "SAFETY_RECORDS_TAB_PROPS_ALREADY_MATCHED" -ForegroundColor Yellow
  }

  # مسح ذاكرة .next السابقة وتشغيل next build
  $nextDir = Join-Path $projectRoot ".next"
  if (Test-Path -LiteralPath $nextDir) {
    Remove-Item -LiteralPath $nextDir -Recurse -Force
  }

  Write-Host "RUNNING_NPM_RUN_BUILD..." -ForegroundColor Cyan
  & npm run build
  if ($LASTEXITCODE -ne 0) {
    throw ("NEXT_BUILD_EXITED_WITH_" + $LASTEXITCODE)
  }

  Write-Host "INSTANT_FIX_BUILD_SUCCEEDED_OK" -ForegroundColor Green
}
catch {
  Write-Error ("INSTANT_FIX_NOW_ERROR: " + $_.Exception.Message)
  exit 1
}