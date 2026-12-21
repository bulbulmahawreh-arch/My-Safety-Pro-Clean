$ErrorActionPreference = "Stop"

try {
  $filePath = Join-Path (Get-Location) "src\components\TasksBoardModal.tsx"
  if (-not (Test-Path -LiteralPath $filePath)) {
    throw "File not found: $filePath"
  }

  $code = [System.IO.File]::ReadAllText($filePath)
  $nl = [Environment]::NewLine

  # البحث عن الموضع الذي يسبق return ( <div مباشرة
  $retMatch = [System.Text.RegularExpressions.Regex]::Match($code, "return\s*\(\s*<div\b")
  if (-not $retMatch.Success) {
    throw "Could not find 'return ( <div' in TasksBoardModal.tsx"
  }

  $beforeReturn = $code.Substring(0, $retMatch.Index)
  $fromReturn = $code.Substring($retMatch.Index)

  # موازنة الأقواس قبل return ( بحيث يكون العمق = 1 (داخل دالة المكوّن الرئيسي)
  $stripped = [System.Text.RegularExpressions.Regex]::Replace(
    $beforeReturn,
    "//[^\r\n]*|/\*[\s\S]*?\*/|'[^'\\]*(?:\\.[^'\\]*)*'|""[^""\\]*(?:\\.[^""\\]*)*""",
    ""
  )

  $depth = 0
  foreach ($ch in $stripped.ToCharArray()) {
    if ($ch -eq '{') { $depth++ }
    elseif ($ch -eq '}') { $depth-- }
  }

  Write-Host ("BEFORE_326_FIX_DEPTH: " + $depth)

  while ($depth -lt 1) {
    $lastClose = $beforeReturn.LastIndexOf('}')
    if ($lastClose -lt 0) { break }
    $after = $beforeReturn.Substring($lastClose + 1)
    if ($after -match "^\s*;") {
      $after = [System.Text.RegularExpressions.Regex]::Replace($after, "^\s*;", "", 1)
    }
    $beforeReturn = $beforeReturn.Substring(0, $lastClose) + $after
    $depth++
  }

  while ($depth -gt 1) {
    $beforeReturn = $beforeReturn.TrimEnd() + $nl + "  }" + $nl
    $depth--
  }

  $fixedCode = $beforeReturn.TrimEnd() + $nl + $nl + "  " + $fromReturn

  # التأكد من إغلاق دالة المكوّن الرئيسي في نهاية الملف
  $trimmedEnd = $fixedCode.TrimEnd()
  if (-not $trimmedEnd.EndsWith("}")) {
    $fixedCode = $trimmedEnd + $nl + "}" + $nl
  }

  $utf8NoBom = New-Object System.Text.UTF8Encoding $false
  [System.IO.File]::WriteAllText($filePath, $fixedCode, $utf8NoBom)
  Write-Host "TASKS_BOARD_326_FIXED_OK"
}
catch {
  Write-Error ("FIX_326_FAILED: " + $_.Exception.Message)
  exit 1
}