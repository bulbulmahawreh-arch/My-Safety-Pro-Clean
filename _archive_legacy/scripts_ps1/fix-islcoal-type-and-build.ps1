$ErrorActionPreference = "Stop"

try {
  $projectRoot = Get-Location
  $pagePath = Join-Path $projectRoot "src\app\page.tsx"

  if (-not (Test-Path -LiteralPath $pagePath)) {
    Write-Error ("MISSING_PAGE_FILE: " + $pagePath)
    exit 1
  }

  # 1) إزالة الخاصية غير المعرّفة isLocal: true من كائن WorkspaceItem
  $content = [System.IO.File]::ReadAllText($pagePath)
  $updated = [System.Text.RegularExpressions.Regex]::Replace(
    $content,
    ",\s*\r?\n\s*isLocal:\s*true\s*,?",
    ""
  )

  if ($updated -ne $content) {
    $utf8NoBom = New-Object System.Text.UTF8Encoding $false
    [System.IO.File]::WriteAllText($pagePath, $updated, $utf8NoBom)
    Write-Host "REMOVED_INVALID_ISLOCAL_PROP_OK" -ForegroundColor Green
  }
  else {
    Write-Host "ISLOCAL_PROP_NOT_FOUND_OR_ALREADY_CLEAN" -ForegroundColor Yellow
  }

  # 2) مسح ذاكرة .next القديمة وتشغيل next build مع إيقاف التنفيذ فوراً إذا فشل البناء
  $nextDir = Join-Path $projectRoot ".next"
  if (Test-Path -LiteralPath $nextDir) {
    Remove-Item -LiteralPath $nextDir -Recurse -Force
  }

  Write-Host "RUNNING_STRICT_NEXT_BUILD..." -ForegroundColor Cyan
  & npm run build
  if ($LASTEXITCODE -ne 0) {
    throw "NEXT_BUILD_FAILED_WITH_EXIT_CODE_$LASTEXITCODE"
  }

  Write-Host "STRICT_BUILD_SUCCEEDED_OK" -ForegroundColor Green
  Write-Host "Run: npm run dev" -ForegroundColor Yellow
}
catch {
  Write-Error ("FIX_BUILD_FAILED: " + $_.Exception.Message)
  exit 1
}