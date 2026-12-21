$ErrorActionPreference = "Stop"
$svcPath = Join-Path (Get-Location) "src\services\safetyStorageService.ts"
$content = [System.IO.File]::ReadAllText($svcPath)

if ($content.Contains("msp_local_workspaces_v1")) {
  Write-Host "ALREADY_MERGED_IN_SERVICE"
  exit 0
}

$fnStart = $content.IndexOf("export async function loadUserWorkspaces")
$nextFn  = $content.IndexOf("export async function createWorkspace", $fnStart + 10)
if ($fnStart -lt 0 -or $nextFn -lt 0) { throw "تعذر تحديد حدود الدالة loadUserWorkspaces" }

$fnBlock = $content.Substring($fnStart, $nextFn - $fnStart)
$returnIdx = $fnBlock.IndexOf("return data")
$filterIdx = $fnBlock.IndexOf(".filter(", $returnIdx)
$stmtEndIdx = $fnBlock.IndexOf(";", $filterIdx)
if ($returnIdx -lt 0 -or $filterIdx -lt 0 -or $stmtEndIdx -lt 0) { throw "تعذر تحديد جملة الإرجاع" }

$originalReturnStmt = $fnBlock.Substring($returnIdx, ($stmtEndIdx - $returnIdx) + 1)
$mappedAssignment = "const mapped = " + $originalReturnStmt.Substring("return ".Length)

$mergeLocalBlock = @"
$mappedAssignment

  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const rawLocal = window.localStorage.getItem('msp_local_workspaces_v1');
      if (rawLocal) {
        const parsedLocal = JSON.parse(rawLocal);
        if (Array.isArray(parsedLocal) && parsedLocal.length > 0) {
          const existingIds = new Set(mapped.map((w) => w.id));
          for (const lw of parsedLocal) {
            if (lw && lw.id && !existingIds.has(lw.id)) {
              mapped.push(lw);
              existingIds.add(lw.id);
            }
          }
        }
      }
    }
  } catch {}

  return mapped;
"@

$updatedFnBlock = $fnBlock.Replace($originalReturnStmt, $mergeLocalBlock)
$newContent = $content.Substring(0, $fnStart) + $updatedFnBlock + $content.Substring($nextFn)
$utf8Bom = New-Object System.Text.UTF8Encoding $true
[System.IO.File]::WriteAllText($svcPath, $newContent, $utf8Bom)
Write-Host "MERGED_LOCAL_WORKSPACES_OK"
