$ErrorActionPreference = "Stop"

try {
  $targetPath = Join-Path (Get-Location) "src\components\KpiReportsModal.tsx"
  if (-not (Test-Path -LiteralPath $targetPath)) {
    throw "File not found: $targetPath"
  }

  $tsxContent = @'
'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Printer,
  BarChart3,
  CheckCircle2,
  Clock,
  AlertTriangle,
  FileText,
  ShieldCheck,
  Upload,
  Trash2,
  PenTool,
  Grid,
  FileCheck2,
  Siren,
} from 'lucide-react';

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
  proofAttachment?: ReportTaskAttachment;
  proofNote?: string;
  createdAt?: string;
}

interface StoredRiskSummaryItem {
  id: string;
  hazardTitle: string;
  zoneOrArea: string;
  controls: string;
  likelihood: number;
  severity: number;
}

interface StoredPermitSummaryItem {
  id: string;
  permitNumber: string;
  title: string;
  category: string;
  location: string;
  status: string;
  validTo?: string;
}

interface StoredIncidentSummaryItem {
  id: string;
  eventNumber: string;
  kind: string;
  title: string;
  location: string;
  severity: string;
  status: string;
  correctiveAction: string;
}

interface KpiReportsModalProps {
  isOpen: boolean;
  onClose: () => void;
  workspaceId?: string | null;
  workspaceName?: string;
  currentUserEmail?: string;
}

const STORAGE_KEY_LOGO = 'mysafety_pdf_company_logo_v1';
const STORAGE_KEY_SIGNATURE = 'mysafety_pdf_signature_name_v1';

function readMatchingLocalArray<T>(prefix: string, workspaceId?: string | null): T[] {
  if (typeof window === 'undefined') return [];
  const results: T[] = [];
  const seen = new Set<string>();

  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (!key) continue;
      if (!key.toLowerCase().includes(prefix.toLowerCase())) continue;

      if (workspaceId && workspaceId !== 'all' && workspaceId !== 'local') {
        if (!key.includes(workspaceId) && !key.toLowerCase().includes('local')) continue;
      }

      const raw = window.localStorage.getItem(key);
      if (!raw) continue;

      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          for (const item of parsed) {
            if (item && typeof item === 'object') {
              const uid =
                typeof item.id === 'string'
                  ? item.id
                  : `${prefix}-${results.length}-${JSON.stringify(item).slice(0, 32)}`;
              if (!seen.has(uid)) {
                seen.add(uid);
                results.push(item as T);
              }
            }
          }
        }
      } catch {
        // Ignore malformed JSON entries
      }
    }
  } catch {
    // Ignore storage access errors
  }

  return results;
}

function readAllStoredTasks(workspaceId?: string | null): ReportSafetyTask[] {
  const rawList = readMatchingLocalArray<Record<string, unknown>>('task', workspaceId);
  return rawList
    .filter((item) => typeof item.title === 'string')
    .map((item, idx) => ({
      id: typeof item.id === 'string' ? item.id : `task-${idx}`,
      workspaceId: typeof item.workspaceId === 'string' ? item.workspaceId : 'local',
      title: String(item.title),
      assigneeEmail: typeof item.assigneeEmail === 'string' ? item.assigneeEmail : undefined,
      priority:
        item.priority === 'Low' ||
        item.priority === 'Medium' ||
        item.priority === 'High' ||
        item.priority === 'Critical'
          ? item.priority
          : 'Medium',
      status:
        item.status === 'Pending' ||
        item.status === 'In Progress' ||
        item.status === 'Completed'
          ? item.status
          : 'Pending',
      startTime: typeof item.startTime === 'string' ? item.startTime : undefined,
      endTime: typeof item.endTime === 'string' ? item.endTime : undefined,
      attachment: item.attachment as ReportTaskAttachment | undefined,
      proofAttachment: item.proofAttachment as ReportTaskAttachment | undefined,
      proofNote: typeof item.proofNote === 'string' ? item.proofNote : undefined,
      createdAt: typeof item.createdAt === 'string' ? item.createdAt : undefined,
    }));
}

