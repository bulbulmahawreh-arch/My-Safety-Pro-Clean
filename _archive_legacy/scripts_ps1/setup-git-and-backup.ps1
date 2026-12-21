$ErrorActionPreference = "Stop"

# ==============================================================================
# 1. إنشاء نسخة احتياطية مضغوطة (ZIP) لكامل المشروع على سطح المكتب
# ==============================================================================
try {
    $projectRoot = Get-Location
    $projectName = Split-Path -Leaf $projectRoot
    $desktopPath = [Environment]::GetFolderPath("Desktop")
    $backupDir = Join-Path $desktopPath "MySafetyPro_Backups"

    if (-not (Test-Path -LiteralPath $backupDir)) {
        New-Item -ItemType Directory -Path $backupDir -Force | Out-Null
    }

    $timestamp = Get-Date -Format "yyyy-MM-dd_HH-mm-ss"
    $zipPath = Join-Path $backupDir "${projectName}_backup_${timestamp}.zip"

    # مرحلة مؤقتة لاستثناء المجلدات الضخمة غير الضرورية للنسخ الاحتياطي
    $tempStage = Join-Path $env:TEMP ("msp_stage_" + [guid]::NewGuid().ToString("N"))
    New-Item -ItemType Directory -Path $tempStage -Force | Out-Null

    $excludeDirs = @("node_modules", ".next", ".git", "out", "dist")
    Get-ChildItem -LiteralPath $projectRoot -Force | Where-Object {
        -not ($_.PSIsContainer -and ($excludeDirs -contains $_.Name))
    } | ForEach-Object {
        Copy-Item -LiteralPath $_.FullName -Destination $tempStage -Recurse -Force
    }

    Compress-Archive -Path (Join-Path $tempStage "*") -DestinationPath $zipPath -Force
    Remove-Item -LiteralPath $tempStage -Recurse -Force

    Write-Host ("BACKUP_CREATED_OK: " + $zipPath) -ForegroundColor Green
}
catch {
    Write-Warning ("BACKUP_STEP_WARNING: " + $_.Exception.Message)
}

# ==============================================================================
# 2. التحقق من وجود Git وتثبيته تلقائياً عبر winget إذا لم يكن مثبتاً
# ==============================================================================
try {
    $gitCmd = Get-Command git -ErrorAction SilentlyContinue
    if (-not $gitCmd) {
        Write-Host "GIT_NOT_FOUND_CHECKING_WINGET..." -ForegroundColor Yellow
        $wingetCmd = Get-Command winget -ErrorAction SilentlyContinue
        if ($wingetCmd) {
            winget install --id Git.Git -e --source winget --accept-package-agreements --accept-source-agreements
            Write-Host "GIT_INSTALLED_PLEASE_RESTART_POWERSHELL_TO_USE_GIT" -ForegroundColor Green
        }
        else {
            Write-Host "WINGET_NOT_AVAILABLE. Please install Git from https://git-scm.com" -ForegroundColor Red
        }
    }
    else {
        Write-Host ("GIT_READY: " + $gitCmd.Source) -ForegroundColor Green
    }
}
catch {
    Write-Error ("GIT_SETUP_FAILED: " + $_.Exception.Message)
    exit 1
}