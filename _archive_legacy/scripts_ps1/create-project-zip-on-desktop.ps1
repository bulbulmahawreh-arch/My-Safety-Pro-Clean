$ErrorActionPreference = "Stop"

try {
  $projectRoot = Get-Location
  $desktopPath = [Environment]::GetFolderPath("Desktop")
  $targetFolder = Join-Path $desktopPath "My-Safety-Pro-Bundle"
  $zipFile = Join-Path $desktopPath "My-Safety-Pro-Bundle.zip"

  if (Test-Path -LiteralPath $targetFolder) {
    Remove-Item -LiteralPath $targetFolder -Recurse -Force
  }
  if (Test-Path -LiteralPath $zipFile) {
    Remove-Item -LiteralPath $zipFile -Force
  }

  New-Item -ItemType Directory -Path $targetFolder -Force | Out-Null

  $skipDirs = @("node_modules", ".next", ".git", "out", "dist")
  $skipFiles = @("*.log", "*.tsbuildinfo")

  Get-ChildItem -LiteralPath $projectRoot -Force | ForEach-Object {
    $name = $_.Name
    if ($skipDirs -contains $name) {
      return
    }
    if ($_.PSIsContainer) {
      Copy-Item -LiteralPath $_.FullName -Destination (Join-Path $targetFolder $name) -Recurse -Force
    }
    else {
      $ignore = $false
      foreach ($pat in $skipFiles) {
        if ($name -like $pat) {
          $ignore = $true
          break
        }
      }
      if (-not $ignore) {
        Copy-Item -LiteralPath $_.FullName -Destination (Join-Path $targetFolder $name) -Force
      }
    }
  }

  Compress-Archive -Path (Join-Path $targetFolder "*") -DestinationPath $zipFile -Force
  Write-Host ("ZIP_READY: " + $zipFile) -ForegroundColor Green
}
catch {
  Write-Error ("ZIP_ERROR: " + $_.Exception.Message)
  exit 1
}