function escapeHtml(unsafe: string): string {
  return unsafe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export default function KpiReportsModal({
  isOpen,
  onClose,
  workspaceId,
  workspaceName,
  currentUserEmail,
}: KpiReportsModalProps) {
  const [tasks, setTasks] = useState<ReportSafetyTask[]>([]);
  const [risks, setRisks] = useState<StoredRiskSummaryItem[]>([]);
  const [permits, setPermits] = useState<StoredPermitSummaryItem[]>([]);
  const [incidents, setIncidents] = useState<StoredIncidentSummaryItem[]>([]);

  const [statusFilter, setStatusFilter] = useState<'ALL' | 'Pending' | 'In Progress' | 'Completed'>('ALL');
  const [includeAttachmentsInPdf, setIncludeAttachmentsInPdf] = useState(true);
  const [includeSafetyModulesInPdf, setIncludeSafetyModulesInPdf] = useState(true);
  const [includeSignatureInPdf, setIncludeSignatureInPdf] = useState(true);
  const [reportTitle, setReportTitle] = useState('Official HSE & Safety Operations Report');
  const [companyLogoUrl, setCompanyLogoUrl] = useState('');
  const [signatureName, setSignatureName] = useState('');
  const [exportMessage, setExportMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    setTasks(readAllStoredTasks(workspaceId));
    setRisks(readMatchingLocalArray<StoredRiskSummaryItem>('mysafety_risks', workspaceId));
    setPermits(readMatchingLocalArray<StoredPermitSummaryItem>('mysafety_ptw', workspaceId));
    setIncidents(readMatchingLocalArray<StoredIncidentSummaryItem>('mysafety_incidents', workspaceId));
    setExportMessage(null);

    try {
      const savedLogo = window.localStorage.getItem(STORAGE_KEY_LOGO);
      if (savedLogo) setCompanyLogoUrl(savedLogo);

      const savedSig = window.localStorage.getItem(STORAGE_KEY_SIGNATURE);
      if (savedSig) {
        setSignatureName(savedSig);
      } else if (currentUserEmail) {
        setSignatureName(currentUserEmail);
      }
    } catch {
      // Ignore localStorage read errors
    }
  }, [isOpen, workspaceId, currentUserEmail]);

  const filteredTasks = useMemo(() => {
    if (statusFilter === 'ALL') return tasks;
    return tasks.filter((task) => task.status === statusFilter);
  }, [tasks, statusFilter]);

  const metrics = useMemo(() => {
    const total = tasks.length;
    const completed = tasks.filter((t) => t.status === 'Completed').length;
    const inProgress = tasks.filter((t) => t.status === 'In Progress').length;
    const pending = tasks.filter((t) => t.status === 'Pending').length;
    const highOrCritical = tasks.filter(
      (t) => t.priority === 'High' || t.priority === 'Critical'
    ).length;
    const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;

    const highRisksCount = risks.filter((r) => (r.likelihood || 1) * (r.severity || 1) >= 10).length;
    const activePermitsCount = permits.filter(
      (p) => p.status === 'Approved' || p.status === 'Active'
    ).length;
    const openIncidentsCount = incidents.filter((i) => i.status !== 'Closed').length;

    return {
      total,
      completed,
      inProgress,
      pending,
      highOrCritical,
      completionRate,
      highRisksCount,
      activePermitsCount,
      openIncidentsCount,
    };
  }, [tasks, risks, permits, incidents]);

  if (!isOpen) return null;

  const handleCompanyLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setExportMessage('Please select a valid image file (PNG, JPG, SVG, WebP).');
      e.target.value = '';
      return;
    }

    if (file.size > 3 * 1024 * 1024) {
      setExportMessage('Logo image size should be 3MB or less.');
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCompanyLogoUrl(reader.result);
        try {
          window.localStorage.setItem(STORAGE_KEY_LOGO, reader.result);
        } catch {}
        setExportMessage('Company logo ready for PDF report.');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveLogo = () => {
    setCompanyLogoUrl('');
    try {
      window.localStorage.removeItem(STORAGE_KEY_LOGO);
    } catch {}
    setExportMessage('Company logo removed.');
  };

  const handleSignatureNameChange = (val: string) => {
    setSignatureName(val);
    try {
      window.localStorage.setItem(STORAGE_KEY_SIGNATURE, val);
    } catch {}
  };

  const handleExportPdfReport = () => {
    try {
      const printWindow = window.open('', '_blank', 'width=1080,height=840');
      if (!printWindow) {
        setExportMessage(
          'Pop-up blocked by browser. Please allow pop-ups for localhost:3000 to export PDF.'
        );
        return;
      }

      const generatedAt = new Date().toLocaleString();
      const wsLabel =
        workspaceName || (workspaceId ? `Workspace (${workspaceId})` : 'All / Local Workspaces');
      const authorLabel = currentUserEmail || 'Safety Officer';
      const effectiveSigner = (signatureName || authorLabel).trim();

      const rowsHtml = filteredTasks
        .map((task, idx) => {
          const scheduleParts: string[] = [];
          if (task.startTime) scheduleParts.push(`Start: ${escapeHtml(task.startTime.replace('T', ' '))}`);
          if (task.endTime) scheduleParts.push(`End: ${escapeHtml(task.endTime.replace('T', ' '))}`);
          const scheduleStr = scheduleParts.length > 0 ? scheduleParts.join(' | ') : 'Not scheduled';

          let attachmentsHtml = '';
          if (includeAttachmentsInPdf) {
            if (task.attachment) {
              if (task.attachment.type.startsWith('image/')) {
                attachmentsHtml += `<div style="margin-top:6px;"><img src="${task.attachment.dataUrl}" alt="Task Attachment" style="max-height:95px;max-width:160px;border:1px solid #cbd5e1;border-radius:4px;" /></div>`;
              } else {
                attachmentsHtml += `<div style="margin-top:4px;font-size:11px;color:#0369a1;">Attachment: ${escapeHtml(task.attachment.name)}</div>`;
              }
            }

            if (task.proofAttachment) {
              if (task.proofAttachment.type.startsWith('image/')) {
                attachmentsHtml += `<div style="margin-top:6px;"><div style="font-size:10px;color:#065f46;font-weight:bold;">Completion Proof:</div><img src="${task.proofAttachment.dataUrl}" alt="Completion Proof" style="max-height:95px;max-width:160px;border:1px solid #86efac;border-radius:4px;margin-top:2px;" /></div>`;
              } else {
                attachmentsHtml += `<div style="margin-top:4px;font-size:11px;color:#065f46;">Proof File: ${escapeHtml(task.proofAttachment.name)}</div>`;
              }
            }
          }

          return `
            <tr>
              <td style="padding:7px;border:1px solid #cbd5e1;text-align:center;">${idx + 1}</td>
              <td style="padding:7px;border:1px solid #cbd5e1;">
                <strong>${escapeHtml(task.title)}</strong>
                ${task.proofNote ? `<div style="margin-top:4px;font-size:11px;color:#065f46;"><strong>Proof:</strong> ${escapeHtml(task.proofNote)}</div>` : ''}
                ${attachmentsHtml}
              </td>
              <td style="padding:7px;border:1px solid #cbd5e1;">${escapeHtml(task.assigneeEmail || 'Unassigned')}</td>
              <td style="padding:7px;border:1px solid #cbd5e1;text-align:center;">${escapeHtml(task.priority)}</td>
              <td style="padding:7px;border:1px solid #cbd5e1;text-align:center;">${escapeHtml(task.status)}</td>
              <td style="padding:7px;border:1px solid #cbd5e1;font-size:11px;">${scheduleStr}</td>
            </tr>
          `;
        })
        .join('');

      let modulesSectionHtml = '';
      if (includeSafetyModulesInPdf) {
        const riskRows = risks
          .map((r, idx) => {
            const score = (r.likelihood || 1) * (r.severity || 1);
            return `<tr>
              <td style="padding:6px;border:1px solid #cbd5e1;text-align:center;">${idx + 1}</td>
              <td style="padding:6px;border:1px solid #cbd5e1;"><strong>${escapeHtml(r.hazardTitle)}</strong></td>
              <td style="padding:6px;border:1px solid #cbd5e1;">${escapeHtml(r.zoneOrArea || '-')}</td>
              <td style="padding:6px;border:1px solid #cbd5e1;text-align:center;">${r.likelihood} x ${r.severity} = <strong>${score}</strong></td>
              <td style="padding:6px;border:1px solid #cbd5e1;">${escapeHtml(r.controls || '-')}</td>
            </tr>`;
          })
          .join('');

        const permitRows = permits
          .map((p) => `<tr>
              <td style="padding:6px;border:1px solid #cbd5e1;font-family:monospace;">${escapeHtml(p.permitNumber)}</td>
              <td style="padding:6px;border:1px solid #cbd5e1;"><strong>${escapeHtml(p.title)}</strong></td>
              <td style="padding:6px;border:1px solid #cbd5e1;">${escapeHtml(p.category)}</td>
              <td style="padding:6px;border:1px solid #cbd5e1;">${escapeHtml(p.location || '-')}</td>
              <td style="padding:6px;border:1px solid #cbd5e1;text-align:center;">${escapeHtml(p.status)}</td>
            </tr>`)
          .join('');

        const incidentRows = incidents
          .map((inc) => `<tr>
              <td style="padding:6px;border:1px solid #cbd5e1;font-family:monospace;">${escapeHtml(inc.eventNumber)}</td>
              <td style="padding:6px;border:1px solid #cbd5e1;">${escapeHtml(inc.kind)}</td>
              <td style="padding:6px;border:1px solid #cbd5e1;"><strong>${escapeHtml(inc.title)}</strong> (${escapeHtml(inc.location || '-')})</td>
              <td style="padding:6px;border:1px solid #cbd5e1;text-align:center;">${escapeHtml(inc.severity)}</td>
              <td style="padding:6px;border:1px solid #cbd5e1;">${escapeHtml(inc.correctiveAction || '-')}</td>
              <td style="padding:6px;border:1px solid #cbd5e1;text-align:center;">${escapeHtml(inc.status)}</td>
            </tr>`)
          .join('');

        modulesSectionHtml = `
          <h3 style="margin-top:22px;margin-bottom:8px;font-size:14px;color:#065f46;border-bottom:1px solid #cbd5e1;padding-bottom:4px;">
            2. Risk Assessment Matrix Summary (5x5) — Total: ${risks.length}
          </h3>
          <table>
            <thead>
              <tr>
                <th style="width:36px;text-align:center;">#</th>
                <th>Hazard Description</th>
                <th>Zone / Area</th>
                <th style="width:95px;text-align:center;">Score</th>
                <th>Preventive Controls</th>
              </tr>
            </thead>
            <tbody>
              ${riskRows || '<tr><td colspan="5" style="padding:10px;text-align:center;border:1px solid #cbd5e1;">No risk assessments recorded.</td></tr>'}
            </tbody>
          </table>

          <h3 style="margin-top:22px;margin-bottom:8px;font-size:14px;color:#065f46;border-bottom:1px solid #cbd5e1;padding-bottom:4px;">
            3. Permit to Work (PTW) Register — Total: ${permits.length}
          </h3>
          <table>
            <thead>
              <tr>
                <th style="width:95px;">Permit #</th>
                <th>Work Description</th>
                <th style="width:130px;">Category</th>
                <th>Location</th>
                <th style="width:115px;text-align:center;">Status</th>
              </tr>
            </thead>
            <tbody>
              ${permitRows || '<tr><td colspan="5" style="padding:10px;text-align:center;border:1px solid #cbd5e1;">No work permits recorded.</td></tr>'}
            </tbody>
          </table>

          <h3 style="margin-top:22px;margin-bottom:8px;font-size:14px;color:#065f46;border-bottom:1px solid #cbd5e1;padding-bottom:4px;">
            4. Incidents &amp; Near-Miss Register — Total: ${incidents.length}
          </h3>
          <table>
            <thead>
              <tr>
                <th style="width:90px;">Ref #</th>
                <th style="width:85px;">Type</th>
                <th>Event &amp; Location</th>
                <th style="width:80px;text-align:center;">Severity</th>
                <th>Corrective Action</th>
                <th style="width:95px;text-align:center;">Status</th>
              </tr>
            </thead>
            <tbody>
              ${incidentRows || '<tr><td colspan="6" style="padding:10px;text-align:center;border:1px solid #cbd5e1;">No incidents or near-misses recorded.</td></tr>'}
            </tbody>
          </table>
        `;
      }

      const logoHtml = companyLogoUrl
        ? `<img src="${companyLogoUrl}" alt="Company Logo" style="max-height:54px;max-width:130px;object-fit:contain;border:1px solid #e2e8f0;border-radius:6px;padding:3px;background:#ffffff;" />`
        : '';

      const signatureBlockHtml =
        includeSignatureInPdf && effectiveSigner
          ? `<div style="margin-top:6px;font-family:'Brush Script MT',cursive,serif;font-size:21px;color:#065f46;border-bottom:1px dashed #94a3b8;display:inline-block;padding:0 14px 2px 4px;">${escapeHtml(effectiveSigner)}</div>`
          : `<div style="margin-top:8px;">Signature: ________________________</div>`;

      const htmlDoc = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(reportTitle)}</title>
  <style>
    body { font-family: Arial, Helvetica, sans-serif; color: #0f172a; margin: 22px; }
    .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #059669; padding-bottom: 12px; margin-bottom: 16px; }
    .brand-row { display: flex; align-items: center; gap: 12px; }
    .brand { font-size: 20px; font-weight: bold; color: #065f46; }
    .meta { font-size: 12px; color: #475569; line-height: 1.5; }
    .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 16px; }
    .kpi-box { border: 1px solid #cbd5e1; border-radius: 6px; padding: 9px; background: #f8fafc; }
    .kpi-label { font-size: 10px; color: #64748b; text-transform: uppercase; }
    .kpi-value { font-size: 18px; font-weight: bold; color: #0f172a; margin-top: 3px; }
    table { width: 100%; border-collapse: collapse; font-size: 11px; }
    th { background: #0f172a; color: #ffffff; padding: 7px; border: 1px solid #0f172a; text-align: left; }
    .footer { margin-top: 26px; display: flex; justify-content: space-between; font-size: 12px; color: #475569; border-top: 1px solid #cbd5e1; padding-top: 12px; }
    @media print {
      body { margin: 10mm; }
      .no-print { display: none; }
    }
  </style>
</head>
<body>
  <div class="header">
    <div class="brand-row">
      ${logoHtml}
      <div>
        <div class="brand">My Safety Pro</div>
        <div style="font-size:15px;font-weight:bold;margin-top:4px;">${escapeHtml(reportTitle)}</div>
      </div>
    </div>
    <div class="meta">
      <div><strong>Workspace:</strong> ${escapeHtml(wsLabel)}</div>
      <div><strong>Prepared By:</strong> ${escapeHtml(authorLabel)}</div>
      <div><strong>Generated At:</strong> ${escapeHtml(generatedAt)}</div>
    </div>
  </div>

  <div class="kpi-grid">
    <div class="kpi-box">
      <div class="kpi-label">Tasks Completion</div>
      <div class="kpi-value" style="color:#059669;">${metrics.completionRate}% (${metrics.completed}/${metrics.total})</div>
    </div>
    <div class="kpi-box">
      <div class="kpi-label">Assessed Risks (High+)</div>
      <div class="kpi-value">${risks.length} (${metrics.highRisksCount})</div>
    </div>
    <div class="kpi-box">
      <div class="kpi-label">Work Permits (Active)</div>
      <div class="kpi-value">${permits.length} (${metrics.activePermitsCount})</div>
    </div>
    <div class="kpi-box">
      <div class="kpi-label">Incidents &amp; Near-Miss</div>
      <div class="kpi-value" style="color:#dc2626;">${incidents.length} (${metrics.openIncidentsCount} Open)</div>
    </div>
  </div>

  <h3 style="margin-top:10px;margin-bottom:8px;font-size:14px;color:#065f46;border-bottom:1px solid #cbd5e1;padding-bottom:4px;">
    1. Safety Tasks &amp; Inspection Actions
  </h3>
  <table>
    <thead>
      <tr>
        <th style="width:36px;text-align:center;">#</th>
        <th>Task &amp; Inspection Proof</th>
        <th>Assignee</th>
        <th style="width:80px;text-align:center;">Priority</th>
        <th style="width:95px;text-align:center;">Status</th>
        <th style="width:150px;">Schedule</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml || '<tr><td colspan="6" style="padding:12px;text-align:center;border:1px solid #cbd5e1;">No tasks found for the selected filter.</td></tr>'}
    </tbody>
  </table>

  ${modulesSectionHtml}

  <div class="footer">
    <div>
      <div><strong>Prepared &amp; Signed By:</strong> ${escapeHtml(effectiveSigner)}</div>
      ${signatureBlockHtml}
    </div>
    <div>
      <div><strong>Site Manager Approval:</strong></div>
      <div style="margin-top:8px;">Approval Signature: ________________________</div>
    </div>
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
      setExportMessage('Unified HSE PDF / Print report window opened successfully.');
    } catch {
      setExportMessage('Failed to generate PDF report. Please try again.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col rounded-2xl border border-slate-700 bg-slate-900 p-5 text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
              <BarChart3 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">
                Unified HSE KPIs &amp; Official PDF Reports
              </h2>
              <p className="text-xs text-slate-400">
                Workspace: {workspaceName || (workspaceId ? workspaceId : 'All / Local')} • Tasks,
                5x5 Risks, Work Permits &amp; Incidents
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

        {/* Top KPI Summary Cards */}
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5">
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span>Tasks</span>
              <FileText className="h-3.5 w-3.5 text-sky-400" />
            </div>
            <div className="mt-1 text-xl font-bold text-white">{metrics.total}</div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5">
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span>Completion</span>
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
            </div>
            <div className="mt-1 text-xl font-bold text-emerald-400">{metrics.completionRate}%</div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5">
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span>Done / Open</span>
              <CheckCircle2 className="h-3.5 w-3.5 text-teal-400" />
            </div>
            <div className="mt-1 text-lg font-bold text-white">
              {metrics.completed}/{metrics.pending + metrics.inProgress}
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5">
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span>High Tasks</span>
              <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
            </div>
            <div className="mt-1 text-xl font-bold text-amber-400">{metrics.highOrCritical}</div>
          </div>

          <div className="rounded-xl border border-rose-900/40 bg-rose-950/20 p-2.5">
            <div className="flex items-center justify-between text-[11px] text-rose-300">
              <span>5x5 Risks</span>
              <Grid className="h-3.5 w-3.5 text-rose-400" />
            </div>
            <div className="mt-1 text-xl font-bold text-white">
              {risks.length}{' '}
              <span className="text-[10px] font-normal text-rose-300">
                ({metrics.highRisksCount} H+)
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-amber-900/40 bg-amber-950/20 p-2.5">
            <div className="flex items-center justify-between text-[11px] text-amber-300">
              <span>Permits</span>
              <FileCheck2 className="h-3.5 w-3.5 text-amber-400" />
            </div>
            <div className="mt-1 text-xl font-bold text-white">
              {permits.length}{' '}
              <span className="text-[10px] font-normal text-emerald-300">
                ({metrics.activePermitsCount} Act)
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-sky-900/40 bg-sky-950/20 p-2.5">
            <div className="flex items-center justify-between text-[11px] text-sky-300">
              <span>Incidents</span>
              <Siren className="h-3.5 w-3.5 text-rose-400" />
            </div>
            <div className="mt-1 text-xl font-bold text-white">
              {incidents.length}{' '}
              <span className="text-[10px] font-normal text-amber-300">
                ({metrics.openIncidentsCount} Opn)
              </span>
            </div>
          </div>
        </div>

        {/* Configuration & Export Controls */}
        <div className="mt-4 space-y-2.5 rounded-xl border border-slate-800 bg-slate-950/60 p-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-1 flex-wrap items-center gap-2">
              <input
                type="text"
                value={reportTitle}
                onChange={(e) => setReportTitle(e.target.value)}
                placeholder="Report title..."
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white focus:border-emerald-500 focus:outline-none sm:max-w-xs"
              />

              <select
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as 'ALL' | 'Pending' | 'In Progress' | 'Completed')
                }
                className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
              >
                <option value="ALL">All Tasks ({tasks.length})</option>
                <option value="Pending">Pending ({metrics.pending})</option>
                <option value="In Progress">In Progress ({metrics.inProgress})</option>
                <option value="Completed">Completed ({metrics.completed})</option>
              </select>

              <label className="flex cursor-pointer items-center gap-1.5 text-xs text-slate-300">
                <input
                  type="checkbox"
                  checked={includeSafetyModulesInPdf}
                  onChange={(e) => setIncludeSafetyModulesInPdf(e.target.checked)}
                  className="rounded border-slate-600 bg-slate-800 text-emerald-500"
                />
                <span>Include Risks, PTW &amp; Incidents</span>
              </label>

              <label className="flex cursor-pointer items-center gap-1.5 text-xs text-slate-300">
                <input
                  type="checkbox"
                  checked={includeAttachmentsInPdf}
                  onChange={(e) => setIncludeAttachmentsInPdf(e.target.checked)}
                  className="rounded border-slate-600 bg-slate-800 text-emerald-500"
                />
                <span>Evidence Photos</span>
              </label>

              <label className="flex cursor-pointer items-center gap-1.5 text-xs text-slate-300">
                <input
                  type="checkbox"
                  checked={includeSignatureInPdf}
                  onChange={(e) => setIncludeSignatureInPdf(e.target.checked)}
                  className="rounded border-slate-600 bg-slate-800 text-emerald-500"
                />
                <span>E-Signature</span>
              </label>
            </div>

            <button
              type="button"
              onClick={handleExportPdfReport}
              className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-emerald-950/40 hover:bg-emerald-500"
            >
              <Printer className="h-4 w-4" />
              <span>Export / Print Unified PDF</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 pt-2">
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-[11px] font-medium text-sky-300 hover:bg-slate-700">
                <Upload className="h-3.5 w-3.5" />
                <span>{companyLogoUrl ? 'Change Company Logo' : 'Upload Company Logo'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleCompanyLogoUpload}
                  className="hidden"
                />
              </label>

              {companyLogoUrl && (
                <>
                  <img
                    src={companyLogoUrl}
                    alt="Company Logo Preview"
                    className="h-8 max-w-[72px] rounded border border-slate-700 bg-white object-contain p-0.5"
                  />
                  <button
                    type="button"
                    onClick={handleRemoveLogo}
                    className="flex items-center gap-1 rounded-lg border border-rose-800/60 bg-rose-950/30 px-2 py-1 text-[11px] text-rose-300 hover:bg-rose-900/40"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>Remove</span>
                  </button>
                </>
              )}
            </div>

            <div className="flex flex-1 items-center gap-2 sm:max-w-xs">
              <PenTool className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
              <input
                type="text"
                value={signatureName}
                onChange={(e) => handleSignatureNameChange(e.target.value)}
                placeholder="E-Signature name / title..."
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>
        </div>

        {exportMessage && (
          <div className="mt-2 rounded-lg border border-emerald-800/60 bg-emerald-950/30 px-3 py-1.5 text-xs text-emerald-300">
            {exportMessage}
          </div>
        )}

        {/* Preview Table */}
        <div className="mt-3 flex-1 overflow-y-auto rounded-xl border border-slate-800">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="sticky top-0 bg-slate-950 text-slate-300">
              <tr>
                <th className="border-b border-slate-800 px-3 py-2">#</th>
                <th className="border-b border-slate-800 px-3 py-2">Task &amp; Inspection Proof</th>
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
                    No tasks found in this workspace yet. You can still export Risks, Work Permits,
                    and Incidents to PDF!
                  </td>
                </tr>
              ) : (
                filteredTasks.map((task, idx) => (
                  <tr key={task.id} className="hover:bg-slate-800/40">
                    <td className="px-3 py-2.5 text-slate-400">{idx + 1}</td>
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-white">{task.title}</div>
                      {task.proofNote && (
                        <div className="mt-0.5 text-[11px] text-emerald-400">
                          Proof: {task.proofNote}
                        </div>
                      )}
                      {task.attachment && (
                        <div className="mt-0.5 text-[11px] text-sky-400">
                          Attachment: {task.attachment.name}
                        </div>
                      )}
                      {task.proofAttachment && (
                        <div className="mt-0.5 text-[11px] text-teal-300">
                          Completion Proof File: {task.proofAttachment.name}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-slate-300">
                      {task.assigneeEmail || 'Unassigned'}
                    </td>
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

  $utf8NoBom = New-Object System.Text.UTF8Encoding $false
  [System.IO.File]::WriteAllText($targetPath, $tsxContent, $utf8NoBom)
  Write-Host "KPI_UNIFIED_REPORT_UPGRADED_OK"
}
catch {
  Write-Error ("UPGRADE_UNIFIED_KPI_FAILED: " + $_.Exception.Message)
  exit 1
}