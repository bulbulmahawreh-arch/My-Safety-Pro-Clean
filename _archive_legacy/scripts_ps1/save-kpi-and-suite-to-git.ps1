$ErrorActionPreference = "Stop"

try {
  $projectRoot = Get-Location

  # التحقق من هوية Git المحلية وضبطها إذا لم تكن معرفة مسبقاً
  $existingName = git config user.name 2>$null
  if (-not $existingName) {
    git config user.name "Safety Pro Operator"
  }

  $existingEmail = git config user.email 2>$null
  if (-not $existingEmail) {
    git config user.email "safety-operator@local.app"
  }

  # إضافة التعديلات وحفظها في سجل Git
  git add src/components/KpiReportsModal.tsx
  git add -u
  git commit -m "Add KPI executive dashboard, print PDF and HTML report download"

  # إنشاء نسخة احتياطية مضغوطة على سطح المكتب
  $projectName = Split-Path -Leaf $projectRoot
  $desktopPath = [Environment]::GetFolderPath("Desktop")
  $backupDir = Join-Path $desktopPath "MySafetyPro_Backups"
  if (-not (Test-Path -LiteralPath $backupDir)) {
    New-Item -ItemType Directory -Path $backupDir -Force | Out-Null
  }

  $timestamp = Get-Date -Format "yyyy-MM-dd_HH-mm-ss"
  $zipPath = Join-Path $backupDir "${projectName}_kpi_reports_${timestamp}.zip"
  git archive --format=zip --output="$zipPath" HEAD

  Write-Host ("KPI_REPORTS_SAVED_TO_GIT_OK: " + $zipPath) -ForegroundColor Green
  git log -n 2 --oneline
}
catch {
  Write-Error ("SAVE_KPI_REPORTS_FAILED: " + $_.Exception.Message)
  exit 1
}