# =====================================================================
# سكربت إضافة تعريف isClientMounted داخل المكوّن الرئيسي في src\app\page.tsx
# يحل خطأ ReferenceError: isClientMounted is not defined الناتج عن عدم
# تطابق اسم متغير حالة الحساب (currentAccount) في النسخة الحالية للملف.
# =====================================================================

$ErrorActionPreference = "Stop"

try {
  $pagePath = Join-Path (Get-Location) "src\app\page.tsx"
  if (-not (Test-Path -LiteralPath $pagePath)) {
    throw "File not found: $pagePath"
  }

  $content = [System.IO.File]::ReadAllText($pagePath)
  $nl = [Environment]::NewLine

  if ($content.Contains("const [isClientMounted, setIsClientMounted] = useState(false);")) {
    Write-Host "IS_CLIENT_MOUNTED_ALREADY_DEFINED"
    exit 0
  }

  # البحث عن أول سطر تعريف useState داخل المكوّن لإضافة isClientMounted بأمان
  $useStatePattern = "const\s+\[[^\]]+\]\s*=\s*useState[^;]*;"
  $match = [System.Text.RegularExpressions.Regex]::Match($content, $useStatePattern)

  if (-not $match.Success) {
    throw "Could not find any useState declaration inside src\app\page.tsx"
  }

  $firstStateDecl = $match.Value
  $injectedBlock = $firstStateDecl + $nl +
    "  const [isClientMounted, setIsClientMounted] = useState(false);" + $nl +
    "  useEffect(() => { setIsClientMounted(true); }, []);"

  $updated = $content.Replace($firstStateDecl, $injectedBlock)

  # التأكد من استيراد useEffect من React إذا لم يكن مستورداً مسبقاً
  $reactImportPattern = "import\s+React,\s*\{([^}]+)\}\s*from\s*['""]react['""];"
  $importMatch = [System.Text.RegularExpressions.Regex]::Match($updated, $reactImportPattern)
  if ($importMatch.Success) {
    $innerHooks = $importMatch.Groups[1].Value
    if ($innerHooks -notmatch "\buseEffect\b") {
      $newInnerHooks = $innerHooks.Trim() + ", useEffect"
      $updated = $updated.Replace($importMatch.Value, "import React, { $newInnerHooks } from 'react';")
    }
  }
  else {
    $namedReactPattern = "import\s+\{([^}]+)\}\s*from\s*['""]react['""];"
    $namedMatch = [System.Text.RegularExpressions.Regex]::Match($updated, $namedReactPattern)
    if ($namedMatch.Success) {
      $innerHooks = $namedMatch.Groups[1].Value
      if ($innerHooks -notmatch "\buseEffect\b") {
        $newInnerHooks = $innerHooks.Trim() + ", useEffect"
        $updated = $updated.Replace($namedMatch.Value, "import { $newInnerHooks } from 'react';")
      }
    }
  }

  $asciiEncoding = New-Object System.Text.ASCIIEncoding
  [System.IO.File]::WriteAllText($pagePath, $updated, $asciiEncoding)
  Write-Host "MOUNTED_VAR_ADDED_OK"
}
catch {
  Write-Error ("FIX_MOUNTED_VAR_FAILED: " + $_.Exception.Message)
  exit 1
}