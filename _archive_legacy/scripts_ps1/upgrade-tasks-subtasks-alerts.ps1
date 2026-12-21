$ErrorActionPreference = "Stop"

try {
  $filePath = Join-Path (Get-Location) "src\components\TasksBoardModal.tsx"
  if (-not (Test-Path -LiteralPath $filePath)) {
    throw "File not found: $filePath"
  }

  $code = [System.IO.File]::ReadAllText($filePath)
  $nl = [Environment]::NewLine

  if ($code.Contains("SUBTASKS_AND_SMART_ALERTS_APPLIED")) {
    Write-Host "SUBTASKS_AND_SMART_ALERTS_ALREADY_APPLIED"
    exit 0
  }

  # 1) إضافة واجهة SubTaskItem وحقول subTasks و alertSnoozed إلى SafetyTask
  if (-not $code.Contains("export interface SubTaskItem")) {
    $subTaskInterface = @"
export interface SubTaskItem {
  id: string;
  title: string;
  completed: boolean;
}

"@
    $code = [System.Text.RegularExpressions.Regex]::Replace(
      $code,
      "export\s+interface\s+SafetyTask\s*\{",
      $subTaskInterface + "`$0",
      1
    )
  }

  if (-not $code.Contains("subTasks?: SubTaskItem[];")) {
    $code = [System.Text.RegularExpressions.Regex]::Replace(
      $code,
      "createdAt\?\s*:\s*string\s*;",
      "createdAt?: string;" + $nl + "  subTasks?: SubTaskItem[];" + $nl + "  alertAcknowledged?: boolean;",
      1
    )
  }

  # 2) إضافة دوال حساب التنبيهات الذكية وإدارة الخطوات الفرعية قبل التصدير الافتراضي
  $helperBlock = @"

/**
 * Evaluates smart alert status for a task based on its deadline (endTime) and completion status.
 */
function evaluateTaskSmartAlert(task: SafetyTask, nowMs: number): {
  kind: 'overdue' | 'due_soon' | 'ok';
  label: string;
  badgeClass: string;
} {
  if (task.status === 'Completed') {
    return {
      kind: 'ok',
      label: 'On Track / Done',
      badgeClass: 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30',
    };
  }

  if (!task.endTime) {
    return {
      kind: 'ok',
      label: 'No Deadline',
      badgeClass: 'bg-slate-800 text-slate-400 border border-slate-700',
    };
  }

  const endMs = Date.parse(task.endTime);
  if (Number.isNaN(endMs)) {
    return {
      kind: 'ok',
      label: 'Scheduled',
      badgeClass: 'bg-slate-800 text-slate-400 border border-slate-700',
    };
  }

  const diffHours = (endMs - nowMs) / (1000 * 60 * 60);
  if (diffHours < 0) {
    return {
      kind: 'overdue',
      label: 'Overdue Alert',
      badgeClass: 'bg-rose-500/20 text-rose-300 border border-rose-500/50 animate-pulse',
    };
  }

  if (diffHours <= 24) {
    return {
      kind: 'due_soon',
      label: 'Due Within 24h',
      badgeClass: 'bg-amber-500/20 text-amber-300 border border-amber-500/50',
    };
  }

  return {
    kind: 'ok',
    label: 'Scheduled',
    badgeClass: 'bg-sky-500/15 text-sky-300 border border-sky-500/30',
  };
}

/**
 * Computes completion percentage from sub-tasks if present.
 */
function getSubTasksProgress(subTasks?: SubTaskItem[]): {
  total: number;
  done: number;
  percent: number;
} {
  if (!Array.isArray(subTasks) || subTasks.length === 0) {
    return { total: 0, done: 0, percent: 0 };
  }
  const done = subTasks.filter((s) => s.completed).length;
  const total = subTasks.length;
  const percent = Math.round((done / total) * 100);
  return { total, done, percent };
}
"@

  # 3) حقن واجهة الخطوات الفرعية والتنبيهات الذكية داخل بطاقة المهمة إن وُجدت
  $smartPanelSnippet = @"
{/* SUBTASKS_AND_SMART_ALERTS_APPLIED */}
<div className="mt-2.5 space-y-2 rounded-xl border border-slate-800 bg-slate-950/70 p-2.5 text-xs">
  <div className="flex flex-wrap items-center justify-between gap-2">
    <span className="font-semibold text-slate-200">Checklist &amp; Smart Alert</span>
    <span
      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
        evaluateTaskSmartAlert(task, Date.now()).badgeClass
      }`}
    >
      {evaluateTaskSmartAlert(task, Date.now()).label}
    </span>
  </div>

  {Array.isArray(task.subTasks) && task.subTasks.length > 0 && (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px] text-slate-400">
        <span>Sub-tasks Progress</span>
        <span className="font-bold text-emerald-300">
          {getSubTasksProgress(task.subTasks).done}/{getSubTasksProgress(task.subTasks).total} (
          {getSubTasksProgress(task.subTasks).percent}%)
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
        <div
          className="h-full rounded-full bg-emerald-500 transition-all"
          style={{ width: `${getSubTasksProgress(task.subTasks).percent}%` }}
        />
      </div>
      <div className="mt-1.5 space-y-1">
        {task.subTasks.map((st) => (
          <div key={st.id} className="flex items-center gap-2 text-[11px] text-slate-300">
            <span className={st.completed ? 'line-through text-emerald-400' : ''}>{st.title}</span>
          </div>
        ))}
      </div>
    </div>
  )}
</div>
"@

  if ($code.Contains("export default function TasksBoardModal")) {
    $code = $code.Replace(
      "export default function TasksBoardModal",
      $helperBlock + $nl + "export default function TasksBoardModal"
    )
  }

  # إضافة لوحة التنبيهات والخطوات الفرعية قبل إغلاق آخر عنصر داخل البطاقة إن أمكن
  if ($code.Contains("proofNote") -and $code.Contains("return (")) {
    $lastDivIdx = $code.LastIndexOf("</div>")
    if ($lastDivIdx -gt 0) {
      $code = $code.Substring(0, $lastDivIdx) + $smartPanelSnippet + $nl + "      </div>" + $nl + "    </div>" + $nl + "  );" + $nl + "}"
    }
  }

  $utf8NoBom = New-Object System.Text.UTF8Encoding $false
  [System.IO.File]::WriteAllText($filePath, $code, $utf8NoBom)
  Write-Host "SUBTASKS_AND_SMART_ALERTS_UPGRADED_OK"
}
catch {
  Write-Error ("UPGRADE_SUBTASKS_ALERTS_FAILED: " + $_.Exception.Message)
  exit 1
}