$ErrorActionPreference = "Stop"

try {
  $projectRoot = Get-Location

  # 1) حذف مجلد .next القديم لإزالة أي ملفات بناء تالفة أو متعارضة
  $nextDir = Join-Path $projectRoot ".next"
  if (Test-Path -LiteralPath $nextDir) {
    Remove-Item -LiteralPath $nextDir -Recurse -Force
    Write-Host "CLEARED_STALE_NEXT_CACHE_OK" -ForegroundColor Green
  }

  # 2) فحص نوع السكربتات المتاحة في package.json
  $pkgPath = Join-Path $projectRoot "package.json"
  if (-not (Test-Path -LiteralPath $pkgPath)) {
    Write-Error "MISSING_PACKAGE_JSON"
    exit 1
  }

  $pkgJson = Get-Content -LiteralPath $pkgPath -Raw | ConvertFrom-Json
  $scripts = $pkgJson.scripts

  # 3) التحقق من صحة البناء عبر next build لاكتشاف أي خطأ برمجي فوراً
  Write-Host "RUNNING_NEXT_BUILD_CHECK..." -ForegroundColor Cyan
  npm run build

  Write-Host "BUILD_CHECK_PASSED_SUCCESSFULLY_OK" -ForegroundColor Green
  Write-Host "Now run: npm run dev (or npm run start) to serve the app on http://localhost:3000" -ForegroundColor Yellow
}
catch {
  Write-Error ("SERVER_FIX_FAILED: " + $_.Exception.Message)
  exit 1
}