# =====================================================================
# سكربت تحديث src\components\TasksBoardModal.tsx لإضافة إرفاق
# صورة أو فيديو أو ملف مع أمر المهمة ومعاينتها داخل بطاقة المهمة
# =====================================================================

$ErrorActionPreference = "Stop"

try {
  $filePath = Join-Path (Get-Location) "src\components\TasksBoardModal.tsx"
  if (-not (Test-Path -LiteralPath $filePath)) {
    throw "File not found: $filePath"
  }

  $code = [System.IO.File]::ReadAllText($filePath)
  $nl = [Environment]::NewLine

  if ($code.Contains("TaskAttachment")) {
    Write-Host "ATTACHMENT_ALREADY_APPLIED"
    exit 0
  }

  # 1) إضافة نوع TaskAttachment قبل SafetyTask
  $safetyTaskPattern = "export\s+interface\s+SafetyTask\s*\{"
  $stMatch = [System.Text.RegularExpressions.Regex]::Match($code, $safetyTaskPattern)
  if (-not $stMatch.Success) {
    throw "Could not find SafetyTask interface"
  }

  $attachmentTypeDef = @"
export interface TaskAttachment {
  name: string;
  type: string;
  size: number;
  dataUrl: string;
}

"@
  $code = $code.Replace($stMatch.Value, $attachmentTypeDef + $stMatch.Value)

  # 2) إضافة خاصية attachment إلى SafetyTask بعد endTime أو status
  if ($code -match "endTime\?\s*:\s*string\s*;") {
    $code = [System.Text.RegularExpressions.Regex]::Replace(
      $code,
      "endTime\?\s*:\s*string\s*;",
      "endTime?: string;" + $nl + "  attachment?: TaskAttachment;"
    )
  }
  elseif ($code -match "status\s*:\s*TaskStatus\s*;") {
    $code = [System.Text.RegularExpressions.Regex]::Replace(
      $code,
      "status\s*:\s*TaskStatus\s*;",
      "status: TaskStatus;" + $nl + "  attachment?: TaskAttachment;"
    )
  }

  # 3) إضافة حالة attachment و attachmentError بعد تعريف endTime أو title
  if ($code -match "const\s+\[endTime,\s*setEndTime\]\s*=\s*useState[^;]*;") {
    $code = [System.Text.RegularExpressions.Regex]::Replace(
      $code,
      "const\s+\[endTime,\s*setEndTime\]\s*=\s*useState[^;]*;",
      "`$0" + $nl +
      "  const [attachment, setAttachment] = useState<TaskAttachment | undefined>(undefined);" + $nl +
      "  const [attachmentError, setAttachmentError] = useState<string | null>(null);"
    )
  }
  else {
    throw "Could not find endTime state declaration"
  }

  # 4) إضافة دالة handleFileChange قبل handleCreateTask
  $createFnPattern = "(const|async function)\s+handleCreateTask"
  $cfMatch = [System.Text.RegularExpressions.Regex]::Match($code, $createFnPattern)
  if (-not $cfMatch.Success) {
    throw "Could not find handleCreateTask"
  }

  $fileHandlerCode = @"
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setAttachmentError(null);
    const file = e.target.files?.[0];
    if (!file) {
      setAttachment(undefined);
      return;
    }

    const maxBytes = 15 * 1024 * 1024;
    if (file.size > maxBytes) {
      setAttachmentError('File size exceeds 15MB limit. Please choose a smaller file.');
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      try {
        if (typeof reader.result === 'string') {
          setAttachment({
            name: file.name,
            type: file.type || 'application/octet-stream',
            size: file.size,
            dataUrl: reader.result,
          });
        }
      } catch {
        setAttachmentError('Failed to read the selected file.');
      }
    };
    reader.onerror = () => {
      setAttachmentError('Error occurred while loading the file.');
    };
    reader.readAsDataURL(file);
  };

