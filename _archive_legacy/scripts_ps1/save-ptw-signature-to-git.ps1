$ErrorActionPreference = "Stop"

try {
  $projectRoot = Get-Location

  # 1) حذف السكربتات المؤقتة السابقة إذا كانت موجودة لتنظيف مجلد المشروع
  $tempScripts = @(
    "fix-ptw-syntax-clean.ps1",
    "fix-ptw-signature-save.ps1",
    "add-ptw-digital-signature.ps1"
  )

  foreach ($scriptName in $tempScripts) {
    $scriptPath = Join-Path $projectRoot $scriptName
    if (Test-Path -LiteralPath $scriptPath) {
      Remove-Item -LiteralPath $scriptPath -Force
      Write-Host ("CLEANED_TEMP_SCRIPT: " + $scriptName) -ForegroundColor DarkGray
    }
  }

  # 2) التأكد من ضبط هوية Git المحلية إذا لم تكن مضبوطة
  $existingName = git config user.name 2>$null
  if (-not $existingName) {
    git config user.name "Safety Pro Operator"
  }

  $existingEmail = git config user.email 2>$null
  if (-not $existingEmail) {
    git config user.email "safety-operator@local.app"
  }

  # 3) حفظ التعديلات في سجل Git
  git add src/components/PermitToWorkModal.tsx
  git add -u
  git commit -m "Add PTW digital signature approval and expiry radar"

  # 4) إنشاء نسخة احتياطية مضغوطة على سطح المكتب
  $projectName = Split-Path -Leaf $projectRoot
  $desktopPath = [Environment]::GetFolderPath("Desktop")
  $backupDir = Join-Path $desktopPath "MySafetyPro_Backups"
  if (-not (Test-Path -LiteralPath $backupDir)) {
    New-Item -ItemType Directory -Path $backupDir -Force | Out-Null
  }

  $timestamp = Get-Date -Format "yyyy-MM-dd_HH-mm-ss"
  $zipPath = Join-Path $backupDir "${projectName}_ptw_signature_${timestamp}.zip"
  git archive --format=zip --output="$zipPath" HEAD

  Write-Host ("PTW_GIT_SAVE_AND_BACKUP_OK: " + $zipPath) -ForegroundColor Green
  git log -n 2 --oneline
}
catch {
  Write-Error ("PTW_GIT_SAVE_FAILED: " + $_.Exception.Message)
  exit 1
}