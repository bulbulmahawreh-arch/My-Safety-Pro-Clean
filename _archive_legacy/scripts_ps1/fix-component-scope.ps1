# =====================================================================
# سكربت إصلاح نطاق المكوّن الرئيسي في src\app\page.tsx
# يتأكد أن دالة handleCreateWorkspace مغلقة بشكل سليم قبل return ( <main
# وأن المكوّن الرئيسي نفسه يظل مفتوحاً ليشمل return ( <main ... )
# =====================================================================

$ErrorActionPreference = "Stop"

try {
  $pagePath = Join-Path (Get-Location) "src\app\page.tsx"
  if (-not (Test-Path -LiteralPath $pagePath)) {
    throw "File not found: $pagePath"
  }

  $code = [System.IO.File]::ReadAllText($pagePath)
  $nl = [Environment]::NewLine

  # البحث عن السطر الذي يسبق return ( <main مباشرة
  $pattern = "(setStatusBanner\(msg\);\s*\r?\n\s*\}\s*\r?\n\s*\};\s*\r?\n)(\s*return\s*\(\s*<main\b)"
  if ([System.Text.RegularExpressions.Regex]::IsMatch($code, $pattern)) {
    # استبدال الإغلاق المزدوج بإغلاق الدالة الداخلية مع إبقاء المكوّن الرئيسي مفتوحاً
    # نتحقق من توازن الأقواس من بداية الملف حتى return ( <main
    $idx = $code.IndexOf("return (")
    if ($idx -lt 0) { $idx = $code.IndexOf("return(") }

    $prefix = $code.Substring(0, $idx)
    $suffix = $code.Substring($idx)

    # حساب عدد الأقواس المفتوحة مقابل المغلقة في الجزء الأول (قبل return)
    $openBraces = ([regex]::Matches($prefix, "\{")).Count
    $closeBraces = ([regex]::Matches($prefix, "\}")).Count
    $diff = $openBraces - $closeBraces

    Write-Host ("BRACE_BALANCE_BEFORE_RETURN: open=" + $openBraces + " close=" + $closeBraces + " diff=" + $diff)

    if ($diff -le 0) {
      # المكوّن الرئيسي أُغلق مبكراً بمقدار (1 - diff) قوس!
      $neededToReopen = 1 - $diff
      for ($k = 0; $k -lt $neededToReopen; $k++) {
        $lastClose = $prefix.LastIndexOf("}")
        if ($lastClose -ge 0) {
          # إزالة آخر قوس إغلاق زائد (أو ; بعده) قبل return
          $afterBrace = $prefix.Substring($lastClose + 1)
          if ($afterBrace -match "^\s*;") {
            $prefix = $prefix.Substring(0, $lastClose) + [regex]::Replace($afterBrace, "^\s*;", "")
          }
          else {
            $prefix = $prefix.Substring(0, $lastClose) + $afterBrace
          }
        }
      }
      $code = $prefix + $suffix
      Write-Host "REOPENED_MAIN_COMPONENT_SCOPE"
    }
  }
  else {
    # طباعة الأسطر 245 إلى 285 للتشخيص إذا اختلفت الصياغة
    $lines = $code -split "\r?\n"
    $s = [Math]::Max(0, 245)
    $e = [Math]::Min($lines.Length - 1, 286)
    for ($i = $s; $i -le $e; $i++) {
      Write-Host ("Line " + ($i + 1) + ": " + $lines[$i])
    }
    throw "Could not match block before return ( <main"
  }

  $asciiEncoding = New-Object System.Text.ASCIIEncoding
  [System.IO.File]::WriteAllText($pagePath, $code, $asciiEncoding)
  Write-Host "COMPONENT_SCOPE_FIXED_OK"
}
catch {
  Write-Error ("FIX_SCOPE_FAILED: " + $_.Exception.Message)
  exit 1
}