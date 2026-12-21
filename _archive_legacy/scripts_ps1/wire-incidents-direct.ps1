$ErrorActionPreference = "Stop"

try {
  $pagePath = Join-Path (Get-Location) "src\app\page.tsx"
  if (-not (Test-Path -LiteralPath $pagePath)) {
    throw "File not found: $pagePath"
  }

  $code = [System.IO.File]::ReadAllText($pagePath)
  $nl = [Environment]::NewLine

  # 1) استيراد IncidentNearMissModal إذا لم يكن مستورداً
  if (-not $code.Contains("IncidentNearMissModal")) {
    $importLine = "import IncidentNearMissModal from '@/components/IncidentNearMissModal';"
    if ($code.Contains("import PermitToWorkModal from '@/components/PermitToWorkModal';")) {
      $code = $code.Replace(
        "import PermitToWorkModal from '@/components/PermitToWorkModal';",
        "import PermitToWorkModal from '@/components/PermitToWorkModal';" + $nl + $importLine
      )
    }
    else {
      $code = $importLine + $nl + $code
    }
  }

  # 2) إضافة حالة incidentsModalOpen إذا لم تكن موجودة
  if (-not $code.Contains("incidentsModalOpen")) {
    $stateLine = "  const [incidentsModalOpen, setIncidentsModalOpen] = useState(false);"
    if ($code.Contains("const [ptwModalOpen, setPtwModalOpen] = useState(false);")) {
      $code = $code.Replace(
        "const [ptwModalOpen, setPtwModalOpen] = useState(false);",
        "const [ptwModalOpen, setPtwModalOpen] = useState(false);" + $nl + $stateLine
      )
    }
    elseif ([System.Text.RegularExpressions.Regex]::IsMatch($code, "const\s+\[[^\]]+\]\s*=\s*useState[^;]*;")) {
      $code = [System.Text.RegularExpressions.Regex]::Replace(
        $code,
        "const\s+\[[^\]]+\]\s*=\s*useState[^;]*;",
        "`$0" + $nl + $stateLine,
        1
      )
    }
  }

  # 3) إضافة زر Incidents في شريط الأدوات إذا لم يكن موجوداً
  if (-not $code.Contains("setIncidentsModalOpen(true)")) {
    $incidentsBtn = @"
          <button
            type="button"
            onClick={() => setIncidentsModalOpen(true)}
            className="rounded-lg border border-slate-600 bg-slate-800 px-3 py-1 text-xs font-semibold text-rose-300 hover:bg-slate-700"
          >
            Incidents
          </button>
"@

    $ptwBtnPattern = "<button[^>]*onClick=\{\(\)\s*=>\s*setPtwModalOpen\(true\)\}[\s\S]*?</button>"
    if ([System.Text.RegularExpressions.Regex]::IsMatch($code, $ptwBtnPattern)) {
      $code = [System.Text.RegularExpressions.Regex]::Replace(
        $code,
        $ptwBtnPattern,
        "`$0" + $nl + $incidentsBtn,
        1
      )
    }
  }

  # 4) إضافة مكوّن <IncidentNearMissModal ... /> في نهاية الصفحة إذا لم يكن موجوداً
  if (-not $code.Contains("<IncidentNearMissModal")) {
    $wsProp = if ($code.Contains("activeWorkspaceId")) { "activeWorkspaceId" } else { "null" }
    $wsNameProp = if ($code.Contains("activeWorkspaceLabel")) { "activeWorkspaceLabel" } else { "$wsProp || 'All / Local'" }
    $assigneeProp = if ($code.Contains("isClientMounted") -and $code.Contains("currentAccount")) {
      "isClientMounted ? currentAccount?.email : undefined"
    }
    elseif ($code.Contains("currentAccount")) {
      "currentAccount?.email"
    }
    else {
      "undefined"
    }

    $modalBlock = @"
      <IncidentNearMissModal
        isOpen={incidentsModalOpen}
        onClose={() => setIncidentsModalOpen(false)}
        workspaceId={$wsProp}
        workspaceName={$wsNameProp}
        defaultAssigneeEmail={$assigneeProp}
      />
"@

    $ptwTagPattern = "<PermitToWorkModal\b[\s\S]*?/>"
    if ([System.Text.RegularExpressions.Regex]::IsMatch($code, $ptwTagPattern)) {
      $code = [System.Text.RegularExpressions.Regex]::Replace(
        $code,
        $ptwTagPattern,
        "`$0" + $nl + $nl + $modalBlock,
        1
      )
    }
    elseif ($code.Contains("</main>")) {
      $code = $code.Replace("</main>", $modalBlock + $nl + "</main>")
    }
  }

  $utf8NoBom = New-Object System.Text.UTF8Encoding $false
  [System.IO.File]::WriteAllText($pagePath, $code, $utf8NoBom)
  Write-Host "INCIDENTS_WIRED_DIRECT_OK"
}
catch {
  Write-Error ("WIRE_INCIDENTS_FAILED: " + $_.Exception.Message)
  exit 1
}