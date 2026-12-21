# =====================================================================
# سكربت إصلاح خطأ Syntax في src\app\page.tsx عند السطر 281
# يزيل القوس الزائد ( } }; ) الواقع مباشرة قبل return ( <main
# =====================================================================

$ErrorActionPreference = "Stop"

try {
  $pagePath = Join-Path (Get-Location) "src\app\page.tsx"
  if (-not (Test-Path -LiteralPath $pagePath)) {
    throw "File not found: $pagePath"
  }

  $code = [System.IO.File]::ReadAllText($pagePath)

  # 1) إصلاح الحالة الظاهرة في الخطأ: وجود } }; قبل return ( <main مباشرة
  $brokenBlockPattern = "\}\s*\};\s*(return\s*\(\s*<main\b)"
  if ([System.Text.RegularExpressions.Regex]::IsMatch($code, $brokenBlockPattern)) {
    $code = [System.Text.RegularExpressions.Regex]::Replace($code, $brokenBlockPattern, "`$1", 1)
    Write-Host "REMOVED_PREMATURE_CLOSING_BRACE"
  }
  else {
    # فحص أي } منفردة مباشرة قبل return ( <main
    $altPattern = "\}\s*(return\s*\(\s*<main\b)"
    if ([System.Text.RegularExpressions.Regex]::IsMatch($code, $altPattern)) {
      $code = [System.Text.RegularExpressions.Regex]::Replace($code, $altPattern, "`$1", 1)
      Write-Host "REMOVED_SINGLE_PREMATURE_BRACE"
    }
    else {
      # طباعة الأسطر 270 إلى 290 للتشخيص الدقيق إن اختلفت الصياغة
      $lines = $code -split "\r?\n"
      $start = [Math]::Max(0, 268)
      $end = [Math]::Min($lines.Length - 1, 292)
      for ($i = $start; $i -le $end; $i++) {
        Write-Host ("Line " + ($i + 1) + ": " + $lines[$i])
      }
      throw "Pattern did not match automatically; see lines printed above."
    }
  }

  # 2) التأكد من وجود إغلاق سليم في نهاية الملف للدالة الرئيسية
  $trimmedEnd = $code.TrimEnd()
  if (-not $trimmedEnd.EndsWith("}")) {
    $nl = [Environment]::NewLine
    $code = $trimmedEnd + $nl + "}" + $nl
  }

  $asciiEncoding = New-Object System.Text.ASCIIEncoding
  [System.IO.File]::WriteAllText($pagePath, $code, $asciiEncoding)
  Write-Host "PAGE_SYNTAX_FIXED_OK"
}
catch {
  Write-Error ("FIX_SYNTAX_FAILED: " + $_.Exception.Message)
  exit 1
}