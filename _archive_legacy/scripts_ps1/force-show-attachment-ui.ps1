$ErrorActionPreference = "Stop"

try {
  $filePath = Join-Path (Get-Location) "src\components\TasksBoardModal.tsx"
  if (-not (Test-Path -LiteralPath $filePath)) {
    throw "File not found: $filePath"
  }

  $code = [System.IO.File]::ReadAllText($filePath)
  $nl = [Environment]::NewLine

  # التأكد من وجود نوع TaskAttachment وحالة attachment
  if (-not $code.Contains("interface TaskAttachment")) {
    $typeDef = "export interface TaskAttachment { name: string; type: string; size: number; dataUrl: string; }" + $nl
    $code = $code.Replace("export interface SafetyTask", $typeDef + "export interface SafetyTask")
  }

  if (-not $code.Contains("const [taskAttachment, setTaskAttachment]")) {
    if ($code -match "const\s+\[title,\s*setTitle\]\s*=\s*useState[^;]*;") {
      $code = [System.Text.RegularExpressions.Regex]::Replace(
        $code,
        "const\s+\[title,\s*setTitle\]\s*=\s*useState[^;]*;",
        "`$0" + $nl + "  const [taskAttachment, setTaskAttachment] = useState<TaskAttachment | undefined>(undefined);"
      )
    }
  }

  if (-not $code.Contains("const handleTaskAttachmentChange")) {
    $handlerFn = @"
  const handleTaskAttachmentChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) { setTaskAttachment(undefined); return; }
    if (f.size > 15 * 1024 * 1024) { return; }
    const r = new FileReader();
    r.onload = () => {
      if (typeof r.result === 'string') {
        setTaskAttachment({ name: f.name, type: f.type || 'application/octet-stream', size: f.size, dataUrl: r.result });
      }
    };
    r.readAsDataURL(f);
  };
"@
    if ($code.Contains("handleCreateTask")) {
      $code = [System.Text.RegularExpressions.Regex]::Replace(
        $code,
        "(const|async function)\s+handleCreateTask",
        $handlerFn + $nl + "`$0",
        1
      )
    }
  }

  # ربط المرفق بكائن المهمة الجديدة عند الإضافة
  if (-not $code.Contains("attachment: taskAttachment")) {
    if ($code -match "status\s*:\s*['""]Pending['""]\s*,") {
      $code = [System.Text.RegularExpressions.Regex]::Replace(
        $code,
        "status\s*:\s*['""]Pending['""]\s*,",
        "`$0" + $nl + "      attachment: taskAttachment,",
        1
      )
    }
  }

  # إضافة زر إرفاق ظاهر وصريح داخل النموذج
  if (-not $code.Contains("Attach Image / Video / File")) {
    $uiSnippet = @"
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-700/60 bg-slate-800/90 px-3 py-2">
          <label className="cursor-pointer rounded-lg bg-sky-600 px-3 py-1 text-xs font-semibold text-white hover:bg-sky-500">
            <span>Attach Image / Video / File</span>
            <input
              type="file"
              accept="image/*,video/*,.pdf,.doc,.docx,.xls,.xlsx,.txt"
              onChange={handleTaskAttachmentChange}
              className="hidden"
            />
          </label>
          {taskAttachment && (
            <div className="flex items-center gap-2 text-xs text-sky-200">
              <span className="max-w-[200px] truncate">{taskAttachment.name}</span>
              <button
                type="button"
                onClick={() => setTaskAttachment(undefined)}
                className="rounded bg-rose-900/70 px-1.5 py-0.5 text-rose-200"
              >
                x
              </button>
            </div>
          )}
        </div>
"@
    if ($code.Contains("</form>")) {
      $idx = $code.LastIndexOf("</form>")
      $code = $code.Substring(0, $idx) + $uiSnippet + $nl + $code.Substring($idx)
    }
  }

  $asciiEncoding = New-Object System.Text.ASCIIEncoding
  [System.IO.File]::WriteAllText($filePath, $code, $asciiEncoding)
  Write-Host "FORCE_SHOW_ATTACHMENT_OK"
}
catch {
  Write-Error ("FORCE_SHOW_ATTACHMENT_FAILED: " + $_.Exception.Message)
  exit 1
}