'use client';

import { downloadCsvFile } from '../lib/export-reports';
import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Grid,
  AlertTriangle,
  Plus,
  Trash2,
  ArrowRightCircle,
  ShieldAlert,
  Download,
} from 'lucide-react';
import type { SafetyTask, TaskPriority } from './TasksBoardModal';

/**
 * Represents a single assessed risk entry inside the 5x5 Risk Matrix.
 */
export interface RiskItem {
  id: string;
  workspaceId: string;
  hazardTitle: string;
  zoneOrArea: string;
  controls: string;
  likelihood: number; // 1..5
  severity: number;   // 1..5
  createdAt: string;
}

interface InteractiveRiskMatrixModalProps {
  isOpen: boolean;
  onClose: () => void;
  workspaceId?: string | null;
  workspaceName?: string;
  defaultAssigneeEmail?: string;
}

type RiskLevelKey = 'Low' | 'Medium' | 'High' | 'Critical';

/**
 * Computes risk classification and visual styling based on score (1..25).
 */
function getRiskLevel(score: number): {
  level: RiskLevelKey;
  labelAr: string;
  badgeClass: string;
  cellClass: string;
  actionHint: string;
} {
  if (score >= 15) {
    return {
      level: 'Critical',
      labelAr: '??? (Critical)',
      badgeClass: 'bg-rose-500/20 text-rose-300 border border-rose-500/40',
      cellClass: 'bg-rose-600/80 hover:bg-rose-500 text-white border-rose-400/50',
      actionHint: '????? ????? ????? ??? ????? ??????? ??????? ??? ????.',
    };
  }
  if (score >= 10) {
    return {
      level: 'High',
      labelAr: '????? (High)',
      badgeClass: 'bg-orange-500/20 text-orange-300 border border-orange-500/40',
      cellClass: 'bg-orange-500/80 hover:bg-orange-400 text-slate-950 font-bold border-orange-300/60',
      actionHint: '????? ?????? ???? ?????? ?????? ????? ????? ??? ?????.',
    };
  }
  if (score >= 5) {
    return {
      level: 'Medium',
      labelAr: '????? (Medium)',
      badgeClass: 'bg-amber-500/20 text-amber-300 border border-amber-500/40',
      cellClass: 'bg-amber-400/85 hover:bg-amber-300 text-slate-950 font-semibold border-amber-200/60',
      actionHint: '????? ??????? ???? ?????? ??????.',
    };
  }
  return {
    level: 'Low',
    labelAr: '????? (Low)',
    badgeClass: 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40',
    cellClass: 'bg-emerald-500/75 hover:bg-emerald-400 text-slate-950 font-semibold border-emerald-300/50',
    actionHint: '????? ?? ?????? ???????.',
  };
}

function getRiskStorageKey(workspaceId?: string | null): string {
  return workspaceId ? `mysafety_risks_${workspaceId}` : 'mysafety_risks_local';
}

function getTasksStorageKey(workspaceId?: string | null): string {
  return workspaceId ? `mysafety_tasks_${workspaceId}` : 'mysafety_tasks_local';
}

/**
 * Safely reads stored risk items from localStorage for the active workspace.
 */
function readStoredRisks(workspaceId?: string | null): RiskItem[] {
  if (typeof window === 'undefined') return [];
  const key = getRiskStorageKey(workspaceId);
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as RiskItem[]) : [];
  } catch {
    return [];
  }
}

/**
 * Safely persists risk items to localStorage for the active workspace.
 */
function writeStoredRisks(workspaceId: string | null | undefined, items: RiskItem[]): void {
  if (typeof window === 'undefined') return;
  const key = getRiskStorageKey(workspaceId);
  try {
    window.localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // Ignore storage quota issues
  }
}

const LIKELIHOOD_LABELS: Record<number, string> = {
  1: '1 - ????',
  2: '2 - ??? ?????',
  3: '3 - ?????',
  4: '4 - ????',
  5: '5 - ??? ????',
};

const SEVERITY_LABELS: Record<number, string> = {
  1: '1 - ????',
  2: '2 - ????',
  3: '3 - ?????',
  4: '4 - ????',
  5: '5 - ?????',
};

