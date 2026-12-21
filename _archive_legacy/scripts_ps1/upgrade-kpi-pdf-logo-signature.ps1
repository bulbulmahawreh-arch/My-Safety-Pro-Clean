$ErrorActionPreference = "Stop"

try {
  $filePath = Join-Path (Get-Location) "src\components\KpiReportsModal.tsx"
  if (-not (Test-Path -LiteralPath $filePath)) {
    throw "File not found: $filePath"
  }

  $code = [System.IO.File]::ReadAllText($filePath)
  $nl = [Environment]::NewLine

  if ($code.Contains("COMPANY_LOGO_AND_SIGNATURE_ADDED")) {
    Write-Host "LOGO_AND_SIGNATURE_ALREADY_APPLIED"
    exit 0
  }

  # 1) إضافة حالات شعار الشركة والتوقيع الإلكتروني
  $stateAnchor = "const \[exportMessage, setExportMessage\] = useState<string \| null>\(null\);"
  if (-not [System.Text.RegularExpressions.Regex]::IsMatch($code, $stateAnchor)) {
    throw "Could not find exportMessage state in KpiReportsModal.tsx"
  }

  $newStates = @"
const [exportMessage, setExportMessage] = useState<string | null>(null);
  const [companyLogoUrl, setCompanyLogoUrl] = useState<string>('');
  const [signatureName, setSignatureName] = useState<string>('');
  const [includeSignatureInPdf, setIncludeSignatureInPdf] = useState<boolean>(true);
"@

  $code = [System.Text.RegularExpressions.Regex]::Replace($code, $stateAnchor, $newStates, 1)

  # تحميل الشعار والتوقيع المحفوظين عند فتح المودال
  $effectAnchor = "setExportMessage\(null\);"
  $effectReplace = @"
setExportMessage(null);
    try {
      const savedLogo = window.localStorage.getItem('mysafety_pdf_company_logo_v1');
      if (savedLogo) setCompanyLogoUrl(savedLogo);
      const savedSig = window.localStorage.getItem('mysafety_pdf_signature_name_v1');
      if (savedSig) setSignatureName(savedSig);
      else if (currentUserEmail) setSignatureName(currentUserEmail);
    } catch {}
"@
  $code = [System.Text.RegularExpressions.Regex]::Replace($code, $effectAnchor, $effectReplace, 1)

  # 2) دالة رفع شعار الشركة وحفظه محلياً
  $logoHandlerFn = @"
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
    $logoHandlerFn + "  const handleExportPdfReport = () => {",
    1
  )

  # 3) تضمين الشعار والتوقيع الإلكتروني في مستند الطباعة / PDF
  $brandDivTarget = @"
    <div>
      <div className="brand">My Safety Pro</div>
      <div style="font-size:15px;font-weight:bold;margin-top:4px;">\$\{escapeHtml\(reportTitle\)\}</div>
    </div>
"@

  $logoImgSnippet = @"
    <div style="display:flex;align-items:center;gap:12px;">
      `${companyLogoUrl ? `<img src="`${companyLogoUrl}`" alt="Company Logo" style="max-height:52px;max-width:120px;object-fit:contain;border:1px solid #e2e8f0;border-radius:6px;padding:3px;background:#fff;" />` : ''}`
      <div>
        <div className="brand">My Safety Pro</div>
        <div style="font-size:15px;font-weight:bold;margin-top:4px;">`${escapeHtml(reportTitle)}`</div>
      </div>
    </div>
"@

  $code = $code.Replace(
    "<div>" + $nl + "      <div className=""brand"">My Safety Pro</div>" + $nl + "      <div style=""font-size:15px;font-weight:bold;margin-top:4px;"">${escapeHtml(reportTitle)}</div>" + $nl + "    </div>",
    $logoImgSnippet
  )

  $footerTarget = @"
  <div className="footer">
    <div>Safety Officer Signature: ________________________</div>
    <div>Site Manager Approval: ________________________</div>
  </div>
"@

  $footerReplacement = @"
  <div className="footer">
    <div>
      <div><strong>Prepared &amp; Signed By:</strong> `${escapeHtml(signatureName || authorLabel)}`</div>
      `${includeSignatureInPdf && (signatureName || authorLabel) ? `<div style="margin-top:6px;font-family:'Brush Script MT',cursive,serif;font-size:20px;color:#065f46;border-bottom:1px dashed #94a3b8;display:inline-block;padding:0 12px 2px 4px;">`${escapeHtml(signatureName || authorLabel)}`</div>` : '<div style="margin-top:8px;">Signature: ________________________</div>'}`
    </div>
    <div>
      <div><strong>Site Manager Approval:</strong></div>
      <div style="margin-top:8px;">Approval Signature: ________________________</div>
    </div>
  </div>
"@

  $code = $code.Replace($footerTarget, $footerReplacement)

  # 4) إضافة عناصر تحكم الشعار والتوقيع داخل شريط إعدادات التقرير في المودال
  $checkboxBlockAnchor = @"
            <label className="flex cursor-pointer items-center gap-1.5 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={includeAttachmentsInPdf}
                onChange={(e) => setIncludeAttachmentsInPdf(e.target.checked)}
                className="rounded border-slate-600 bg-slate-800 text-emerald-500"
              />
              <span>Include Evidence Photos</span>
            </label>
"@

  $checkboxBlockExtended = @"
$checkboxBlockAnchor
            <label className="flex cursor-pointer items-center gap-1.5 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={includeSignatureInPdf}
                onChange={(e) => setIncludeSignatureInPdf(e.target.checked)}
                className="rounded border-slate-600 bg-slate-800 text-emerald-500"
              />
              <span>Include E-Signature</span>
            </label>
"@

  $code = $code.Replace($checkboxBlockAnchor, $checkboxBlockExtended)

  $configBarEndAnchor = @"
          <button
            type="button"
            onClick={handleExportPdfReport}
"@

  $logoSigControls = @"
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

  $code = $code.Replace($configBarEndAnchor, $logoSigControls)

  $marker = $nl + "{/* COMPANY_LOGO_AND_SIGNATURE_ADDED */}"
  if (-not $code.Contains("COMPANY_LOGO_AND_SIGNATURE_ADDED")) {
    $code = $code + $marker
  }

  $ascii = New-Object System.Text.ASCIIEncoding
  [System.IO.File]::WriteAllText($filePath, $code, $ascii)
  Write-Host "PDF_LOGO_AND_SIGNATURE_UPGRADED_OK"
}
catch {
  Write-Error ("UPGRADE_PDF_FAILED: " + $_.Exception.Message)
  exit 1
}