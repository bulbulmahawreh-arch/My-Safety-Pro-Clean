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

  # استبدال مصفوفة navItems التي تستخدم t.nav غير الموجودة في نوع الترجمة بالمفاتيح الفعلية الآمنة
  $navBlockPattern = 'const\s+navItems:\s*\{\s*key:\s*ExtendedMenuKey;\s*label:\s*string\s*\}\[\]\s*=\s*\[[\s\S]*?\];'
  $cleanNavBlock = @"
const navItems: { key: ExtendedMenuKey; label: string }[] = [
    { key: 'safety_risk', label: t.safety || 'سجل المخاطر والتفتيش' },
    { key: 'clinic_emergency', label: t.clinic || 'العيادة والطوارئ' },
    { key: 'permits_equipment', label: t.permits || 'التصاريح والمعدات' },
    { key: 'training_awareness', label: t.training || 'التدريب والتوعية' },
    { key: 'risk_analysis', label: t.risk || 'تحليل المخاطر' },
    { key: 'ready_forms', label: t.forms || 'النماذج الجاهزة' },
    { key: 'settings_zones', label: t.settings || 'الإعدادات والمناطق' },
  ];
"@

  if ([System.Text.RegularExpressions.Regex]::IsMatch($updated, $navBlockPattern)) {
    $updated = [System.Text.RegularExpressions.Regex]::Replace($updated, $navBlockPattern, $cleanNavBlock, 1)
  }

  if ($updated -ne $content) {
    $utf8NoBom = New-Object System.Text.UTF8Encoding $false
    [System.IO.File]::WriteAllText($pagePath, $updated, $utf8NoBom)
    Write-Host "FIXED_NAV_ITEMS_TYPE_OK" -ForegroundColor Green
  }
  else {
    Write-Host "NAV_ITEMS_ALREADY_UPDATED" -ForegroundColor Yellow
  }

  $nextDir = Join-Path $projectRoot ".next"
  if (Test-Path -LiteralPath $nextDir) {
    Remove-Item -LiteralPath $nextDir -Recurse -Force
  }

  Write-Host "RUNNING_NEXT_BUILD..." -ForegroundColor Cyan
  & npm run build
  if ($LASTEXITCODE -ne 0) {
    throw "NEXT_BUILD_FAILED_WITH_EXIT_CODE_$LASTEXITCODE"
  }

  Write-Host "BUILD_SUCCEEDED_CLEANLY_OK" -ForegroundColor Green
}
catch {
  Write-Error ("FIX_NAV_BUILD_FAILED: " + $_.Exception.Message)
  exit 1
}