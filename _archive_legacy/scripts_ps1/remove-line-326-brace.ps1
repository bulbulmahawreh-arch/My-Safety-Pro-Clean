$ErrorActionPreference = "Stop"

try {
  $filePath = Join-Path (Get-Location) "src\components\TasksBoardModal.tsx"
  if (-not (Test-Path -LiteralPath $filePath)) {
    throw "File not found: $filePath"
  }

  $lines = [System.IO.File]::ReadAllLines($filePath)
  $nl = [Environment]::NewLine

  # البحث عن السطر الذي يحتوي على return ( يتبعه <div className="fixed inset-0
  $retLineIdx = -1
  for ($i = 0; $i -lt $lines.Length - 1; $i++) {
    if ($lines[$i].Trim() -eq "return (" -and $lines[$i + 1] -match "<div\s+className=") {
      $retLineIdx = $i
      break
    }
  }

  if ($retLineIdx -lt 0) {
    throw "Could not find return ( <div line in TasksBoardModal.tsx"
  }

  # فحص الأسطر القليلة السابقة لـ return ( وإزالة أي سطر يحتوي فقط على }; أو }
  $filtered = New-Object System.Collections.Generic.List[string]
  $checkStart = [Math]::Max(0, $retLineIdx - 4)

  for ($i = 0; $i -lt $lines.Length; $i++) {
    if ($i -ge $checkStart -and $i -lt $retLineIdx) {
      $trimmed = $lines[$i].Trim()
      if ($trimmed -eq "};" -or $trimmed -eq "}") {
        Write-Host ("REMOVED_STRAY_LINE_" + ($i + 1) + ": " + $lines[$i])
        continue
      }
    }
    $filtered.Add($lines[$i])
  }

  $updatedText = ($filtered.ToArray() -join $nl) + $nl
  $utf8NoBom = New-Object System.Text.UTF8Encoding $false
  [System.IO.File]::WriteAllText($filePath, $updatedText, $utf8NoBom)
  Write-Host "LINE_326_BRACE_REMOVED_OK"
}
catch {
  Write-Error ("REMOVE_LINE_326_FAILED: " + $_.Exception.Message)
  exit 1
}