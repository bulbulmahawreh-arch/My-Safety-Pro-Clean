# =====================================================================
# سكربت إصلاح إغلاق كتلة catch ودالة إنشاء مساحة العمل في src\app\page.tsx
# يعيد } و }; بين setStatusBanner(msg); و return ( <main
# =====================================================================

$ErrorActionPreference = "Stop"

try {
  $pagePath = Join-Path (Get-Location) "src\app\page.tsx"
  if (-not (Test-Path -LiteralPath $pagePath)) {
    throw "File not found: $pagePath"
  }

  $code = [System.IO.File]::ReadAllText($pagePath)
  $nl = [Environment]::NewLine

  $brokenPattern = "(setStatusBanner\(msg\);)\s*(return\s*\(\s*<main\b)"
  if ([System.Text.RegularExpressions.Regex]::IsMatch($code, $brokenPattern)) {
    $replacement = "`$1" + $nl + "  }" + $nl + "};" + $nl + $nl + "  `$2"
    $code = [System.Text.RegularExpressions.Regex]::Replace($code, $brokenPattern, $replacement, 1)
    Write-Host "RESTORED_CATCH_AND_HANDLER_BRACES"
  }
  else {
    throw "Could not find setStatusBanner(msg); followed by return ( <main"
  }

  # إزالة أي قوس إغلاق مكرر في نهاية الملف
  $trimmed = $code.TrimEnd()
  if ($trimmed.EndsWith("}" + $nl + "}")) {
    $code = $trimmed.Substring(0, $trimmed.Length - ($nl.Length + 1)) + $nl
    Write-Host "REMOVED_EXTRA_TRAILING_BRACE"
  }

  $asciiEncoding = New-Object System.Text.ASCIIEncoding
  [System.IO.File]::WriteAllText($pagePath, $code, $asciiEncoding)
  Write-Host "CATCH_CLOSE_FIXED_OK"
}
catch {
  Write-Error ("RESTORE_CATCH_FAILED: " + $_.Exception.Message)
  exit 1
}