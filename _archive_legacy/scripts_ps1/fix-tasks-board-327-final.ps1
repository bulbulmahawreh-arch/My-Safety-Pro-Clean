$ErrorActionPreference = "Stop"

try {
  $filePath = Join-Path (Get-Location) "src\components\TasksBoardModal.tsx"
  if (-not (Test-Path -LiteralPath $filePath)) {
    throw "File not found: $filePath"
  }

  $lines = [System.IO.File]::ReadAllLines($filePath)
  $nl = [Environment]::NewLine

  # البحث عن سطر return ( الذي يتبعه <div className="fixed inset-0
  $retIdx = -1
  for ($i = 0; $i -lt $lines.Length - 1; $i++) {
    if ($lines[$i].Trim() -eq "return (" -and $lines[$i + 1] -match "<div\s+className=") {
      $retIdx = $i
      break
    }
  }

  if ($retIdx -lt 0) {
    throw "Could not find return ( <div line in TasksBoardModal.tsx"
  }

  # إزالة أي أسطر إغلاق معزولة مثل })(); أو }; أو } في الأسطر القليلة السابقة لـ return (
  $kept = New-Object System.Collections.Generic.List[string]
  $windowStart = [Math]::Max(0, $retIdx - 4)

  for ($i = 0; $i -lt $lines.Length; $i++) {
    if ($i -ge $windowStart -and $i -lt $retIdx) {
      $t = $lines[$i].Trim()
      if ($t -eq "})();" -or $t -eq "};" -or $t -eq "}") {
        Write-Host ("REMOVED_STRAY_CLOSER_AT_LINE_" + ($i + 1) + ": " + $lines[$i])
        continue
      }
    }
    $kept.Add($lines[$i])
  }

  $code = ($kept.ToArray() -join $nl) + $nl

  # التأكد من إغلاق المكوّن الرئيسي في نهاية الملف
  $trimmedEnd = $code.TrimEnd()
  if (-not $trimmedEnd.EndsWith("}")) {
    $code = $trimmedEnd + $nl + "}" + $nl
  }

  $utf8NoBom = New-Object System.Text.UTF8Encoding $false
  [System.IO.File]::WriteAllText($filePath, $code, $utf8NoBom)
  Write-Host "TASKS_BOARD_327_FINAL_OK"
}
catch {
  Write-Error ("FIX_327_FINAL_FAILED: " + $_.Exception.Message)
  exit 1
}