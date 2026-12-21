# =====================================================================
# سكربت إصلاح خطأ Hydration لجميع مواضع عرض البريد الإلكتروني في page.tsx
# يمنع عرض البريد الإلكتروني قبل اكتمال التحميل على العميل (isClientMounted)
# =====================================================================

$ErrorActionPreference = "Stop"

try {
  $pagePath = Join-Path (Get-Location) "src\app\page.tsx"
  if (-not (Test-Path -LiteralPath $pagePath)) {
    throw "File not found: $pagePath"
  }

  $content = [System.IO.File]::ReadAllText($pagePath)
  $nl = [Environment]::NewLine

  # 1) التأكد من وجود isClientMounted و useEffect
  if (-not $content.Contains("isClientMounted")) {
    $useStateMatch = [System.Text.RegularExpressions.Regex]::Match($content, "const\s+\[[^\]]+\]\s*=\s*useState[^;]*;")
    if (-not $useStateMatch.Success) {
      throw "Could not find useState in src\app\page.tsx"
    }
    $inject = $useStateMatch.Value + $nl +
      "  const [isClientMounted, setIsClientMounted] = useState(false);" + $nl +
      "  useEffect(() => { setIsClientMounted(true); }, []);"
    $content = $content.Replace($useStateMatch.Value, $inject)
  }

  # 2) تغليف أي تعبير يطبع .email داخل JSX بشرط isClientMounted
  # مثل {user?.email} أو {account.email} أو {currentUser?.email}
  $emailExprPattern = "\{\s*([a-zA-Z0-9_?.]+?\.email)\s*\}"
  $updated = [System.Text.RegularExpressions.Regex]::Replace(
    $content,
    $emailExprPattern,
    "{isClientMounted ? `$1 : ''}"
  )

  # 3) معالجة التعبيرات المركبة مثل {user?.email || '...'}
  $emailFallbackPattern = "\{\s*([a-zA-Z0-9_?.]+?\.email)\s*\|\|\s*([^}]+)\}"
  $updated = [System.Text.RegularExpressions.Regex]::Replace(
    $updated,
    $emailFallbackPattern,
    "{isClientMounted && `$1 ? `$1 : `$2}"
  )

  # 4) إضافة suppressHydrationWarning للعناصر الحاضنة إن لزم الأمر
  if ($updated -eq $content) {
    Write-Host "NO_NEW_EMAIL_EXPRESSIONS_REPLACED"
    $lines = $content -split "\r?\n"
    for ($i = 0; $i -lt $lines.Length; $i++) {
      if ($lines[$i] -match "\.email") {
        Write-Host ("Line " + ($i + 1) + ": " + $lines[$i].Trim())
      }
    }
  }
  else {
    $asciiEncoding = New-Object System.Text.ASCIIEncoding
    [System.IO.File]::WriteAllText($pagePath, $updated, $asciiEncoding)
    Write-Host "ALL_EMAIL_HYDRATION_FIXED_OK"
  }
}
catch {
  Write-Error ("FIX_EMAIL_HYDRATION_FAILED: " + $_.Exception.Message)
  exit 1
}