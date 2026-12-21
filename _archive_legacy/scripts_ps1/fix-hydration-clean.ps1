$ErrorActionPreference = "Stop"

$pagePath = Join-Path (Get-Location) "src\app\page.tsx"
if (-not (Test-Path -LiteralPath $pagePath)) {
  throw "File not found: $pagePath"
}

$content = [System.IO.File]::ReadAllText($pagePath)

if (-not $content.Contains("isClientMounted")) {
  $anchor = "const [currentAccount, setCurrentAccount] = useState<ActiveAccountUser | null>(null);"
  if ($content.Contains($anchor)) {
    $nl = [Environment]::NewLine
    $hookBlock = $anchor + $nl + "  const [isClientMounted, setIsClientMounted] = useState(false);" + $nl + "  useEffect(() => { setIsClientMounted(true); }, []);"
    $content = $content.Replace($anchor, $hookBlock)
  }

  $pattern = "\{\s*currentAccount\s*\?\.\s*email\s*\|\|\s*['""]Account\s*/\s*Sign\s*In['""]\s*\}"
  $replacement = "{isClientMounted && currentAccount?.email ? currentAccount.email : 'Account / Sign In'}"
  $content = [System.Text.RegularExpressions.Regex]::Replace($content, $pattern, $replacement)

  $asciiEncoding = New-Object System.Text.ASCIIEncoding
  [System.IO.File]::WriteAllText($pagePath, $content, $asciiEncoding)
}

Write-Host "HYDRATION_FIXED_OK"