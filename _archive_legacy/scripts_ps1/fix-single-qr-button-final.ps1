$ErrorActionPreference = "Stop"

try {
  $projectRoot = Get-Location
  $pagePath = Join-Path $projectRoot "src\app\page.tsx"

  if (-not (Test-Path -LiteralPath $pagePath)) {
    Write-Error ("MISSING_PAGE_FILE: " + $pagePath)
    exit 1
  }

  $content = [System.IO.File]::ReadAllText($pagePath)
  $before = $content

  # إزالة كل الأزرار التي تحتوي على نص QR Inspection بالكامل
  $allQrButtonsRegex = '<button\b[^>]*>[\s\S]*?QR Inspection[\s\S]*?</button>'
  $content = [System.Text.RegularExpressions.Regex]::Replace(
    $content,
    $allQrButtonsRegex,
    "",
    [System.Text.RegularExpressions.RegexOptions]::Singleline
  )

  # تنظيف أي فراغات أو أسطر فارغة زائدة
  $content = [System.Text.RegularExpressions.Regex]::Replace(
    $content,
    "(\r?\n\s*){3,}",
    [Environment]::NewLine + [Environment]::NewLine
  )

  $singleButton = @"
          <button
            type="button"
            onClick={() => setQrModalOpen(true)}
            className="rounded-lg border border-emerald-500/80 bg-emerald-600/25 px-3 py-1 text-xs font-bold text-emerald-200 hover:bg-emerald-600/40"
          >
            QR Inspection
          </button>
"@

  $incidentsBtnBlock = @"
          <button
            type="button"
            onClick={() => setIncidentsModalOpen(true)}
            className="rounded-lg border border-slate-600 bg-slate-800 px-3 py-1 text-xs font-semibold text-rose-300 hover:bg-slate-700"
          >
            Incidents
          </button>
"@

  if ($content.Contains($incidentsBtnBlock)) {
    $content = $content.Replace(
      $incidentsBtnBlock,
      $incidentsBtnBlock + [Environment]::NewLine + [Environment]::NewLine + $singleButton
    )
  }
  else {
    $content = $content.Replace(
      "onClick={() => setKpiModalOpen(true)}",
      "onClick={() => setQrModalOpen(true)}"
    )
  }

  if ($content -ne $before) {
    $utf8NoBom = New-Object System.Text.UTF8Encoding $false
    [System.IO.File]::WriteAllText($pagePath, $content, $utf8NoBom)
    Write-Host "SINGLE_QR_BUTTON_FIXED_OK" -ForegroundColor Green
  }
  else {
    Write-Host "NO_CHANGE_NEEDED_QR_BUTTON" -ForegroundColor Yellow
  }

  git add src/app/page.tsx
  git add -u
  git commit -m "Ensure single QR Inspection button in top toolbar"
  git log -n 2 --oneline
}
catch {
  Write-Error ("FIX_SINGLE_QR_FAILED: " + $_.Exception.Message)
  exit 1
}