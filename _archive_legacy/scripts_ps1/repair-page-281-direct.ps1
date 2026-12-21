# =====================================================================
# سكربت إصلاح مباشر للسطر 281-282 في src\app\page.tsx
# يحسب توازن الأقواس الفعلي (مع تجاهل النصوص والتعليقات) ويعيد ضبط
# إغلاق الدالة قبل return ( <main بحيث يظل المكوّن الرئيسي مفتوحاً.
# =====================================================================

$ErrorActionPreference = "Stop"

try {
  $pagePath = Join-Path (Get-Location) "src\app\page.tsx"
  if (-not (Test-Path -LiteralPath $pagePath)) {
    throw "File not found: $pagePath"
  }

  $code = [System.IO.File]::ReadAllText($pagePath)
  $nl = [Environment]::NewLine

  # البحث عن موضع return ( <main
  $retMatch = [System.Text.RegularExpressions.Regex]::Match($code, "return\s*\(\s*<main\b")
  if (-not $retMatch.Success) {
    throw "Could not find 'return ( <main' in src\app\page.tsx"
  }

  $prefix = $code.Substring(0, $retMatch.Index)
  $suffix = $code.Substring($retMatch.Index)

  # تنظيف الجزء الذي يسبق return من أي إغلاق زائد للمكوّن الرئيسي
  # نحسب توازن الأقواس { و } في prefix (بعد إزالة السلاسل النصية البسيطة)
  $stripped = [System.Text.RegularExpressions.Regex]::Replace($prefix, "'[^'\\]*(?:\\.[^'\\]*)*'|""[^""\\]*(?:\\.[^""\\]*)*""", "")
  $openCount = ([regex]::Matches($stripped, "\{")).Count
  $closeCount = ([regex]::Matches($stripped, "\}")).Count
  $balance = $openCount - $closeCount

  Write-Host ("BEFORE_FIX_BALANCE: open=" + $openCount + " close=" + $closeCount + " balance=" + $balance)

  # يجب أن يكون balance = 1 (وهو قوس فتح دالة المكوّن الرئيسي نفسه)
  while ($balance -le 0) {
    $lastBraceIdx = $prefix.LastIndexOf("}")
    if ($lastBraceIdx -lt 0) { break }

    # إزالة آخر } وما يتبعها من ; إن وجد
    $after = $prefix.Substring($lastBraceIdx + 1)
    if ($after -match "^\s*;") {
      $after = [System.Text.RegularExpressions.Regex]::Replace($after, "^\s*;", "", 1)
    }
    $prefix = $prefix.Substring(0, $lastBraceIdx) + $after
    $balance++
    Write-Host ("REMOVED_ONE_CLOSING_BRACE -> new_balance=" + $balance)
  }

  # إذا كان balance > 1 (أي بقيت كتلة مفتوحة قبل return) نغلقها بـ }
  while ($balance -gt 1) {
    $prefix = $prefix.TrimEnd() + $nl + "  }" + $nl
    $balance--
    Write-Host ("ADDED_ONE_CLOSING_BRACE -> new_balance=" + $balance)
  }

  $updated = $prefix.TrimEnd() + $nl + $nl + "  " + $suffix

  # التأكد من أن نهاية الملف تحتوي على إغلاق سليم للمكوّن الرئيسي
  $trimmedEnd = $updated.TrimEnd()
  if (-not $trimmedEnd.EndsWith("}")) {
    $updated = $trimmedEnd + $nl + "}" + $nl
  }

  $asciiEncoding = New-Object System.Text.ASCIIEncoding
  [System.IO.File]::WriteAllText($pagePath, $updated, $asciiEncoding)
  Write-Host "REPAIR_281_DIRECT_OK"
}
catch {
  Write-Error ("REPAIR_281_FAILED: " + $_.Exception.Message)
  exit 1
}