$ErrorActionPreference = "Stop"

try {
  $projectRoot = Get-Location

  # 1) حذف السكربتات المؤقتة القديمة حتى يبقى مجلد المشروع نظيفاً ومرتباً
  $tempScripts = @(
    "upgrade-csv-sep-comma.ps1",
    "fix-csv-utf8-encoding.ps1",
    "force-csv-utf8-bom-fix.ps1",
    "repair-csv-arabic-text.ps1",
    "fix-arabic-mojibake-and-bom-clean.ps1",
    "fix-csv-export-clean-final.ps1",
    "fix-arabic-bytes-direct.ps1",
    "fix-csv-real-arabic-final.ps1",
    "fix-csv-exact-final.ps1",
    "fix-excel-utf16le-definitive.ps1"
  )

  foreach ($scriptName in $tempScripts) {
    $scriptPath = Join-Path $projectRoot $scriptName
    if (Test-Path -LiteralPath $scriptPath) {
      Remove-Item -LiteralPath $scriptPath -Force
      Write-Host ("CLEANED_TEMP_SCRIPT: " + $scriptName) -ForegroundColor DarkGray
    }
  }

  # 2) التحقق من إعدادات هوية Git المحلية
  $existingName = git config user.name 2>$null
  if (-not $existingName) {
    git config user.name "Safety Pro Operator"
  }

  $existingEmail = git config user.email 2>$null
  if (-not $existingEmail) {
    git config user.email "safety-operator@local.app"
  }

  # 3) حفظ جميع التعديلات في سجل Git
  git add src/components/IncidentNearMissModal.tsx src/components/PermitToWorkModal.tsx src/components/InteractiveRiskMatrixModal.tsx src/components/TasksBoardModal.tsx
  git add -u
  git commit -m "Fix Excel CSV export with UTF-16LE BOM and tab columns for Arabic text"

  # 4) إنشاء نسخة احتياطية مضغوطة على سطح المكتب
  $projectName = Split-Path -Leaf $projectRoot
  $desktopPath = [Environment]::GetFolderPath("Desktop")
  $backupDir = Join-Path $desktopPath "MySafetyPro_Backups"
  if (-not (Test-Path -LiteralPath $backupDir)) {
    New-Item -ItemType Directory -Path $backupDir -Force | Out-Null
  }

  $timestamp = Get-Date -Format "yyyy-MM-dd_HH-mm-ss"
  $zipPath = Join-Path $backupDir "${projectName}_clean_excel_fix_${timestamp}.zip"
  git archive --format=zip --output="$zipPath" HEAD

  Write-Host ("GIT_COMMIT_AND_BACKUP_DONE_OK: " + $zipPath) -ForegroundColor Green
  git log -n 1 --oneline
}
catch {
  Write-Error ("SAVE_GIT_FAILED: " + $_.Exception.Message)
  exit 1
}