/**
 * Interactive 5x5 Risk Matrix modal allowing users to select likelihood x severity,
 * record hazards, and convert any risk directly into a safety task.
 */
function createExcelCompatibleCsvBlob(lines: string[]): Blob {
  const tsvText = lines.join('\r\n');
  const buffer = new ArrayBuffer(2 + tsvText.length * 2);
  const view = new DataView(buffer);
  view.setUint8(0, 0xff);
  view.setUint8(1, 0xfe);
  for (let i = 0; i < tsvText.length; i++) {
    view.setUint16(2 + i * 2, tsvText.charCodeAt(i), true);
  }
  return new Blob([buffer], { type: 'text/csv;charset=utf-16le;' });
}

export default function InteractiveRiskMatrixModal({
  isOpen,
  onClose,
  workspaceId,
  workspaceName,
  defaultAssigneeEmail,
}: InteractiveRiskMatrixModalProps) {
  const [risks, setRisks] = useState<RiskItem[]>([]);
  const [likelihood, setLikelihood] = useState<number>(3);
  const [severity, setSeverity] = useState<number>(3);
  const [hazardTitle, setHazardTitle] = useState<string>('');
  const [zoneOrArea, setZoneOrArea] = useState<string>('');
  const [controls, setControls] = useState<string>('');
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setRisks(readStoredRisks(workspaceId));
    setFeedbackMessage(null);
  }, [isOpen, workspaceId]);

  const currentScore = likelihood * severity;
  const currentRiskMeta = useMemo(() => getRiskLevel(currentScore), [currentScore]);

  const summaryCounts = useMemo(() => {
    let critical = 0;
    let high = 0;
    let medium = 0;
    let low = 0;

    for (const r of risks) {
      const s = r.likelihood * r.severity;
      const lvl = getRiskLevel(s).level;
      if (lvl === 'Critical') critical++;
      else if (lvl === 'High') high++;
      else if (lvl === 'Medium') medium++;
      else low++;
    }

    return { total: risks.length, critical, high, medium, low };
  }, [risks]);

  if (!isOpen) return null;

  const handleAddRisk = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = hazardTitle.trim();
    if (!cleanTitle) {
      setFeedbackMessage('???? ????? ??? ????? ?????.');
      return;
    }

    try {
      const effectiveWs = workspaceId || 'local';
      const newItem: RiskItem = {
        id: 'risk-' + Date.now(),
        workspaceId: effectiveWs,
        hazardTitle: cleanTitle,
        zoneOrArea: zoneOrArea.trim() || '??? / ??? ????',
        controls: controls.trim() || '????? ????? ??????? ???????? ?????? ??????? ???????.',
        likelihood,
        severity,
        createdAt: new Date().toISOString(),
      };

      const nextList = [newItem, ...risks];
      setRisks(nextList);
      writeStoredRisks(workspaceId, nextList);

      setHazardTitle('');
      setZoneOrArea('');
      setControls('');
      setFeedbackMessage(
        `?? ??? ????? ????? (${likelihood * severity}) ?????? ${currentRiskMeta.labelAr}.`
      );
    } catch {
      setFeedbackMessage('??? ??? ????? ??? ??? ?????.');
    }
  };

  const handleDeleteRisk = (riskId: string) => {
    try {
      const nextList = risks.filter((item) => item.id !== riskId);
      setRisks(nextList);
      writeStoredRisks(workspaceId, nextList);
      setFeedbackMessage('?? ??? ??? ?????.');
    } catch {
      setFeedbackMessage('???? ??? ??? ?????.');
    }
  };

  /**
   * Exports all recorded risks for the active workspace into a UTF-8 CSV file
   * compatible with Microsoft Excel.
   */
  const handleExportRisksCsv = () => {
    try {
      if (risks.length === 0) {
        setFeedbackMessage('?? ???? ????? ????? ???????? ??? ??? CSV.');
        return;
      }

            const escapeCsvCell = (val: unknown) => {
        const str = String(val ?? '').replace(/"/g, '""');
        return `"${str}"`;
      };

      const headers = [
        'ID',
        'Workspace',
        'Hazard Title',
        'Zone / Area',
        'Likelihood (1-5)',
        'Severity (1-5)',
        'Risk Score',
        'Risk Level',
        'Controls',
        'Created At',
      ];

      const rows = risks.map((item) => {
      const score = item.likelihood * item.severity;
      const level = getRiskLevel(score).level;
      return [
        escapeCsvCell(item.id),
        escapeCsvCell(workspaceName || item.workspaceId || 'local'),
        escapeCsvCell(item.hazardTitle),
        escapeCsvCell(item.zoneOrArea),
        escapeCsvCell(item.likelihood),
        escapeCsvCell(item.severity),
        escapeCsvCell(score),
        escapeCsvCell(level),
        escapeCsvCell(item.controls),
        escapeCsvCell(item.createdAt),
      ];
    });
    const safeWsSlug = (workspaceName || workspaceId || 'workspace')
      .toLowerCase()
      .replace(/[^a-z0-9\u0600-\u06ff]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'workspace';
    downloadCsvFile(`risk-matrix-${safeWsSlug}.csv`, headers, rows);
    setFeedbackMessage('Exported ' + risks.length + ' risk items to CSV.');
  } catch {
    setFeedbackMessage('Could not export CSV file.');
  }
};
const handleConvertToTask = (risk: RiskItem) => {
    if (typeof window === 'undefined') return;
    try {
      const score = risk.likelihood * risk.severity;
      const priority: TaskPriority = getRiskLevel(score).level;
      const effectiveWs = workspaceId || 'local';
      const tasksKey = getTasksStorageKey(workspaceId);

      const newTask: SafetyTask = {
        id: 'task-from-risk-' + Date.now(),
        workspaceId: effectiveWs,
        title: `[Risk ${score}] ${risk.hazardTitle} (${risk.zoneOrArea})`,
        assigneeEmail: defaultAssigneeEmail || undefined,
        priority,
        status: 'Pending',
        proofNote: `Control measures: ${risk.controls}`,
        createdAt: new Date().toISOString(),
      };

      const raw = window.localStorage.getItem(tasksKey);
      const existing: SafetyTask[] = raw ? JSON.parse(raw) : [];
      const updated = Array.isArray(existing) ? [newTask, ...existing] : [newTask];
      window.localStorage.setItem(tasksKey, JSON.stringify(updated));
      setFeedbackMessage(
        `?? ????? ????? ??? ???? ????? ??????? (${priority}) ???? ???? ??????.`
      );
    } catch {
      setFeedbackMessage('???? ????? ????? ??? ???? ?? ??????? ??????.');
    }
  };

  // Order severity rows from 5 (top) down to 1 (bottom) and likelihood columns 1..5
  const severityRows = [5, 4, 3, 2, 1];
  const likelihoodCols = [1, 2, 3, 4, 5];

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
    >
      <div className="flex max-h-[92vh] w-full max-w-6xl flex-col rounded-2xl border border-slate-700 bg-slate-900 p-5 text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400">
              <Grid className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">
                ?????? ????? ??????? ????????? (5 × 5)
              </h2>
              <p className="text-xs text-slate-400">
                ????? ?????: {workspaceName || (workspaceId ? workspaceId : 'Local / All')} • ????
                ??????? = ?????????? × ????? (1 ??? 25)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            aria-label="????? ?????? ???????"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Summary Counters */}
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5">
            <div className="text-[11px] text-slate-400">?????? ???????</div>
            <div className="mt-1 text-xl font-bold text-white">{summaryCounts.total}</div>
          </div>
          <div className="rounded-xl border border-rose-900/50 bg-rose-950/20 p-2.5">
            <div className="text-[11px] text-rose-300">??? (15–25)</div>
            <div className="mt-1 text-xl font-bold text-rose-400">{summaryCounts.critical}</div>
          </div>
          <div className="rounded-xl border border-orange-900/50 bg-orange-950/20 p-2.5">
            <div className="text-[11px] text-orange-300">????? (10–14)</div>
            <div className="mt-1 text-xl font-bold text-orange-400">{summaryCounts.high}</div>
          </div>
          <div className="rounded-xl border border-amber-900/50 bg-amber-950/20 p-2.5">
            <div className="text-[11px] text-amber-300">????? (5–9)</div>
            <div className="mt-1 text-xl font-bold text-amber-300">{summaryCounts.medium}</div>
          </div>
          <div className="rounded-xl border border-emerald-900/50 bg-emerald-950/20 p-2.5">
            <div className="text-[11px] text-emerald-300">????? (1–4)</div>
            <div className="mt-1 text-xl font-bold text-emerald-400">{summaryCounts.low}</div>
          </div>
        </div>

        {/* Main Content: 5x5 Matrix + Risk Form */}
        <div className="mt-4 grid flex-1 grid-cols-1 gap-4 overflow-y-auto pr-1 lg:grid-cols-12">
          {/* 5x5 Interactive Grid */}
          <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-3.5 lg:col-span-7">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-white">
                <ShieldAlert className="h-4 w-4 text-amber-400" />
                <span>???? ??? ?? ???? ?????? (?????????? × ?????)</span>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-400">???????? ??????:</span>
                <span
                  className={`rounded-lg px-2.5 py-0.5 font-bold ${currentRiskMeta.badgeClass}`}
                >
                  {currentScore} — {currentRiskMeta.labelAr}
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <div className="min-w-[440px]">
                {/* Matrix Header Row: Likelihood 1..5 */}
                <div className="grid grid-cols-6 gap-1.5 text-center text-[11px]">
                  <div className="flex items-center justify-center rounded-lg bg-slate-900 p-1.5 font-semibold text-slate-300">
                    ????? \ ??????????
                  </div>
                  {likelihoodCols.map((lCol) => (
                    <div
                      key={lCol}
                      className="rounded-lg border border-slate-800 bg-slate-900/90 p-1.5 font-semibold text-sky-300"
                    >
                      {LIKELIHOOD_LABELS[lCol]}
                    </div>
                  ))}
                </div>

                {/* Matrix Rows: Severity 5..1 */}
                <div className="mt-1.5 space-y-1.5">
                  {severityRows.map((sRow) => (
                    <div key={sRow} className="grid grid-cols-6 gap-1.5">
                      <div className="flex items-center justify-center rounded-lg border border-slate-800 bg-slate-900/90 p-1.5 text-center text-[11px] font-semibold text-amber-300">
                        {SEVERITY_LABELS[sRow]}
                      </div>

                      {likelihoodCols.map((lCol) => {
                        const cellScore = lCol * sRow;
                        const cellMeta = getRiskLevel(cellScore);
                        const isSelected = likelihood === lCol && severity === sRow;
                        const matchingRisksCount = risks.filter(
                          (r) => r.likelihood === lCol && r.severity === sRow
                        ).length;

                        return (
                          <button
                            key={`${sRow}-${lCol}`}
                            type="button"
                            onClick={() => {
                              setLikelihood(lCol);
                              setSeverity(sRow);
                            }}
                            className={`relative flex h-14 flex-col items-center justify-center rounded-xl border transition ${
                              cellMeta.cellClass
                            } ${
                              isSelected
                                ? 'scale-[1.02] ring-2 ring-white ring-offset-2 ring-offset-slate-950'
                                : 'opacity-90'
                            }`}
                          >
                            <span className="text-sm font-extrabold">{cellScore}</span>
                            <span className="text-[10px] opacity-90">{cellMeta.level}</span>
                            {matchingRisksCount > 0 && (
                              <span className="absolute left-1.5 top-1 rounded-full bg-slate-950/80 px-1.5 py-0.5 text-[9px] font-bold text-white">
                                {matchingRisksCount}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-3 rounded-xl border border-slate-800 bg-slate-900/80 p-2.5 text-xs text-slate-300">
              <span className="font-semibold text-amber-300">??????? ?????? ??: </span>
              <span>{currentRiskMeta.actionHint}</span>
            </div>
          </div>

          {/* Add New Risk Form + Saved Risks List */}
          <div className="flex flex-col gap-3 lg:col-span-5">
            <form
              onSubmit={handleAddRisk}
              className="space-y-2.5 rounded-2xl border border-slate-800 bg-slate-950/60 p-3.5"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-white">????? ???? ??? ????</h3>
                <span
                  className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${currentRiskMeta.badgeClass}`}
                >
                  ???????: {currentScore}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] text-slate-400">?????????? (1–5)</label>
                  <select
                    value={likelihood}
                    onChange={(e) = id="field_115" name="field_115"> setLikelihood(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white focus:border-emerald-500 focus:outline-none"
                  >
                    {likelihoodCols.map((n) => (
                      <option key={n} value={n}>
                        {LIKELIHOOD_LABELS[n]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] text-slate-400">????? / ????? (1–5)</label>
                  <select
                    value={severity}
                    onChange={(e) = id="field_116" name="field_116"> setSeverity(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white focus:border-emerald-500 focus:outline-none"
                  >
                    {[1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>
                        {SEVERITY_LABELS[n]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] text-slate-400">??? ????? / ??????</label>
                <input
                  type="text"
                  value={hazardTitle}
                  onChange={(e) = id="field_117" name="field_117"> setHazardTitle(e.target.value)}
                  placeholder="????: ????? ??? ?????? ???? ????? ?????"
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] text-slate-400">??????? ?? ?????</label>
                <input
                  type="text"
                  value={zoneOrArea}
                  onChange={(e) = id="field_118" name="field_118"> setZoneOrArea(e.target.value)}
                  placeholder="????: ???????? ??????? / ?????"
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] text-slate-400">
                  ??????? ???????? ????????
                </label>
                <input
                  type="text"
                  value={controls}
                  onChange={(e) = id="field_119" name="field_119"> setControls(e.target.value)}
                  placeholder="????: ???? ???? ?????? ????? ???? ????? ???"
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                <Plus className="h-4 w-4" />
                <span>??? ????? ?? ????????</span>
              </button>
            </form>

            {feedbackMessage && (
              <div className="rounded-xl border border-emerald-800/60 bg-emerald-950/30 px-3 py-2 text-xs text-emerald-300">
                {feedbackMessage}
              </div>
            )}

            {/* Saved Risks List */}
            <div className="flex-1 space-y-2 rounded-2xl border border-slate-800 bg-slate-950/60 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-200">
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
                  <span>??????? ??????? ({risks.length})</span>
                </div>

                <button
                  type="button"
                  onClick={handleExportRisksCsv}
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-700/60 bg-emerald-950/40 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-900/50"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>????? CSV</span>
                </button>
              </div>

              {risks.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-400">
                  ?? ??? ????? ????? ???. ???? ?????? ???????? ???? ??? ???? ???.
                </div>
              ) : (
                <div className="max-h-56 space-y-2 overflow-y-auto pr-0.5">
                  {risks.map((item) => {
                    const score = item.likelihood * item.severity;
                    const meta = getRiskLevel(score);
                    return (
                      <div
                        key={item.id}
                        className="rounded-xl border border-slate-800 bg-slate-900/90 p-2.5 text-xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-bold text-white">{item.hazardTitle}</div>
                            <div className="mt-0.5 text-[11px] text-slate-400">
                              ???????: <span className="text-sky-300">{item.zoneOrArea}</span> •
                              ?????????? {item.likelihood} × ????? {item.severity}
                            </div>
                          </div>
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${meta.badgeClass}`}
                          >
                            {score} • {meta.level}
                          </span>
                        </div>

                        <div className="mt-1.5 text-[11px] text-emerald-300/90">
                          ???????: {item.controls}
                        </div>

                        <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-800/80 pt-1.5">
                          <button
                            type="button"
                            onClick={() => handleConvertToTask(item)}
                            className="flex items-center gap-1 rounded-lg bg-sky-600/20 px-2.5 py-1 text-[11px] font-semibold text-sky-300 hover:bg-sky-600/30"
                          >
                            <ArrowRightCircle className="h-3.5 w-3.5" />
                            <span>????? ??? ????</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDeleteRisk(item.id)}
                            className="flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-rose-300 hover:bg-rose-950/50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>???</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}






