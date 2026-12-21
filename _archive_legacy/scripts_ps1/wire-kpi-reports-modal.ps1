# =====================================================================
# سكربت فحص وربط KpiReportsModal بصفحة src\app\page.tsx
# يستبدل المكوّن القديم المستدعى عند الضغط على زر Reports بالمكوّن الجديد
# =====================================================================

$ErrorActionPreference = "Stop"

try {
  $pagePath = Join-Path (Get-Location) "src\app\page.tsx"
  if (-not (Test-Path -LiteralPath $pagePath)) {
    throw "File not found: $pagePath"
  }

  $code = [System.IO.File]::ReadAllText($pagePath)
  $nl = [Environment]::NewLine

  # 1) التأكد من استيراد KpiReportsModal
  if (-not $code.Contains("KpiReportsModal")) {
    $importStatement = "import KpiReportsModal from '@/components/KpiReportsModal';" + $nl
    $useClientPattern = "['""]use client['""]\s*;"
    $ucMatch = [System.Text.RegularExpressions.Regex]::Match($code, $useClientPattern)
    if ($ucMatch.Success) {
      $code = $code.Replace($ucMatch.Value, $ucMatch.Value + $nl + $importStatement)
    }
    else {
      $code = $importStatement + $code
    }
  }

  # 2) البحث عن استدعاء مودال التقارير المرتبط بـ kpiModalOpen وتحديثه
  $modalTagPattern = "<[A-Za-z0-9_]+\s+[^>]*isOpen\s*=\s*\{\s*kpiModalOpen\s*\}[^>]*/?>"
  $modalMatch = [System.Text.RegularExpressions.Regex]::Match($code, $modalTagPattern, [System.Text.RegularExpressions.RegexOptions]::Singleline)

  if (-not $modalMatch.Success) {
    throw "Could not find modal component bound to kpiModalOpen in src\app\page.tsx"
  }

  # استخراج خاصية workspaceId المستخدمة في الصفحة إن وجدت
  $wsProp = ""
  if ($modalMatch.Value -match "workspaceId\s*=\s*\{([^}]+)\}") {
    $wsProp = " workspaceId={" + $matches[1].Trim() + "}"
  }
  elseif ($code.Contains("activeWorkspaceId")) {
    $wsProp = " workspaceId={activeWorkspaceId}"
  }
  elseif ($code.Contains("selectedWorkspaceId")) {
    $wsProp = " workspaceId={selectedWorkspaceId}"
  }

  $userEmailProp = ""
  if ($code.Contains("currentAccount")) {
    $userEmailProp = " currentUserEmail={currentAccount?.email}"
  }

  $newModalTag = "<KpiReportsModal isOpen={kpiModalOpen} onClose={() => setKpiModalOpen(false)}$wsProp$userEmailProp />"
  $code = $code.Replace($modalMatch.Value, $newModalTag)

  $asciiEncoding = New-Object System.Text.ASCIIEncoding
  [System.IO.File]::WriteAllText($pagePath, $code, $asciiEncoding)
  Write-Host "KPI_MODAL_WIRED_OK"
}
catch {
  Write-Error ("WIRE_KPI_MODAL_FAILED: " + $_.Exception.Message)
  exit 1
}