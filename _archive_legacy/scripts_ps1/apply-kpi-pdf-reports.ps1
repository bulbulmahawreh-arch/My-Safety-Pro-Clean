# =====================================================================
# سكربت المرحلة الرابعة: لوحة مؤشرات الأداء وتصدير تقارير PDF الاحترافية
# ينشئ/يحدّث src\components\KpiReportsModal.tsx ويعمل بترميز ASCII آمن تماماً
# =====================================================================

$ErrorActionPreference = "Stop"

try {
  $componentsDir = Join-Path (Get-Location) "src\components"
  if (-not (Test-Path -LiteralPath $componentsDir)) {
    New-Item -ItemType Directory -Path $componentsDir -Force | Out-Null
  }

  $targetPath = Join-Path $componentsDir "KpiReportsModal.tsx"

  $tsxContent = @'
'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { X, Printer, BarChart3, CheckCircle2, Clock, AlertTriangle, FileText, ShieldCheck } from 'lucide-react';

export interface ReportTaskAttachment {
  name: string;
  type: string;
  size: number;
  dataUrl: string;
}

export interface ReportSafetyTask {
  id: string;
  workspaceId: string;
  title: string;
  assigneeEmail?: string;
  priority: 'Low' | 'Medium' | 'High' | 'Critical';
  status: 'Pending' | 'In Progress' | 'Completed';
  startTime?: string;
  endTime?: string;
  attachment?: ReportTaskAttachment;
  proofNote?: string;
  createdAt?: string;
}

interface KpiReportsModalProps {
  isOpen: boolean;
  onClose: () => void;
  workspaceId?: string | null;
  workspaceName?: string;
  currentUserEmail?: string;
}

function readAllStoredTasks(workspaceId?: string | null): ReportSafetyTask[] {
  if (typeof window === 'undefined') return [];
  const collected: ReportSafetyTask[] = [];
  const seenIds = new Set<string>();

  try {
    const keysToCheck: string[] = [];
    if (workspaceId) {
      keysToCheck.push(`mysafety_tasks_${workspaceId}`);
    }
    keysToCheck.push('mysafety_tasks_local');

    // جمع أي مفاتيح مهام إضافية في التخزين المحلي عند عرض الكل
    if (!workspaceId) {
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i);
        if (k && k.startsWith('mysafety_tasks_') && !keysToCheck.includes(k)) {
          keysToCheck.push(k);
        }
      }
    }

    for (const key of keysToCheck) {
      const raw = window.localStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (item && typeof item.id === 'string' && !seenIds.has(item.id)) {
            seenIds.add(item.id);
            collected.push(item as ReportSafetyTask);
          }
        }
      }
    }
  } catch {
    // تجاهل أخطاء القراءة غير المتوقعة
  }

  return collected;
}

