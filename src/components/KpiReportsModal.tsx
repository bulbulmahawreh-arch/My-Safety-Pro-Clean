'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  BarChart3,
  Printer,
  ShieldAlert,
  FileCheck2,
  Siren,
  CheckSquare,
  TrendingUp,
} from 'lucide-react';
import type { RiskItem } from './InteractiveRiskMatrixModal';
import type { WorkPermitItem } from './PermitToWorkModal';
import type { IncidentNearMissItem } from './IncidentNearMissModal';
import type { SafetyTask } from './TasksBoardModal';

interface KpiReportsModalProps {
  isOpen: boolean;
  onClose: () => void;
  workspaceId?: string | null;
  workspaceName?: string;
  currentUserEmail?: string;
}

function safeReadArray<T>(key: string): T[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export default function KpiReportsModal({
  isOpen,
  onClose,
  workspaceId,
  workspaceName,
  currentUserEmail,
}: KpiReportsModalProps) {
  const [risks, setRisks] = useState<RiskItem[]>([]);
  const [permits, setPermits] = useState<WorkPermitItem[]>([]);
  const [incidents, setIncidents] = useState<IncidentNearMissItem[]>([]);
  const [tasks, setTasks] = useState<SafetyTask[]>([]);

  useEffect(() => {
    if (!isOpen) return;
    const suffix = workspaceId || 'local';
    setRisks(safeReadArray<RiskItem>(`mysafety_risks_${suffix}`));
    setPermits(safeReadArray<WorkPermitItem>(`mysafety_ptw_${suffix}`));
    setIncidents(safeReadArray<IncidentNearMissItem>(`mysafety_incidents_${suffix}`));

    const taskSuffix = workspaceId || 'default';
    const primaryTasks = safeReadArray<SafetyTask>(`msp_workspace_tasks_v1_${taskSuffix}`);
    const legacyTasks = safeReadArray<SafetyTask>(
      workspaceId ? `mysafety_tasks_${workspaceId}` : 'mysafety_tasks_local'
    );
    const mergedMap = new Map<string, SafetyTask>();
    for (const item of [...primaryTasks, ...legacyTasks]) {
      if (item && item.id) mergedMap.set(item.id, item);
    }
    setTasks(Array.from(mergedMap.values()));
  }, [isOpen, workspaceId]);

  const analytics = useMemo(() => {
    // 1. Risk breakdown by score (1..25)
    let riskCritical = 0;
    let riskHigh = 0;
    let riskMedium = 0;
    let riskLow = 0;

    for (const r of risks) {
      const score = Number(r.likelihood || 1) * Number(r.severity || 1);
      if (score >= 15) riskCritical++;
      else if (score >= 10) riskHigh++;
      else if (score >= 5) riskMedium++;
      else riskLow++;
    }

    // 2. Permits breakdown
    const ptwTotal = permits.length;
    const ptwApprovedOrActive = permits.filter(
      (p) => p.status === 'Approved' || p.status === 'Active'
    ).length;
    const ptwPending = permits.filter((p) => p.status === 'Pending Approval').length;
    const ptwSigned = permits.filter((p) => Boolean(p.signatureDataUrl)).length;

    // 3. Incidents vs Near-Misses
    const incidentCount = incidents.filter((i) => i.kind === 'Incident').length;
    const nearMissCount = incidents.filter((i) => i.kind === 'Near-Miss').length;
    const openInvestigations = incidents.filter((i) => i.status !== 'Closed').length;
    const nearMissRatio =
      incidentCount > 0
        ? (nearMissCount / incidentCount).toFixed(1)
        : nearMissCount > 0
        ? `${nearMissCount}.0`
        : '0.0';

    // 4. Tasks closure rate
    const taskTotal = tasks.length;
    const taskCompleted = tasks.filter((t) => t.status === 'Completed').length;
    const taskClosureRate =
      taskTotal > 0 ? Math.round((taskCompleted / taskTotal) * 100) : 0;

    // Overall safety readiness score (0..100)
    const unmitigatedCriticalPenalty = riskCritical * 8;
    const openIncidentPenalty = openInvestigations * 5;
    const baseScore = taskTotal > 0 ? taskClosureRate : 85;
    const readinessScore = Math.max(
      10,
      Math.min(100, baseScore - unmitigatedCriticalPenalty - openIncidentPenalty + (ptwSigned > 0 ? 5 : 0))
    );

    return {
      riskTotal: risks.length,
      riskCritical,
      riskHigh,
      riskMedium,
      riskLow,
      ptwTotal,
      ptwApprovedOrActive,
      ptwPending,
      ptwSigned,
      incidentCount,
      nearMissCount,
      openInvestigations,
      nearMissRatio,
      taskTotal,
      taskCompleted,
      taskClosureRate,
      readinessScore,
    };
  }, [risks, permits, incidents, tasks]);

  if (!isOpen) return null;

  const buildUnifiedReportHtml = (): string => {
    const wsLabel = workspaceName || (workspaceId ? workspaceId : 'Local / All');
    const generatedAt = new Date().toLocaleString();
    return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <title>تقرير السلامة التنفيذي الموحّد — My Safety Pro</title>
  <style>
    body { font-family: 'Segoe UI', Tahoma, Arial, sans-serif; margin: 28px; color: #0f172a; background: #ffffff; }
    .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #047857; padding-bottom: 14px; margin-bottom: 20px; }
    .title { font-size: 20px; font-weight: 700; color: #065f46; }
    .meta { font-size: 12px; color: #475569; line-height: 1.7; }
    .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 22px; }
    .card { border: 1px solid #cbd5e1; border-radius: 10px; padding: 12px; background: #f8fafc; }
    .card-label { font-size: 11px; color: #64748b; }
    .card-val { font-size: 22px; font-weight: 700; margin-top: 4px; color: #0f172a; }
    table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 12px; }
    th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: right; }
    th { background: #ecfdf5; color: #065f46; font-weight: 700; }
    .footer { margin-top: 24px; font-size: 11px; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 10px; }
    @media print { body { margin: 12px; } }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="title">التقرير التنفيذي الموحّد للسلامة والصحة المهنية (HSE Executive Report)</div>
      <div class="meta">مساحة العمل: <strong>${wsLabel}</strong> • أعدّه: <strong>${currentUserEmail || 'مسؤول السلامة'}</strong></div>
    </div>
    <div class="meta">تاريخ الإصدار:<br/><strong>${generatedAt}</strong></div>
  </div>

  <div class="grid">
    <div class="card"><div class="card-label">مؤشر الجاهزية العامة</div><div class="card-val">${analytics.readinessScore}%</div></div>
    <div class="card"><div class="card-label">نسبة إغلاق المهام</div><div class="card-val">${analytics.taskClosureRate}% (${analytics.taskCompleted}/${analytics.taskTotal})</div></div>
    <div class="card"><div class="card-label">تصاريح معتمدة / موقّعة</div><div class="card-val">${analytics.ptwApprovedOrActive} / ${analytics.ptwTotal}</div></div>
    <div class="card"><div class="card-label">نسبة الوشيكة للحوادث</div><div class="card-val">${analytics.nearMissRatio}x</div></div>
  </div>

  <table>
    <thead>
      <tr>
        <th>المحور</th>
        <th>إجمالي السجلات</th>
        <th>تفاصيل الحالة والمؤشرات</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>مصفوفة المخاطر (5×5)</td>
        <td>${analytics.riskTotal}</td>
        <td>حرج: ${analytics.riskCritical} • مرتفع: ${analytics.riskHigh} • متوسط: ${analytics.riskMedium} • منخفض: ${analytics.riskLow}</td>
      </tr>
      <tr>
        <td>تصاريح العمل (PTW)</td>
        <td>${analytics.ptwTotal}</td>
        <td>معتمدة/سارية: ${analytics.ptwApprovedOrActive} • بانتظار الاعتماد: ${analytics.ptwPending} • موقّعة إلكترونياً: ${analytics.ptwSigned}</td>
      </tr>
      <tr>
        <td>الحوادث والملاحظات الوشيكة</td>
        <td>${incidents.length}</td>
        <td>حوادث: ${analytics.incidentCount} • وشيكة: ${analytics.nearMissCount} • قيد التحقيق: ${analytics.openInvestigations}</td>
      </tr>
      <tr>
        <td>المهام والإجراءات التصحيحية</td>
        <td>${analytics.taskTotal}</td>
        <td>مكتملة: ${analytics.taskCompleted} • نسبة الإنجاز: ${analytics.taskClosureRate}%</td>
      </tr>
    </tbody>
  </table>

  <div class="footer">تم إنشاء هذا التقرير تلقائياً بواسطة نظام My Safety Pro — متوافق مع متطلبات التدقيق والمتابعة الميدانية.</div>
  <script>window.onload = function() { window.print(); };</script>
</body>
</html>`;
  };

  const handlePrintUnifiedReport = () => {
    if (typeof window === 'undefined') return;
    try {
      const reportHtml = buildUnifiedReportHtml();
      const printWin = window.open('', '_blank', 'width=900,height=700');
      if (printWin) {
        printWin.document.open();
        printWin.document.write(reportHtml);
        printWin.document.close();
      }
    } catch {
      window.print();
    }
  };

  const handleDownloadReportHtml = () => {
    if (typeof window === 'undefined') return;
    try {
      const htmlContent = buildUnifiedReportHtml().replace(
        '<script>window.onload = function() { window.print(); };</script>',
        ''
      );
      const blob = new Blob(['\uFEFF' + htmlContent], { type: 'text/html;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      const safeWsSlug = (workspaceName || workspaceId || 'workspace')
        .toLowerCase()
        .replace(/[^a-z0-9\u0600-\u06ff]+/g, '-');
      link.href = url;
      link.setAttribute('download', `hse-executive-report-${safeWsSlug}.html`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch {
      // Ignore file download errors
    }
  };

  const maxRiskBucket = Math.max(
    1,
    analytics.riskCritical,
    analytics.riskHigh,
    analytics.riskMedium,
    analytics.riskLow
  );

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
    >
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col rounded-2xl border border-slate-700 bg-slate-900 p-5 text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
              <BarChart3 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">
                لوحة مؤشرات الأداء والتقرير التنفيذي الموحّد (KPI &amp; PDF)
              </h2>
              <p className="text-xs text-slate-400">
                مساحة العمل: {workspaceName || (workspaceId ? workspaceId : 'Local / All')} • قراءة
                تحليلية فورية لمؤشرات السلامة
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadReportHtml}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-600/70 bg-emerald-950/50 px-3 py-1.5 text-xs font-bold text-emerald-200 hover:bg-emerald-900/60"
            >
              <span>تنزيل التقرير</span>
            </button>

            <button
              type="button"
              onClick={handlePrintUnifiedReport}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-500"
            >
              <Printer className="h-4 w-4" />
              <span>طباعة / تصدير تقرير PDF</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              aria-label="إغلاق لوحة المؤشرات"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Top KPI Cards */}
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-emerald-800/50 bg-emerald-950/25 p-3">
            <div className="flex items-center justify-between text-[11px] text-emerald-300">
              <span>مؤشر الجاهزية العامة</span>
              <TrendingUp className="h-4 w-4 text-emerald-400" />
            </div>
            <div className="mt-1.5 text-2xl font-extrabold text-white">
              {analytics.readinessScore}%
            </div>
            <div className="mt-1 text-[11px] text-slate-400">بناءً على المهام والمخاطر الحرجة</div>
          </div>

          <div className="rounded-xl border border-sky-800/50 bg-sky-950/25 p-3">
            <div className="flex items-center justify-between text-[11px] text-sky-300">
              <span>نسبة إغلاق المهام</span>
              <CheckSquare className="h-4 w-4 text-sky-400" />
            </div>
            <div className="mt-1.5 text-2xl font-extrabold text-white">
              {analytics.taskClosureRate}%
            </div>
            <div className="mt-1 text-[11px] text-slate-400">
              مكتملة: {analytics.taskCompleted} من {analytics.taskTotal}
            </div>
          </div>

          <div className="rounded-xl border border-amber-800/50 bg-amber-950/25 p-3">
            <div className="flex items-center justify-between text-[11px] text-amber-300">
              <span>تصاريح العمل المعتمدة</span>
              <FileCheck2 className="h-4 w-4 text-amber-400" />
            </div>
            <div className="mt-1.5 text-2xl font-extrabold text-white">
              {analytics.ptwApprovedOrActive}
              <span className="text-sm font-normal text-slate-400"> / {analytics.ptwTotal}</span>
            </div>
            <div className="mt-1 text-[11px] text-slate-400">
              موقّعة إلكترونياً: {analytics.ptwSigned}
            </div>
          </div>

          <div className="rounded-xl border border-rose-800/50 bg-rose-950/25 p-3">
            <div className="flex items-center justify-between text-[11px] text-rose-300">
              <span>الحوادث والوشيكة</span>
              <Siren className="h-4 w-4 text-rose-400" />
            </div>
            <div className="mt-1.5 text-2xl font-extrabold text-white">
              {incidents.length}
            </div>
            <div className="mt-1 text-[11px] text-slate-400">
              حوادث: {analytics.incidentCount} • وشيكة: {analytics.nearMissCount}
            </div>
          </div>
        </div>

        {/* Visual Charts Grid */}
        <div className="mt-4 grid flex-1 grid-cols-1 gap-4 overflow-y-auto pr-1 lg:grid-cols-2">
          {/* Risk Distribution Chart */}
          <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-4">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold text-white">
                <ShieldAlert className="h-4 w-4 text-rose-400" />
                <span>توزيع المخاطر حسب مستوى الخطورة (5×5)</span>
              </div>
              <span className="text-[11px] text-slate-400">الإجمالي: {analytics.riskTotal}</span>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <div className="mb-1 flex justify-between text-[11px]">
                  <span className="font-semibold text-rose-300">حرج (Critical 15–25)</span>
                  <span className="font-bold text-white">{analytics.riskCritical}</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-rose-500 transition-all"
                    style={{ width: `${Math.round((analytics.riskCritical / maxRiskBucket) * 100)}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="mb-1 flex justify-between text-[11px]">
                  <span className="font-semibold text-orange-300">مرتفع (High 10–14)</span>
                  <span className="font-bold text-white">{analytics.riskHigh}</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-orange-500 transition-all"
                    style={{ width: `${Math.round((analytics.riskHigh / maxRiskBucket) * 100)}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="mb-1 flex justify-between text-[11px]">
                  <span className="font-semibold text-amber-300">متوسط (Medium 5–9)</span>
                  <span className="font-bold text-white">{analytics.riskMedium}</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-amber-400 transition-all"
                    style={{ width: `${Math.round((analytics.riskMedium / maxRiskBucket) * 100)}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="mb-1 flex justify-between text-[11px]">
                  <span className="font-semibold text-emerald-300">منخفض (Low 1–4)</span>
                  <span className="font-bold text-white">{analytics.riskLow}</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all"
                    style={{ width: `${Math.round((analytics.riskLow / maxRiskBucket) * 100)}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Operational Compliance & Near-Miss Ratio */}
          <div className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-950/60 p-4">
            <div>
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-bold text-white">
                  <BarChart3 className="h-4 w-4 text-sky-400" />
                  <span>مؤشرات الالتزام والوقاية الاستباقية</span>
                </div>
                <span className="rounded-full bg-sky-500/15 px-2.5 py-0.5 text-[10px] font-bold text-sky-300">
                  Near-Miss Ratio: {analytics.nearMissRatio}x
                </span>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/80 px-3 py-2">
                  <span className="text-slate-300">تصاريح عمل بانتظار الاعتماد</span>
                  <span className="font-bold text-amber-300">{analytics.ptwPending}</span>
                </div>
                <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/80 px-3 py-2">
                  <span className="text-slate-300">تصاريح موقّعة إلكترونياً</span>
                  <span className="font-bold text-emerald-300">{analytics.ptwSigned}</span>
                </div>
                <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/80 px-3 py-2">
                  <span className="text-slate-300">بلاغات حوادث / وشيكة قيد التحقيق</span>
                  <span className="font-bold text-rose-300">{analytics.openInvestigations}</span>
                </div>
              </div>
            </div>

            <div className="mt-3 rounded-xl border border-emerald-800/40 bg-emerald-950/20 p-2.5 text-[11px] text-emerald-200">
              اضغط على زر <strong className="text-white">«طباعة / تصدير تقرير PDF»</strong> بالأعلى
              لفتح نسخة جاهزة للطباعة أو الحفظ كملف PDF لمساحة العمل الحالية.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}