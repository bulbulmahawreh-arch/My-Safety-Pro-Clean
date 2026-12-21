$ErrorActionPreference = "Stop"

try {
  $filePath = Join-Path (Get-Location) "src\components\KpiReportsModal.tsx"
  if (-not (Test-Path -LiteralPath $filePath)) {
    throw "File not found: $filePath"
  }

  $code = [System.IO.File]::ReadAllText($filePath)
  $nl = [Environment]::NewLine

  # 1) إضافة حالات الشعار والتوقيع الإلكتروني إذا لم تكن موجودة
  if (-not $code.Contains("companyLogoUrl")) {
    $stateAnchor = "const \[exportMessage, setExportMessage\] = useState<string \| null>\(null\);"
    if ([System.Text.RegularExpressions.Regex]::IsMatch($code, $stateAnchor)) {
      $statesBlock = @"
const [exportMessage, setExportMessage] = useState<string | null>(null);
  const [companyLogoUrl, setCompanyLogoUrl] = useState<string>('');
  const [signatureName, setSignatureName] = useState<string>('');
  const [includeSignatureInPdf, setIncludeSignatureInPdf] = useState<boolean>(true);
"@
      $code = [System.Text.RegularExpressions.Regex]::Replace($code, $stateAnchor, $statesBlock, 1)
    }
  }

  # 2) تحميل الشعار والتوقيع المحفوظين عند فتح النافذة
  if (-not $code.Contains("mysafety_pdf_company_logo_v1")) {
    $effectAnchor = "setExportMessage\(null\);"
    $effectBlock = @"
setExportMessage(null);
    try {
      const savedLogo = window.localStorage.getItem('mysafety_pdf_company_logo_v1');
      if (savedLogo) setCompanyLogoUrl(savedLogo);
      const savedSig = window.localStorage.getItem('mysafety_pdf_signature_name_v1');
      if (savedSig) setSignatureName(savedSig);
      else if (currentUserEmail) setSignatureName(currentUserEmail);
    } catch {}
"@
    $code = [System.Text.RegularExpressions.Regex]::Replace($code, $effectAnchor, $effectBlock, 1)
  }

  # 3) إضافة دوال رفع الشعار وحفظ اسم التوقيع
  if (-not $code.Contains("handleCompanyLogoUpload")) {
    $handlersBlock = @"
  const handleCompanyLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      setExportMessage('Logo image size should be 3MB or less.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCompanyLogoUrl(reader.result);
        try {
          window.localStorage.setItem('mysafety_pdf_company_logo_v1', reader.result);
        } catch {}
        setExportMessage('Company logo saved for PDF reports.');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSignatureNameChange = (val: string) => {
    setSignatureName(val);
    try {
      window.localStorage.setItem('mysafety_pdf_signature_name_v1', val);
    } catch {}
  };

"@
    $code = [System.Text.RegularExpressions.Regex]::Replace(
      $code,
      "const handleExportPdfReport\s*=\s*\(\)\s*=>\s*\{",
      $handlersBlock + "  const handleExportPdfReport = () => {",
      1
    )
  }

  # 4) تضمين الشعار في رأس التقرير المطبوع
  if (-not $code.Contains("alt=""Company Logo""")) {
    $headerOld = '<div class="brand">My Safety Pro</div>'
    $headerNew = '<div style="display:flex;align-items:center;gap:10px;">' +
      '${companyLogoUrl ? `<img src="`${companyLogoUrl}`" alt="Company Logo" style="max-height:48px;max-width:110px;object-fit:contain;border:1px solid #cbd5e1;border-radius:6px;padding:2px;background:#fff;" />` : ``}' +
      '<div class="brand">My Safety Pro</div></div>'
    if ($code.Contains($headerOld)) {
      $code = $code.Replace($headerOld, $headerNew)
    }
  }

  # 5) تضمين التوقيع الإلكتروني في ذيل التقرير المطبوع
  if (-not $code.Contains("Prepared &amp; Signed By:")) {
    $footerOld = '<div class="footer">' + $nl +
      '    <div>Safety Officer Signature: ________________________</div>' + $nl +
      '    <div>Site Manager Approval: ________________________</div>' + $nl +
      '  </div>'
    $footerNew = '<div class="footer">' + $nl +
      '    <div><div><strong>Prepared &amp; Signed By:</strong> `${escapeHtml(signatureName || authorLabel)}`</div>' +
      '`${includeSignatureInPdf && (signatureName || authorLabel) ? `<div style="margin-top:6px;font-family:\'Brush Script MT\',cursive,serif;font-size:20px;color:#065f46;border-bottom:1px dashed #94a3b8;display:inline-block;padding:0 12px 2px 4px;">`${escapeHtml(signatureName || authorLabel)}`</div>` : `<div style="margin-top:8px;">Signature: ________________________</div>`}`</div>' + $nl +
      '    <div><div><strong>Site Manager Approval:</strong></div><div style="margin-top:8px;">Approval Signature: ________________________</div></div>' + $nl +
      '  </div>'
    if ($code.Contains($footerOld)) {
      $code = $code.Replace($footerOld, $footerNew)
    }
  }

  # 6) إضافة أزرار رفع الشعار وإدخال التوقيع داخل نافذة Reports
  if (-not $code.Contains("Upload Company Logo")) {
    $btnAnchor = @"
          <button
            type="button"
            onClick={handleExportPdfReport}
"@
    $controlsBlock = @"
          <div className="flex flex-wrap items-center gap-2">
            <label className="cursor-pointer rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-[11px] font-medium text-sky-300 hover:bg-slate-700">
              <span>{companyLogoUrl ? 'Change Company Logo' : 'Upload Company Logo'}</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleCompanyLogoUpload}
                className="hidden"
              />
            </label>
            {companyLogoUrl && (
              <button
                type="button"
                onClick={() => {
                  setCompanyLogoUrl('');
                  try { window.localStorage.removeItem('mysafety_pdf_company_logo_v1'); } catch {}
                }}
                className="rounded-lg border border-rose-800/60 bg-rose-950/30 px-2 py-1 text-[11px] text-rose-300 hover:bg-rose-900/40"
              >
                Remove Logo
              </button>
            )}
            <input
              type="text"
              value={signatureName}
              onChange={(e) => handleSignatureNameChange(e.target.value)}
              placeholder="E-Signature name / title..."
              className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none sm:w-48"
            />
          </div>

          <button
            type="button"
            onClick={handleExportPdfReport}
"@
    if ($code.Contains($btnAnchor)) {
      $code = $code.Replace($btnAnchor, $controlsBlock)
    }
  }

  $ascii = New-Object System.Text.ASCIIEncoding
  [System.IO.File]::WriteAllText($filePath, $code, $ascii)
  Write-Host "LOGO_AND_SIGNATURE_PDF_OK"
}
catch {
  Write-Error ("ADD_LOGO_SIGNATURE_FAILED: " + $_.Exception.Message)
  exit 1
}