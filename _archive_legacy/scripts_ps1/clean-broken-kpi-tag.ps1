# =====================================================================
# سكربت تنظيف بقايا وسم KpiReportsModal المكسور في src\app\page.tsx
# وضبط استدعاء المودال بشكل سليم تماماً
# =====================================================================

$ErrorActionPreference = "Stop"

try {
  $pagePath = Join-Path (Get-Location) "src\app\page.tsx"
  if (-not (Test-Path -LiteralPath $pagePath)) {
    throw "File not found: $pagePath"
  }

  $code = [System.IO.File]::ReadAllText($pagePath)

  # 1) تنظيف أي بقايا نصية ناتجة عن استبدال وسم التقارير متعدد الأسطر
  $brokenTailPattern = "\s*setKpiModalOpen\(false\)\}\s*workspaceId=[^\r\n<]*currentUserEmail=[^\r\n<]*/?>"
  $code = [System.Text.RegularExpressions.Regex]::Replace($code, $brokenTailPattern, "")

  # 2) استبدال أي استدعاء غير مكتمل أو مكرر لـ KpiReportsModal باستدعاء نظيف
  $kpiTagPattern = "<KpiReportsModal\b[\s\S]*?/>"
  if ([System.Text.RegularExpressions.Regex]::IsMatch($code, $kpiTagPattern)) {
    $wsProp = ""
    if ($code.Contains("activeWorkspaceId")) {
      $wsProp = " workspaceId={activeWorkspaceId}"
    }
    elseif ($code.Contains("selectedWorkspaceId")) {
      $wsProp = " workspaceId={selectedWorkspaceId}"
    }

    $emailProp = ""
    if ($code.Contains("currentAccount")) {
      $emailProp = " currentUserEmail={isClientMounted ? currentAccount?.email : undefined}"
    }

    $cleanTag = "<KpiReportsModal isOpen={kpiModalOpen} onClose={() => setKpiModalOpen(false)}$wsProp$emailProp />"
    $code = [System.Text.RegularExpressions.Regex]::Replace($code, $kpiTagPattern, $cleanTag, 1)
  }

  $asciiEncoding = New-Object System.Text.ASCIIEncoding
  [System.IO.File]::WriteAllText($pagePath, $code, $asciiEncoding)
  Write-Host "BROKEN_KPI_TAG_CLEANED_OK"
}
catch {
  Write-Error ("CLEAN_KPI_TAG_FAILED: " + $_.Exception.Message)
  exit 1
}