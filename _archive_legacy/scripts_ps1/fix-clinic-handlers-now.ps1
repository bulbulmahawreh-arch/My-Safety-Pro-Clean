$ErrorActionPreference = "Stop"

try {
  $projectRoot = Get-Location
  $pagePath = Join-Path $projectRoot "src\app\page.tsx"

  if (-not (Test-Path -LiteralPath $pagePath)) {
    throw ("MISSING_PAGE_FILE: " + $pagePath)
  }

  $content = [System.IO.File]::ReadAllText($pagePath)
  $before = $content

  if (-not $content.Contains("const handleAddClinic =")) {
    $clinicHandlersBlock = @'

  const handleAddClinic = async (entry: ClinicEmergencyEntry) => {
    if (activeRole === 'Viewer') {
      setStatusBanner('صلاحية Viewer تسمح بالعرض فقط ولا تسمح بإضافة بلاغات العيادة.');
      return;
    }
    const result = await addClinicLog(entry, activeWorkspaceId ?? undefined);
    setClinicLogs(result.logs);
    setStatusBanner(t.common.savedSuccess);
  };

  const handleChangeClinicStatus = async (
    id: string,
    status: ClinicEmergencyEntry['status']
  ) => {
    if (activeRole === 'Viewer') {
      setStatusBanner('صلاحية Viewer تسمح بالعرض فقط ولا تسمح بتعديل حالة البلاغ.');
      return;
    }
    const result = await updateClinicStatus(id, status, activeWorkspaceId ?? undefined);
    setClinicLogs(result.logs);
    setStatusBanner(t.common.updatedSuccess);
  };

  const handleDeleteClinic = async (id: string) => {
    if (activeRole !== 'Admin') {
      setStatusBanner('حذف بلاغات العيادة متاح لدور مدير النظام (Admin) فقط.');
      return;
    }
    const result = await deleteClinicLog(id, activeWorkspaceId ?? undefined);
    setClinicLogs(result.logs);
    setStatusBanner(t.common.deletedSuccess);
  };
'@

    $anchor = "  const handleTriggerBrowserAlerts = async () => {"
    if ($content.Contains($anchor)) {
      $content = $content.Replace($anchor, $clinicHandlersBlock + [Environment]::NewLine + $anchor)
    }
  }

  if ($content -ne $before) {
    $utf8NoBom = New-Object System.Text.UTF8Encoding $false
    [System.IO.File]::WriteAllText($pagePath, $content, $utf8NoBom)
    Write-Host "ADDED_CLINIC_HANDLERS_OK" -ForegroundColor Green
  }
  else {
    Write-Host "CLINIC_HANDLERS_ALREADY_PRESENT" -ForegroundColor Yellow
  }

  $nextDir = Join-Path $projectRoot ".next"
  if (Test-Path -LiteralPath $nextDir) {
    Remove-Item -LiteralPath $nextDir -Recurse -Force
  }

  Write-Host "RUNNING_NEXT_BUILD..." -ForegroundColor Cyan
  & npm run build
  if ($LASTEXITCODE -ne 0) {
    throw ("BUILD_FAILED_WITH_CODE_" + $LASTEXITCODE)
  }

  Write-Host "CLINIC_BUILD_PASSED_OK" -ForegroundColor Green
}
catch {
  Write-Error ("FIX_CLINIC_HANDLERS_FAILED: " + $_.Exception.Message)
  exit 1
}