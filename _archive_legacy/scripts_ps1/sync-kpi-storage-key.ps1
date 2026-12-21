# =====================================================================
# سكربت اكتشاف مفتاح تخزين المهام الفعلي في TasksBoardModal.tsx
# وتحديث دالة القراءة في KpiReportsModal.tsx لعرض المهام الحقيقية فوراً
# =====================================================================

$ErrorActionPreference = "Stop"

try {
  $tasksModalPath = Join-Path (Get-Location) "src\components\TasksBoardModal.tsx"
  $kpiModalPath = Join-Path (Get-Location) "src\components\KpiReportsModal.tsx"

  if (-not (Test-Path -LiteralPath $tasksModalPath)) {
    throw "File not found: $tasksModalPath"
  }
  if (-not (Test-Path -LiteralPath $kpiModalPath)) {
    throw "File not found: $kpiModalPath"
  }

  $tasksCode = [System.IO.File]::ReadAllText($tasksModalPath)
  $kpiCode = [System.IO.File]::ReadAllText($kpiModalPath)

  # استخراج بادئة مفتاح localStorage من TasksBoardModal.tsx
  $detectedPrefix = "mysafety_tasks_"
  $keyMatch = [System.Text.RegularExpressions.Regex]::Match($tasksCode, "['""`]([a-zA-Z0-9_-]*tasks[a-zA-Z0-9_-]*)")
  if ($keyMatch.Success) {
    $detectedPrefix = $keyMatch.Groups[1].Value
  }

  Write-Host ("DETECTED_STORAGE_PREFIX: " + $detectedPrefix)

  # تحديث دالة readAllStoredTasks لتفحص كل مفاتيح المهام المحتملة في localStorage
  $oldReaderPattern = "function readAllStoredTasks\(workspaceId\?: string \| null\): ReportSafetyTask\[\] \{[\s\S]*?return collected;\r?\n\}"
  $newReaderFn = @"
function readAllStoredTasks(workspaceId?: string | null): ReportSafetyTask[] {
  if (typeof window === 'undefined') return [];
  const collected: ReportSafetyTask[] = [];
  const seenIds = new Set<string>();

  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (!k) continue;
      const lowerK = k.toLowerCase();
      if (!lowerK.includes('task')) continue;

      if (workspaceId && workspaceId !== 'all' && workspaceId !== 'local') {
        if (!k.includes(workspaceId) && !lowerK.includes('local')) continue;
      }

      const raw = window.localStorage.getItem(k);
      if (!raw) continue;
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          for (const item of parsed) {
            if (item && typeof item === 'object' && typeof item.title === 'string') {
              const itemId = typeof item.id === 'string' ? item.id : `task-${item.title}-${collected.length}`;
              if (!seenIds.has(itemId)) {
                seenIds.add(itemId);
                collected.push({
                  id: itemId,
                  workspaceId: item.workspaceId || 'local',
                  title: item.title,
                  assigneeEmail: item.assigneeEmail,
                  priority: item.priority || 'Medium',
                  status: item.status || 'Pending',
                  startTime: item.startTime,
                  endTime: item.endTime,
                  attachment: item.attachment,
                  proofNote: item.proofNote,
                  createdAt: item.createdAt,
                });
              }
            }
          }
        }
      } catch {}
    }
  } catch {}

  return collected;
}
"@

  if (-not [System.Text.RegularExpressions.Regex]::IsMatch($kpiCode, $oldReaderPattern)) {
    throw "Could not match readAllStoredTasks in KpiReportsModal.tsx"
  }

  $updatedKpi = [System.Text.RegularExpressions.Regex]::Replace($kpiCode, $oldReaderPattern, $newReaderFn, 1)

  $asciiEncoding = New-Object System.Text.ASCIIEncoding
  [System.IO.File]::WriteAllText($kpiModalPath, $updatedKpi, $asciiEncoding)
  Write-Host "KPI_STORAGE_SYNCED_OK"
}
catch {
  Write-Error ("SYNC_KPI_STORAGE_FAILED: " + $_.Exception.Message)
  exit 1
}