$ErrorActionPreference = "Stop"

try {
  $pagePath = Join-Path (Get-Location) "src\app\page.tsx"
  if (-not (Test-Path -LiteralPath $pagePath)) {
    throw "File not found: $pagePath"
  }

  $lines = [System.IO.File]::ReadAllLines($pagePath)
  $nl = [Environment]::NewLine

  # عرض الأسطر 215 إلى 256 لتشخيص بداية الدالة
  $startDiag = [Math]::Max(0, 214)
  $endDiag = [Math]::Min($lines.Length - 1, 255)
  for ($i = $startDiag; $i -le $endDiag; $i++) {
    Write-Host ("{0}: {1}" -f ($i + 1), $lines[$i])
  }

  $code = $lines -join $nl

  # البحث عن الموضع الذي يسبق return ( <main مباشرة
  $retMatch = [System.Text.RegularExpressions.Regex]::Match($code, "return\s*\(\s*<main\b")
  if (-not $retMatch.Success) {
    throw "Could not find return ( <main"
  }

  $beforeReturn = $code.Substring(0, $retMatch.Index)
  $fromReturn = $code.Substring($retMatch.Index)

  # إزالة التعليقات والسلاسل النصية لحساب عمق الأقواس الحقيقي بدقة
  $noStrings = [System.Text.RegularExpressions.Regex]::Replace($beforeReturn, "//[^\r\n]*|/\*[\s\S]*?\*/|'[^'\\]*(?:\\.[^'\\]*)*'|""[^""\\]*(?:\\.[^""\\]*)*""", "")
  $depth = 0
  foreach ($ch in $noStrings.ToCharArray()) {
    if ($ch -eq '{') { $depth++ }
    elseif ($ch -eq '}') { $depth-- }
  }

  Write-Host ("COMPUTED_BRACE_DEPTH_BEFORE_RETURN: " + $depth)

  # إذا كان العمق أقل من 1، فهذا يعني أن قوساً (مثل }; في السطر 282) أغلق المكوّن الرئيسي مبكراً
  while ($depth -lt 1) {
    $lastClose = $beforeReturn.LastIndexOf('}')
    if ($lastClose -lt 0) { break }
    $after = $beforeReturn.Substring($lastClose + 1)
    if ($after -match "^\s*;") {
      $after = [System.Text.RegularExpressions.Regex]::Replace($after, "^\s*;", "", 1)
    }
    $beforeReturn = $beforeReturn.Substring(0, $lastClose) + $after
    $depth++
    Write-Host ("ADJUSTED_BRACE -> depth=" + $depth)
  }

  # إذا كان العمق أكبر من 1، نضيف أقواس الإغلاق الناقصة قبل return
  while ($depth -gt 1) {
    $beforeReturn = $beforeReturn.TrimEnd() + $nl + "  }" + $nl
    $depth--
    Write-Host ("ADDED_CLOSING_BRACE -> depth=" + $depth)
  }

  $finalCode = $beforeReturn.TrimEnd() + $nl + $nl + "  " + $fromReturn

  # التأكد من أن إغلاق المكوّن الرئيسي موجود في نهاية الملف
  $trimmedEnd = $finalCode.TrimEnd()
  if (-not $trimmedEnd.EndsWith("}")) {
    $finalCode = $trimmedEnd + $nl + "}" + $nl
  }

  $ascii = New-Object System.Text.ASCIIEncoding
  [System.IO.File]::WriteAllText($pagePath, $finalCode, $ascii)
  Write-Host "PAGE_281_FINAL_FIXED_OK"
}
catch {
  Write-Error ("FINAL_FIX_ERROR: " + $_.Exception.Message)
  exit 1
}