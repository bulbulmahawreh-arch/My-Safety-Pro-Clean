$ErrorActionPreference = "Stop"

try {
  $projectRoot = Get-Location
  $pagePath = Join-Path $projectRoot "src\app\page.tsx"

  if (-not (Test-Path -LiteralPath $pagePath)) {
    Write-Error ("MISSING_PAGE_FILE: " + $pagePath)
    exit 1
  }

  $content = [System.IO.File]::ReadAllText($pagePath)
  $navRegex = 'const\s+navItems:\s*\{\s*key:\s*ExtendedMenuKey;\s*label:\s*string\s*\}\[\]\s*=\s*\[[\s\S]*?\];'

  $cleanNav = @"
const navItems: { key: ExtendedMenuKey; label: string }[] = [
    { key: 'safety_risk', label: 'سجل المخاطر والتفتيش' },
    { key: 'clinic_emergency', label: 'العيادة والطوارئ' },
    { key: 'permits_equipment', label: 'التصاريح والمعدات' },
    { key: 'training_awareness', label: 'التدريب والتوعية' },
    { key: 'risk_analysis', label: 'تحليل المخاطر' },
    { key: 'ready_forms', label: 'النماذج الجاهزة' },
    { key: 'settings_zones', label: 'الإعدادات والمناطق' },
  ];
"@

  if ([System.Text.RegularExpressions.Regex]::IsMatch($content, $navRegex)) {
    $updated = [System.Text.RegularExpressions.Regex]::Replace($content, $navRegex, $cleanNav, 1)
    $utf8NoBom = New-Object System.Text.UTF8Encoding $false
    [System.IO.File]::WriteAllText($pagePath, $updated, $utf8NoBom)
    Write-Host "NAV_LABELS_CLEANED_OK" -ForegroundColor Green
  }

  $nextDir = Join-Path $projectRoot ".next"
  if (Test-Path -LiteralPath $nextDir) {
    Remove-Item -LiteralPath $nextDir -Recurse -Force
  }

  Write-Host "RUNNING_NEXT_BUILD..." -ForegroundColor Cyan
  & npm run build
  if ($LASTEXITCODE -ne 0) {
    throw "BUILD_FAILED_EXIT_$LASTEXITCODE"
  }

  Write-Host "BUILD_PASSED_CLEANLY_OK" -ForegroundColor Green
}
catch {
  Write-Error ("FIX_NAV_LABELS_FAILED: " + $_.Exception.Message)
  exit 1
}