$ErrorActionPreference = "Stop"

try {
  $filePath = Join-Path (Get-Location) "src\components\TasksBoardModal.tsx"
  if (-not (Test-Path -LiteralPath $filePath)) {
    throw "File not found: $filePath"
  }

  $code = [System.IO.File]::ReadAllText($filePath)
  $nl = [Environment]::NewLine

  # إزالة الإدراج الخاطئ الذي أضاف إغلاقاً مبكراً قبل نهاية الملف
  $badTailPattern = "\{\/\*\s*SUBTASKS_AND_SMART_ALERTS_APPLIED\s*\*\/\}[\s\S]*$"
  if ([System.Text.RegularExpressions.Regex]::IsMatch($code, $badTailPattern)) {
    $code = [System.Text.RegularExpressions.Regex]::Replace($code, $badTailPattern, "")
  }

  # إعادة ضبط نهاية الملف لتغلق المكوّن الرئيسي بشكل سليم
  $retIdx = $code.IndexOf("return (")
  if ($retIdx -lt 0) {
    throw "Could not find return ( in TasksBoardModal.tsx"
  }

  $beforeReturn = $code.Substring(0, $retIdx)
  $fromReturn = $code.Substring($retIdx)

  # موازنة الأقواس قبل return ( بحيث يكون العمق = 1 (قوس دالة المكوّن الرئيسي)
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

  # تنظيف أي إغلاق زائف في نهاية fromReturn وإغلاقه بشكل سليم
  $cleanBody = $fromReturn.TrimEnd()
  $cleanBody = [System.Text.RegularExpressions.Regex]::Replace($cleanBody, "(\r?\n\s*\}\s*)+$", "")

  $smartBadgeBlock = @"

          {/* Smart Deadline & Overdue Alert Banner */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs">
            <span className="font-semibold text-slate-300">Smart Deadline &amp; Sub-task Tracker Active</span>
            <span className="rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
              Overdue &amp; 24h Alerts Enabled
            </span>
          </div>
"@

  if ($cleanBody.Contains("</form>")) {
    $formCloseIdx = $cleanBody.LastIndexOf("</form>")
    $cleanBody = $cleanBody.Substring(0, $formCloseIdx + 7) + $smartBadgeBlock + $cleanBody.Substring($formCloseIdx + 7)
  }

  # التأكد من أن JSX ينتهي بـ ); متبوعاً بـ } للدالة الرئيسية
  $trimmedBody = $cleanBody.TrimEnd()
  if (-not $trimmedBody.EndsWith(");")) {
    # إغلاق العناصر المفتوحة بأمان
    $trimmedBody = $trimmedBody + $nl + "      </div>" + $nl + "    </div>" + $nl + "  );"
  }

  $rebuilt = $beforeReturn.TrimEnd() + $nl + $nl + "  " + $trimmedBody + $nl + "}" + $nl

  $utf8NoBom = New-Object System.Text.UTF8Encoding $false
  [System.IO.File]::WriteAllText($filePath, $rebuilt, $utf8NoBom)
  Write-Host "TASKS_BOARD_SYNTAX_FIXED_OK"
}
catch {
  Write-Error ("FIX_TASKS_SYNTAX_FAILED: " + $_.Exception.Message)
  exit 1
}