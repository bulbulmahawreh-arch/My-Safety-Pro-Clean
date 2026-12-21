# =====================================================================
# سكربت فحص وإصلاح خطأ Hydration في src\app\page.tsx
# يعرض الأسطر المتعلقة بـ Account / Sign In أو currentAccount في حال اختلاف الصياغة
# ويضيف حالة isClientMounted لضمان تطابق الرسم الأولي بين السيرفر والعميل.
# =====================================================================

$ErrorActionPreference = "Stop"

try {
  $pagePath = Join-Path (Get-Location) "src\app\page.tsx"
  if (-not (Test-Path -LiteralPath $pagePath)) {
    throw "File not found: $pagePath"
  }

  $content = [System.IO.File]::ReadAllText($pagePath)
  $nl = [Environment]::NewLine

  # 1) إضافة isClientMounted و useEffect إذا لم يكونا موجودين
  if (-not $content.Contains("isClientMounted")) {
    if ($content -match "const\s+\[currentAccount,\s*setCurrentAccount\]\s*=\s*useState<[^>]+>\([^)]*\);") {
      $matchedDecl = $matches[0]
      $hookInject = $matchedDecl + $nl + "  const [isClientMounted, setIsClientMounted] = useState(false);" + $nl + "  useEffect(() => { setIsClientMounted(true); }, []);"
      $content = $content.Replace($matchedDecl, $hookInject)
      Write-Host "ADDED_MOUNTED_STATE"
    }
    else {
      Write-Host "WARNING_NO_CURRENT_ACCOUNT_STATE_FOUND"
    }
  }

  # 2) محاولة استبدال الصياغات الشائعة لزر الحساب
  $updated = $content

  # حالة 1: {currentAccount?.email || 'Account / Sign In'} أو بصياغة مشابهة
  $pattern1 = "\{\s*currentAccount\s*\?\.\s*email\s*\|\|\s*['""]Account\s*/\s*Sign\s*In['""]\s*\}"
  $replacement1 = "{isClientMounted && currentAccount?.email ? currentAccount.email : 'Account / Sign In'}"
  $updated = [System.Text.RegularExpressions.Regex]::Replace($updated, $pattern1, $replacement1)

  # حالة 2: {currentAccount ? currentAccount.email : 'Account / Sign In'}
  $pattern2 = "\{\s*currentAccount\s*\?\s*currentAccount\.email\s*:\s*['""]Account\s*/\s*Sign\s*In['""]\s*\}"
  $replacement2 = "{isClientMounted && currentAccount?.email ? currentAccount.email : 'Account / Sign In'}"
  $updated = [System.Text.RegularExpressions.Regex]::Replace($updated, $pattern2, $replacement2)

  # حالة 3: نص ثابت أو تعبير يحتوي على Account / Sign In داخل تعبير JSX
  $pattern3 = "\{\s*[^}]*Account\s*/\s*Sign\s*In[^}]*\}"
  if ($updated -eq $content) {
    $updated = [System.Text.RegularExpressions.Regex]::Replace($updated, $pattern3, $replacement1)
  }

  if ($updated -ne $content) {
    $asciiEncoding = New-Object System.Text.ASCIIEncoding
    [System.IO.File]::WriteAllText($pagePath, $updated, $asciiEncoding)
    Write-Host "HYDRATION_SMART_FIXED_OK"
  }
  else {
    Write-Host "NO_MATCH_FOR_ACCOUNT_SIGN_IN_EXPRESSION"
    $lines = $content -split "\r?\n"
    for ($i = 0; $i -lt $lines.Length; $i++) {
      if ($lines[$i] -match "Account\s*/\s*Sign\s*In" -or $lines[$i] -match "currentAccount") {
        $lineNum = $i + 1
        Write-Host ("Line " + $lineNum + ": " + $lines[$i].Trim())
      }
    }
  }
}
catch {
  Write-Error ("SMART_FIX_FAILED: " + $_.Exception.Message)
  exit 1
}