export default function KpiReportsModal({
  isOpen,
  onClose,
  workspaceId,
  workspaceName,
  currentUserEmail,
}: KpiReportsModalProps) {
  const [tasks, setTasks] = useState<ReportSafetyTask[]>([]);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'Pending' | 'In Progress' | 'Completed'>('ALL');
  const [includeAttachmentsInPdf, setIncludeAttachmentsInPdf] = useState<boolean>(true);
  const [reportTitle, setReportTitle] = useState<string>('Official Safety Inspection & Tasks Report');
  const [exportMessage, setExportMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setTasks(readAllStoredTasks(workspaceId));
    setExportMessage(null);
  }, [isOpen, workspaceId]);

  const filteredTasks = useMemo(() => {
    if (statusFilter === 'ALL') return tasks;
    return tasks.filter((t) => t.status === statusFilter);
  }, [tasks, statusFilter]);

  const metrics = useMemo(() => {
    const total = tasks.length;
    const completed = tasks.filter((t) => t.status === 'Completed').length;
    const inProgress = tasks.filter((t) => t.status === 'In Progress').length;
    const pending = tasks.filter((t) => t.status === 'Pending').length;
    const highOrCritical = tasks.filter((t) => t.priority === 'High' || t.priority === 'Critical').length;
    const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;

    return { total, completed, inProgress, pending, highOrCritical, completionRate };
  }, [tasks]);

  if (!isOpen) return null;

  const escapeHtml = (unsafe: string): string => {
    return unsafe
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  };

  // توليد نافذة تقرير رسمية منسقة للطباعة أو الحفظ بصيغة PDF
  const handleExportPdfReport = () => {
    try {
      const printWindow = window.open('', '_blank', 'width=1024,height=800');
      if (!printWindow) {
        setExportMessage('Pop-up blocked by browser. Please allow pop-ups for localhost:3000 to export PDF.');
        return;
      }

      const generatedAt = new Date().toLocaleString();
      const wsLabel = workspaceName || (workspaceId ? `Workspace (${workspaceId})` : 'All / Local Workspaces');
      const authorLabel = currentUserEmail || 'Safety Officer';

      const rowsHtml = filteredTasks
        .map((task, idx) => {
          const scheduleParts: string[] = [];
          if (task.startTime) scheduleParts.push(`Start: ${escapeHtml(task.startTime.replace('T', ' '))}`);
          if (task.endTime) scheduleParts.push(`End: ${escapeHtml(task.endTime.replace('T', ' '))}`);
          const scheduleStr = scheduleParts.length > 0 ? scheduleParts.join(' | ') : 'Not scheduled';

          let attachmentHtml = '';
          if (includeAttachmentsInPdf && task.attachment) {
            if (task.attachment.type.startsWith('image/')) {
              attachmentHtml = `<div style="margin-top:6px;"><img src="${task.attachment.dataUrl}" alt="Evidence" style="max-height:95px;max-width:160px;border:1px solid #cbd5e1;border-radius:4px;" /></div>`;
            } else {
              attachmentHtml = `<div style="margin-top:4px;font-size:11px;color:#0369a1;">Attachment: ${escapeHtml(task.attachment.name)}</div>`;
            }
          }

          return `
            <tr>
              <td style="padding:8px;border:1px solid #cbd5e1;text-align:center;">${idx + 1}</td>
              <td style="padding:8px;border:1px solid #cbd5e1;">
                <strong>${escapeHtml(task.title)}</strong>
                ${task.proofNote ? `<div style="margin-top:4px;font-size:11px;color:#065f46;"><strong>Proof:</strong> ${escapeHtml(task.proofNote)}</div>` : ''}
                ${attachmentHtml}
              </td>
              <td style="padding:8px;border:1px solid #cbd5e1;">${escapeHtml(task.assigneeEmail || 'Unassigned')}</td>
              <td style="padding:8px;border:1px solid #cbd5e1;text-align:center;">${escapeHtml(task.priority)}</td>
              <td style="padding:8px;border:1px solid #cbd5e1;text-align:center;">${escapeHtml(task.status)}</td>
              <td style="padding:8px;border:1px solid #cbd5e1;font-size:11px;">${scheduleStr}</td>
            </tr>
          `;
        })
        .join('');

      const htmlDoc = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(reportTitle)}</title>
  <style>
    body { font-family: Arial, Helvetica, sans-serif; color: #0f172a; margin: 24px; }
    .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #059669; padding-bottom: 12px; margin-bottom: 18px; }
    .brand { font-size: 20px; font-weight: bold; color: #065f46; }
    .meta { font-size: 12px; color: #475569; line-height: 1.5; }
    .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 20px; }
    .kpi-box { border: 1px solid #cbd5e1; border-radius: 6px; padding: 10px; background: #f8fafc; }
    .kpi-label { font-size: 11px; color: #64748b; text-transform: uppercase; }
    .kpi-value { font-size: 20px; font-weight: bold; color: #0f172a; margin-top: 4px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th { background: #0f172a; color: #ffffff; padding: 8px; border: 1px solid #0f172a; text-align: left; }
    .footer { margin-top: 28px; display: flex; justify-content: space-between; font-size: 12px; color: #475569; border-top: 1px solid #cbd5e1; padding-top: 12px; }
    @media print {
      body { margin: 10mm; }
      .no-print { display: none; }
    }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">My Safety Pro</div>
      <div style="font-size:15px;font-weight:bold;margin-top:4px;">${escapeHtml(reportTitle)}</div>
    </div>
    <div class="meta">
      <div><strong>Workspace:</strong> ${escapeHtml(wsLabel)}</div>
      <div><strong>Prepared By:</strong> ${escapeHtml(authorLabel)}</div>
      <div><strong>Generated At:</strong> ${escapeHtml(generatedAt)}</div>
    </div>
  </div>

  <div class="kpi-grid">
    <div class="kpi-box">
      <div class="kpi-label">Total Tasks</div>
      <div class="kpi-value">${metrics.total}</div>
    </div>
    <div class="kpi-box">
      <div class="kpi-label">Completion Rate</div>
      <div class="kpi-value" style="color:#059669;">${metrics.completionRate}%</div>
    </div>
    <div class="kpi-box">
      <div class="kpi-label">Completed / Active</div>
      <div class="kpi-value">${metrics.completed} / ${metrics.inProgress + metrics.pending}</div>
    </div>
    <div class="kpi-box">
      <div class="kpi-label">High & Critical Priority</div>
      <div class="kpi-value" style="color:#dc2626;">${metrics.highOrCritical}</div>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th style="width:36px;text-align:center;">#</th>
        <th>Task & Inspection Proof</th>
        <th>Assignee</th>
        <th style="width:80px;text-align:center;">Priority</th>
        <th style="width:95px;text-align:center;">Status</th>
        <th style="width:155px;">Schedule</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml || '<tr><td colspan="6" style="padding:14px;text-align:center;border:1px solid #cbd5e1;">No tasks found for the selected filter.</td></tr>'}
    </tbody>
  </table>

  <div class="footer">
    <div>Safety Officer Signature: ________________________</div>
    <div>Site Manager Approval: ________________________</div>
  </div>

  <script>
    window.onload = function() {
      setTimeout(function() { window.print(); }, 250);
    };
  </script>
</body>
</html>`;

      printWindow.document.open();
      printWindow.document.write(htmlDoc);
      printWindow.document.close();
      setExportMessage('Print / Save as PDF window opened successfully.');
    } catch {
      setExportMessage('Failed to generate PDF report. Please try again.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col rounded-2xl border border-slate-700 bg-slate-900 p-5 text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
              <BarChart3 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Safety KPIs &amp; Official PDF Reports</h2>
              <p className="text-xs text-slate-400">
                Workspace: {workspaceName || (workspaceId ? workspaceId : 'All / Local')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            aria-label="Close Reports Modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* KPI Cards */}
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Total Tasks</span>
              <FileText className="h-4 w-4 text-sky-400" />
            </div>
            <div className="mt-1.5 text-2xl font-bold text-white">{metrics.total}</div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Completion Rate</span>
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
            </div>
            <div className="mt-1.5 text-2xl font-bold text-emerald-400">{metrics.completionRate}%</div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all"
                style={{ width: `${metrics.completionRate}%` }}
              />
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Completed / Pending</span>
              <CheckCircle2 className="h-4 w-4 text-teal-400" />
            </div>
            <div className="mt-1.5 text-xl font-bold text-white">
              {metrics.completed} <span className="text-xs font-normal text-slate-400">/ {metrics.pending + metrics.inProgress}</span>
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>High / Critical</span>
              <AlertTriangle className="h-4 w-4 text-amber-400" />
            </div>
            <div className="mt-1.5 text-2xl font-bold text-amber-400">{metrics.highOrCritical}</div>
          </div>
        </div>

        {/* Report Configuration & Export Bar */}
        <div className="mt-4 flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
            <input
              type="text"
              value={reportTitle}
              onChange={(e) => setReportTitle(e.target.value)}
              placeholder="Report title..."
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white focus:border-emerald-500 focus:outline-none sm:max-w-xs"
            />

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'Pending' | 'In Progress' | 'Completed')}
              className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
            >
              <option value="ALL">All Statuses ({tasks.length})</option>
              <option value="Pending">Pending ({metrics.pending})</option>
              <option value="In Progress">In Progress ({metrics.inProgress})</option>
              <option value="Completed">Completed ({metrics.completed})</option>
            </select>

            <label className="flex cursor-pointer items-center gap-1.5 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={includeAttachmentsInPdf}
                onChange={(e) => setIncludeAttachmentsInPdf(e.target.checked)}
                className="rounded border-slate-600 bg-slate-800 text-emerald-500"
              />
              <span>Include Evidence Photos</span>
            </label>
          </div>

          <button
            type="button"
            onClick={handleExportPdfReport}
            className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-emerald-950/40 hover:bg-emerald-500"
          >
            <Printer className="h-4 w-4" />
            <span>Export / Print PDF Report</span>
          </button>
        </div>

        {exportMessage && (
          <div className="mt-2 rounded-lg border border-emerald-800/60 bg-emerald-950/30 px-3 py-1.5 text-xs text-emerald-300">
            {exportMessage}
          </div>
        )}

        {/* Preview Table */}
        <div className="mt-4 flex-1 overflow-y-auto rounded-xl border border-slate-800">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="sticky top-0 bg-slate-950 text-slate-300">
              <tr>
                <th className="border-b border-slate-800 px-3 py-2">#</th>
                <th className="border-b border-slate-800 px-3 py-2">Task &amp; Proof</th>
                <th className="border-b border-slate-800 px-3 py-2">Assignee</th>
                <th className="border-b border-slate-800 px-3 py-2">Priority</th>
                <th className="border-b border-slate-800 px-3 py-2">Status</th>
                <th className="border-b border-slate-800 px-3 py-2">Schedule</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {filteredTasks.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    No tasks found in this workspace yet. Add tasks from the Tasks modal to generate reports.
                  </td>
                </tr>
              ) : (
                filteredTasks.map((task, idx) => (
                  <tr key={task.id} className="hover:bg-slate-800/40">
                    <td className="px-3 py-2.5 text-slate-400">{idx + 1}</td>
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-white">{task.title}</div>
                      {task.proofNote && (
                        <div className="mt-0.5 text-[11px] text-emerald-400">Proof: {task.proofNote}</div>
                      )}
                      {task.attachment && (
                        <div className="mt-0.5 text-[11px] text-sky-400">Attachment: {task.attachment.name}</div>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-slate-300">{task.assigneeEmail || 'Unassigned'}</td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          task.priority === 'Critical' || task.priority === 'High'
                            ? 'bg-amber-500/15 text-amber-300'
                            : 'bg-sky-500/15 text-sky-300'
                        }`}
                      >
                        {task.priority}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          task.status === 'Completed'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : task.status === 'In Progress'
                            ? 'bg-sky-500/15 text-sky-300'
                            : 'bg-slate-700/60 text-slate-300'
                        }`}
                      >
                        {task.status}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-[11px] text-slate-400">
                      <div className="flex items-center gap-1">
                        <Clock className="h-3 w-3 shrink-0" />
                        <span>
                          {task.startTime ? task.startTime.replace('T', ' ') : '--'}
                          {task.endTime ? ` -> ${task.endTime.replace('T', ' ')}` : ''}
                        </span>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
'@

  $asciiEncoding = New-Object System.Text.ASCIIEncoding
  [System.IO.File]::WriteAllText($targetPath, $tsxContent, $asciiEncoding)
  Write-Host "KPI_PDF_REPORTS_APPLIED_OK"
}
catch {
  Write-Error ("KPI_PDF_REPORTS_FAILED: " + $_.Exception.Message)
  exit 1
}