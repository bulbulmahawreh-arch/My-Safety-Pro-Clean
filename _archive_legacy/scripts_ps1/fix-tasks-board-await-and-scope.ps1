$ErrorActionPreference = "Stop"

try {
  $filePath = Join-Path (Get-Location) "src\components\TasksBoardModal.tsx"
  if (-not (Test-Path -LiteralPath $filePath)) {
    throw "File not found: $filePath"
  }

  $code = [System.IO.File]::ReadAllText($filePath)
  $nl = [Environment]::NewLine

  # 1) إذا كان await supabase.from('workspace_tasks') خارج دالة async، نغلفه بدالة async ذاتية التنفيذ داخل try/catch
  $orphanAwaitPattern = "(const\s+supabase\s*=\s*createClient\(\);\s*\r?\n\s*await\s+supabase\.from\('workspace_tasks'\)\.delete\(\)\.eq\('id',\s*taskId\);)"
  if ([System.Text.RegularExpressions.Regex]::IsMatch($code, $orphanAwaitPattern)) {
    $wrappedAwait = "void (async () => {" + $nl +
      "          try {" + $nl +
      "            `$1" + $nl +
      "          } catch {}" + $nl +
      "        })();"
    $code = [System.Text.RegularExpressions.Regex]::Replace($code, $orphanAwaitPattern, $wrappedAwait, 1)
    Write-Host "WRAPPED_WORKSPACE_TASKS_AWAIT_IN_ASYNC_IIFE"
  }

  # 2) تحديد موضع return ( <div الرئيسي في المكوّن
  $retMatch = [System.Text.RegularExpressions.Regex]::Match($code, "return\s*\(\s*<div\b")
  if (-not $retMatch.Success) {
    throw "Could not find main return ( <div in TasksBoardModal.tsx"
  }

  $beforeReturn = $code.Substring(0, $retMatch.Index)
  $fromReturn = $code.Substring($retMatch.Index)

  # موازنة الأقواس قبل return بحيث يكون العمق = 1 (داخل دالة المكوّن الرئيسي)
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

  Write-Host ("BRACE_DEPTH_BEFORE_RETURN: " + $depth)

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

  # التأكد من وجود قوس إغلاق المكوّن الرئيسي في نهاية الملف
  $trimmedEnd = $fixedCode.TrimEnd()
  if (-not $trimmedEnd.EndsWith("}")) {
    $fixedCode = $trimmedEnd + $nl + "}" + $nl
  }

  $utf8NoBom = New-Object System.Text.UTF8Encoding $false
  [System.IO.File]::WriteAllText($filePath, $fixedCode, $utf8NoBom)
  Write-Host "TASKS_BOARD_AWAIT_AND_SCOPE_FIXED_OK"
}
catch {
  Write-Error ("FIX_TASKS_BOARD_FAILED: " + $_.Exception.Message)
  exit 1
}