"@
  $code = $code.Replace($cfMatch.Value, $fileHandlerCode + $cfMatch.Value)

  # 5) إضافة حقل attachment داخل newTask وتصفيره بعد الإضافة
  if ($code -match "endTime\s*:\s*endTime\s*\|\|\s*undefined\s*,") {
    $code = [System.Text.RegularExpressions.Regex]::Replace(
      $code,
      "endTime\s*:\s*endTime\s*\|\|\s*undefined\s*,",
      "endTime: endTime || undefined," + $nl + "      attachment,"
    )
  }

  if ($code -match "setEndTime\s*\(\s*['""]{2}\s*\)\s*;") {
    $code = [System.Text.RegularExpressions.Regex]::Replace(
      $code,
      "setEndTime\s*\(\s*['""]{2}\s*\)\s*;",
      "setEndTime('');" + $nl + "    setAttachment(undefined);" + $nl + "    setAttachmentError(null);"
    )
  }

  # 6) إضافة زر إرفاق ملف / صورة / فيديو داخل النموذج قبل إغلاق </form>
  $attachUiBlock = @"
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <label className="cursor-pointer rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-[11px] font-medium text-sky-300 hover:bg-slate-700">
              <span>Attach Image / Video / File</span>
              <input
                type="file"
                accept="image/*,video/*,.pdf,.doc,.docx,.xls,.xlsx,.txt"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>

            {attachment && (
              <div className="flex items-center gap-2 rounded-lg border border-sky-800/60 bg-sky-950/30 px-2.5 py-1 text-[11px] text-sky-200">
                <span className="max-w-[220px] truncate">{attachment.name}</span>
                <button
                  type="button"
                  onClick={() => setAttachment(undefined)}
                  className="text-rose-300 hover:text-rose-200"
                  title="Remove attachment"
                >
                  x
                </button>
              </div>
            )}
          </div>

          {attachmentError && (
            <div className="mt-1 rounded-lg border border-rose-700/60 bg-rose-950/40 px-2.5 py-1 text-[11px] text-rose-200">
              {attachmentError}
            </div>
          )}
        </form>
"@

  if ($code.Contains("</form>")) {
    $lastFormIdx = $code.LastIndexOf("</form>")
    $code = $code.Substring(0, $lastFormIdx) + $attachUiBlock + $code.Substring($lastFormIdx + 7)
  }
  else {
    throw "Could not find closing </form> tag"
  }

  # 7) عرض المرفق داخل بطاقة المهمة بعد سطر Assignee / Start / End
  $assigneePattern = "Assignee:\s*<span[^>]*>.*?</span>[^\r\n<]*</div>"
  $cardMatch = [System.Text.RegularExpressions.Regex]::Match($code, $assigneePattern, [System.Text.RegularExpressions.RegexOptions]::Singleline)
  if ($cardMatch.Success) {
    $previewBlock = @"
$($cardMatch.Value)
                      {task.attachment && (
                        <div className="mt-2 space-y-1.5 rounded-lg border border-slate-700/80 bg-slate-900/80 p-2">
                          <div className="flex items-center justify-between gap-2 text-[11px] text-sky-300">
                            <span className="truncate font-medium">Attachment: {task.attachment.name}</span>
                            <a
                              href={task.attachment.dataUrl}
                              download={task.attachment.name}
                              className="shrink-0 rounded bg-slate-800 px-2 py-0.5 text-[10px] text-emerald-300 hover:bg-slate-700"
                            >
                              Open / Download
                            </a>
                          </div>
                          {task.attachment.type.startsWith('image/') && (
                            <img
                              src={task.attachment.dataUrl}
                              alt={task.attachment.name}
                              className="max-h-40 rounded-lg border border-slate-700 object-contain"
                            />
                          )}
                          {task.attachment.type.startsWith('video/') && (
                            <video
                              src={task.attachment.dataUrl}
                              controls
                              className="max-h-44 w-full rounded-lg border border-slate-700 bg-black"
                            />
                          )}
                        </div>
                      )}
"@
    $code = $code.Replace($cardMatch.Value, $previewBlock)
  }

  $asciiEncoding = New-Object System.Text.ASCIIEncoding
  [System.IO.File]::WriteAllText($filePath, $code, $asciiEncoding)
  Write-Host "ATTACHMENT_V2_APPLIED_OK"
}
catch {
  Write-Error ("ATTACHMENT_V2_FAILED: " + $_.Exception.Message)
  exit 1
}