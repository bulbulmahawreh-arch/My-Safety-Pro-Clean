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

  # إزالة جميع أزرار QR Inspection ثم إعادة زر واحد نظيف بجانب Incidents
  $btnRegex = '<button\s+type="button"\s+onClick=\{\(\) => setQrModalOpen\(true\)\}\s+className="[^"]*">\s*QR Inspection\s*</button>'
  $content = [System.Text.RegularExpressions.Regex]::Replace(
    $content,
    $btnRegex,
    "",
    [System.Text.RegularExpressions.RegexOptions]::Singleline
  )

  # تنظيف أي أسطر فارغة متراكمة ناتجة عن الحذف
  $content = [System.Text.RegularExpressions.Regex]::Replace($content, "(\r?\n\s*){3,}", [Environment]::NewLine + [Environment]::NewLine)

  $singleQrBtn = @"
          <button
            type="button"
            onClick={() => setQrModalOpen(true)}
            className="rounded-lg border border-emerald-500/80 bg-emerald-600/25 px-3 py-1 text-xs font-bold text-emerald-200 hover:bg-emerald-600/40"
          >
            QR Inspection
          </button>
"@

  $incidentsClosing = @"
          <button
            type="button"
            onClick={() => setIncidentsModalOpen(true)}
            className="rounded-lg border border-slate-600 bg-slate-800 px-3 py-1 text-xs font-semibold text-rose-300 hover:bg-slate-700"
          >
            Incidents
          </button>
"@

  if ($content.Contains($incidentsClosing)) {
    $content = $content.Replace(
      $incidentsClosing,
      $incidentsClosing + [Environment]::NewLine + [Environment]::NewLine + $singleQrBtn
    )
  }

  # حذف السكربتات المؤقتة القديمة إن وُجدت
  $oldScripts = @("clean-qr-and-save-git.ps1")
  foreach ($sName in $oldScripts) {
    $sPath = Join-Path $projectRoot $sName
    if (Test-Path -LiteralPath $sPath) {
      Remove-Item -LiteralPath $sPath -Force
    }
  }

  if ($content -ne $before) {
    $utf8NoBom = New-Object System.Text.UTF8Encoding $false
    [System.IO.File]::WriteAllText($pagePath, $content, $utf8NoBom)
    Write-Host "DEDUPED_QR_BUTTON_SUCCESS_OK" -ForegroundColor Green
  }
  else {
    Write-Host "QR_BUTTON_ALREADY_SINGLE" -ForegroundColor Yellow
  }

  git add src/app/page.tsx
  git add -u
  git commit -m "Deduplicate QR Inspection button in top toolbar"
  git log -n 2 --oneline
}
catch {
  Write-Error ("DEDUPE_QR_FAILED: " + $_.Exception.Message)
  exit 1
}