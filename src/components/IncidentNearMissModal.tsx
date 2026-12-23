'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Siren,
  Plus,
  Trash2,
  ArrowRightCircle,
  SearchCheck,
  AlertOctagon,
  ShieldAlert,
  Download,
} from 'lucide-react';
import type { SafetyTask, TaskPriority } from './TasksBoardModal';

export type SafetyEventKind = 'Incident' | 'Near-Miss';
export type EventSeverityLevel = 'Minor' | 'Moderate' | 'Major' | 'Critical';
export type EventInvestigationStatus = 'Open' | 'Under Investigation' | 'Closed';

export interface IncidentNearMissItem {
  id: string;
  workspaceId: string;
  eventNumber: string;
  kind: SafetyEventKind;
  title: string;
  location: string;
  reportedBy: string;
  occurredAt: string;
  severity: EventSeverityLevel;
  rootCause: string;
  correctiveAction: string;
  status: EventInvestigationStatus;
  createdAt: string;
}

interface IncidentNearMissModalProps {
  isOpen: boolean;
  onClose: () => void;
  workspaceId?: string | null;
  workspaceName?: string;
  defaultAssigneeEmail?: string;
}

const EVENT_SEVERITIES: {
  value: EventSeverityLevel;
  labelAr: string;
  taskPriority: TaskPriority;
}[] = [
  { value: 'Minor', labelAr: '???? (Minor)', taskPriority: 'Low' },
  { value: 'Moderate', labelAr: '????? (Moderate)', taskPriority: 'Medium' },
  { value: 'Major', labelAr: '???? (Major)', taskPriority: 'High' },
  { value: 'Critical', labelAr: '??? (Critical)', taskPriority: 'Critical' },
];

const INVESTIGATION_STATUSES: EventInvestigationStatus[] = [
  'Open',
  'Under Investigation',
  'Closed',
];

function getIncidentsStorageKey(workspaceId?: string | null): string {
  return workspaceId
    ? `mysafety_incidents_${workspaceId}`
    : 'mysafety_incidents_local';
}

function getTasksStorageKey(workspaceId?: string | null): string {
  return workspaceId ? `mysafety_tasks_${workspaceId}` : 'mysafety_tasks_local';
}

function readStoredIncidents(workspaceId?: string | null): IncidentNearMissItem[] {
  if (typeof window === 'undefined') return [];
  const key = getIncidentsStorageKey(workspaceId);
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as IncidentNearMissItem[]) : [];
  } catch {
    return [];
  }
}

function writeStoredIncidents(
  workspaceId: string | null | undefined,
  items: IncidentNearMissItem[]
): void {
  if (typeof window === 'undefined') return;
  const key = getIncidentsStorageKey(workspaceId);
  try {
    window.localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

function getSeverityBadgeClass(severity: EventSeverityLevel): string {
  switch (severity) {
    case 'Critical':
      return 'bg-rose-500/20 text-rose-300 border border-rose-500/40';
    case 'Major':
      return 'bg-orange-500/20 text-orange-300 border border-orange-500/40';
    case 'Moderate':
      return 'bg-amber-500/20 text-amber-300 border border-amber-500/40';
    default:
      return 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40';
  }
}

function getStatusBadgeClass(status: EventInvestigationStatus): string {
  switch (status) {
    case 'Closed':
      return 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40';
    case 'Under Investigation':
      return 'bg-sky-500/20 text-sky-300 border border-sky-500/40';
    default:
      return 'bg-amber-500/20 text-amber-300 border border-amber-500/40';
  }
}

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
import { downloadCsvFile } from '../lib/export-reports';

export default function IncidentNearMissModal({
  isOpen,
  onClose,
  workspaceId,
  workspaceName,
  defaultAssigneeEmail,
}: IncidentNearMissModalProps) {
  const [items, setItems] = useState<IncidentNearMissItem[]>([]);
  const [kindFilter, setKindFilter] = useState<'ALL' | SafetyEventKind>('ALL');
  const [kind, setKind] = useState<SafetyEventKind>('Near-Miss');
  const [severity, setSeverity] = useState<EventSeverityLevel>('Moderate');
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [reportedBy, setReportedBy] = useState('');
  const [occurredAt, setOccurredAt] = useState('');
  const [rootCause, setRootCause] = useState('');
  const [correctiveAction, setCorrectiveAction] = useState('');
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setItems(readStoredIncidents(workspaceId));
    setFeedbackMessage(null);
    if (!reportedBy && defaultAssigneeEmail) {
      setReportedBy(defaultAssigneeEmail);
    }
  }, [isOpen, workspaceId, defaultAssigneeEmail, reportedBy]);

  const stats = useMemo(() => {
    const total = items.length;
    const incidents = items.filter((i) => i.kind === 'Incident').length;
    const nearMisses = items.filter((i) => i.kind === 'Near-Miss').length;
    const openOrInvestigating = items.filter((i) => i.status !== 'Closed').length;
    return { total, incidents, nearMisses, openOrInvestigating };
  }, [items]);

  const filteredItems = useMemo(() => {
    if (kindFilter === 'ALL') return items;
    return items.filter((i) => i.kind === kindFilter);
  }, [items, kindFilter]);

  if (!isOpen) return null;

  const handleAddEntry = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setFeedbackMessage('???? ????? ??? ????? ?????? ?? ???????? ???????.');
      return;
    }

    try {
      const effectiveWs = workspaceId || 'local';
      const prefix = kind === 'Incident' ? 'INC' : 'NM';
      const randomNum = String(Math.floor(1000 + Math.random() * 9000));

      const newEntry: IncidentNearMissItem = {
        id: 'ev-' + Date.now(),
        workspaceId: effectiveWs,
        eventNumber: `${prefix}-${randomNum}`,
        kind,
        title: cleanTitle,
        location: location.trim() || '???? ?????',
        reportedBy: reportedBy.trim() || defaultAssigneeEmail || '????? ???????',
        occurredAt: occurredAt || new Date().toISOString().slice(0, 16),
        severity,
        rootCause:
          rootCause.trim() ||
          '??? ?? ???????? ???????? ??????? ?? ???? ???? ????? ????.',
        correctiveAction:
          correctiveAction.trim() ||
          '????? ??????? ????? ???????? ?????? ??????? ??? ???????.',
        status: 'Open',
        createdAt: new Date().toISOString(),
      };

      const nextList = [newEntry, ...items];
      setItems(nextList);
      writeStoredIncidents(workspaceId, nextList);

      setTitle('');
      setLocation('');
      setRootCause('');
      setCorrectiveAction('');
      setFeedbackMessage(`?? ????? ?????? ??? (${newEntry.eventNumber}) ?????.`);
    } catch {
      setFeedbackMessage('??? ??? ????? ??? ??? ?????? / ???????.');
    }
  };

  const handleStatusChange = (id: string, nextStatus: EventInvestigationStatus) => {
    try {
      const nextList = items.map((item) =>
        item.id === id ? { ...item, status: nextStatus } : item
    );
      setItems(nextList);
      writeStoredIncidents(workspaceId, nextList);
      setFeedbackMessage(`?? ????? ???? ?????? ??? (${nextStatus}).`);
    } catch {
      setFeedbackMessage('???? ????? ???? ??????.');
    }
  };

  const handleDeleteEntry = (id: string) => {
    try {
      const nextList = items.filter((item) => item.id !== id);
      setItems(nextList);
      writeStoredIncidents(workspaceId, nextList);
      setFeedbackMessage('?? ??? ?????.');
    } catch {
      setFeedbackMessage('???? ??? ?????.');
    }
  };

  /**
   * Exports all recorded incidents and near-misses into a UTF-8 CSV file.
   */
  const handleExportIncidentsCsv = () => {
    try {
      if (items.length === 0) {
        setFeedbackMessage('?? ???? ?????? ????? ???????? ??? ??? CSV.');
        return;
      }

            const escapeCsvCell = (val: unknown) => {
        const str = String(val ?? '').replace(/"/g, '""');
        return `"${str}"`;
      };

      const headers = [
        'Event Number',
        'Workspace',
        'Type',
        'Title',
        'Location',
        'Reported By',
        'Occurred At',
        'Severity',
        'Status',
        'Root Cause',
        'Corrective Action',
      ];

      const rows = items.map((entry) => [
      entry.id,
      entry.title,
      entry.reportedBy,
      entry.occurredAt || '',
      entry.severity,
      entry.status,
      entry.rootCause,
      entry.correctiveAction,
    ]);
    const safeWsSlug = (workspaceName || workspaceId || 'workspace')
      .toLowerCase()
      .replace(/[^a-z0-9\u0600-\u06ff]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'workspace';
    downloadCsvFile(`incidents-nearmiss-${safeWsSlug}.csv`, headers, rows);
    setFeedbackMessage(`?? ????? (${items.length}) ???? ??? ??? CSV ?????.`);
    } catch {
      setFeedbackMessage('??? ??? ????? ????? ??? ??????? ????????.');
    }
  };

  const handleConvertToTask = (entry: IncidentNearMissItem) => {
    if (typeof window === 'undefined') return;
    try {
      const sevMeta = EVENT_SEVERITIES.find((s) => s.value === entry.severity);
      const priority: TaskPriority = sevMeta ? sevMeta.taskPriority : 'Medium';
      const effectiveWs = workspaceId || 'local';
      const tasksKey = getTasksStorageKey(workspaceId);

      const newTask: SafetyTask = {
        id: 'task-from-ev-' + Date.now(),
        workspaceId: effectiveWs,
        title: `[${entry.eventNumber} • ${entry.kind}] ${entry.correctiveAction} (${entry.location})`,
        assigneeEmail: entry.reportedBy || defaultAssigneeEmail || undefined,
        priority,
        status: 'Pending',
        proofNote: `Event: ${entry.title} | Root Cause: ${entry.rootCause}`,
        createdAt: new Date().toISOString(),
      };

      const raw = window.localStorage.getItem(tasksKey);
      const existing: SafetyTask[] = raw ? JSON.parse(raw) : [];
      const updated = Array.isArray(existing) ? [newTask, ...existing] : [newTask];
      window.localStorage.setItem(tasksKey, JSON.stringify(updated));
    setFeedbackMessage('Task created for ' + entry.eventNumber + ' (' + priority + ').');
  } catch {
    setFeedbackMessage('Could not create follow-up task.');
  }
}
return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
    >
      <div className="flex max-h-[92vh] w-full max-w-6xl flex-col rounded-2xl border border-slate-700 bg-slate-900 p-5 text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400">
              <Siren className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">
                ??? ??????? ?????????? ??????? (Incident &amp; Near-Miss)
              </h2>
              <p className="text-xs text-slate-400">
                ????? ?????: {workspaceName || (workspaceId ? workspaceId : 'Local / All')} • ???
                ??????? ???????? ?????? ????? ?????? ?????????? ?????????
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            aria-label="????? ??? ??????? ????????"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5">
            <div className="text-[11px] text-slate-400">?????? ????????</div>
            <div className="mt-1 text-xl font-bold text-white">{stats.total}</div>
          </div>
          <div className="rounded-xl border border-rose-900/50 bg-rose-950/20 p-2.5">
            <div className="text-[11px] text-rose-300">????? (Incidents)</div>
            <div className="mt-1 text-xl font-bold text-rose-400">{stats.incidents}</div>
          </div>
          <div className="rounded-xl border border-amber-900/50 bg-amber-950/20 p-2.5">
            <div className="text-[11px] text-amber-300">????? ?????? (Near-Miss)</div>
            <div className="mt-1 text-xl font-bold text-amber-300">{stats.nearMisses}</div>
          </div>
          <div className="rounded-xl border border-sky-900/50 bg-sky-950/20 p-2.5">
            <div className="text-[11px] text-sky-300">??? ???????? / ???????</div>
            <div className="mt-1 text-xl font-bold text-sky-300">{stats.openOrInvestigating}</div>
          </div>
        </div>

        <div className="mt-4 grid flex-1 grid-cols-1 gap-4 overflow-y-auto pr-1 lg:grid-cols-12">
          <form
            onSubmit={handleAddEntry}
            className="space-y-2.5 rounded-2xl border border-slate-800 bg-slate-950/60 p-3.5 lg:col-span-5"
          >
            <div className="flex items-center gap-1.5 text-xs font-bold text-white">
              <AlertOctagon className="h-4 w-4 text-rose-400" />
              <span>????? ???? ?? ?????? ?????</span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">??? ??????</label>
                <select
                  value={kind}
                  onChange={(e) = id="field_105" name="field_105"> setKind(e.target.value as SafetyEventKind)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white focus:border-emerald-500 focus:outline-none"
                >
                  <option value="Near-Miss">?????? ????? (Near-Miss)</option>
                  <option value="Incident">???? (Incident)</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] text-slate-400">???? ???????</label>
                <select
                  value={severity}
                  onChange={(e) = id="field_106" name="field_106"> setSeverity(e.target.value as EventSeverityLevel)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white focus:border-emerald-500 focus:outline-none"
                >
                  {EVENT_SEVERITIES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.labelAr}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-slate-400">??? ?????? ?? ???????</label>
              <input
                type="text"
                value={title}
                onChange={(e) = id="field_107" name="field_107"> setTitle(e.target.value)}
                placeholder="????: ???? ???? ????? ?? ????? ??? ??????"
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">??????</label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) = id="field_108" name="field_108"> setLocation(e.target.value)}
                  placeholder="????: ??????? ?????????"
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] text-slate-400">??? ??????</label>
                <input
                  type="datetime-local"
                  value={occurredAt}
                  onChange={(e) = id="field_109" name="field_109"> setOccurredAt(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-slate-400">???????? / ???????</label>
              <input
                type="text"
                value={reportedBy}
                onChange={(e) = id="field_110" name="field_110"> setReportedBy(e.target.value)}
                placeholder="????? ?? ?????? ??????????"
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-slate-400">
                ????? ?????? (Root Cause Analysis)
              </label>
              <input
                type="text"
                value={rootCause}
                onChange={(e) = id="field_111" name="field_111"> setRootCause(e.target.value)}
                placeholder="????: ??? ????? ????? ??????? ??? ??????"
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-slate-400">
                ??????? ???????? ??????? (Corrective Action)
              </label>
              <input
                type="text"
                value={correctiveAction}
                onChange={(e) = id="field_112" name="field_112"> setCorrectiveAction(e.target.value)}
                placeholder="????: ??????? ????? ????? ??????? ?????? ????"
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
            >
              <Plus className="h-4 w-4" />
              <span>??? ?????? ?? ?????</span>
            </button>
          </form>

          <div className="flex flex-col gap-3 rounded-2xl border border-slate-800 bg-slate-950/60 p-3.5 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                <SearchCheck className="h-4 w-4 text-emerald-400" />
                <span>??????? ??????? ({filteredItems.length})</span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportIncidentsCsv}
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-700/60 bg-emerald-950/40 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-900/50"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>????? CSV</span>
                </button>

                <select
                  value={kindFilter}
                  onChange={(e) = id="field_113" name="field_113"> setKindFilter(e.target.value as 'ALL' | SafetyEventKind)}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
                >
                  <option value="ALL">???? ???????? ({items.length})</option>
                  <option value="Incident">????? ??? ({stats.incidents})</option>
                  <option value="Near-Miss">????? ?????? ??? ({stats.nearMisses})</option>
                </select>
              </div>
            </div>

            {feedbackMessage && (
              <div className="rounded-xl border border-emerald-800/60 bg-emerald-950/30 px-3 py-2 text-xs text-emerald-300">
                {feedbackMessage}
              </div>
            )}

            {filteredItems.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-1.5 py-10 text-center text-xs text-slate-400">
                <ShieldAlert className="h-6 w-6 text-slate-500" />
                <span>?? ???? ?????? ????? ?? ??????? ????? ?????? ??????.</span>
              </div>
            ) : (
              <div className="max-h-[450px] space-y-2.5 overflow-y-auto pr-0.5">
                {filteredItems.map((entry) => (
                  <div
                    key={entry.id}
                    className="rounded-xl border border-slate-800 bg-slate-900/90 p-3 text-xs"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[11px] font-bold text-sky-300">
                            {entry.eventNumber}
                          </span>
                          <span
                            className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                              entry.kind === 'Incident'
                                ? 'bg-rose-500/20 text-rose-300'
                                : 'bg-amber-500/20 text-amber-300'
                            }`}
                          >
                            {entry.kind === 'Incident' ? '????' : '?????? ?????'}
                          </span>
                          <span className="font-bold text-white">{entry.title}</span>
                        </div>

                        <div className="mt-1 text-[11px] text-slate-400">
                          ??????: <span className="text-slate-200">{entry.location}</span> •
                          ????????: <span className="text-emerald-300">{entry.reportedBy}</span> •
                          ?????:{' '}
                          <span className="text-slate-300">
                            {entry.occurredAt ? entry.occurredAt.replace('T', ' ') : '--'}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${getSeverityBadgeClass(
                            entry.severity
                          )}`}
                        >
                          {entry.severity}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${getStatusBadgeClass(
                            entry.status
                          )}`}
                        >
                          {entry.status}
                        </span>
                      </div>
                    </div>

                    <div className="mt-2 space-y-1 rounded-lg bg-slate-950/60 p-2 text-[11px]">
                      <div className="text-amber-200/90">
                        <span className="font-semibold text-amber-300">????? ??????: </span>
                        {entry.rootCause}
                      </div>
                      <div className="text-emerald-200/90">
                        <span className="font-semibold text-emerald-300">??????? ????????: </span>
                        {entry.correctiveAction}
                      </div>
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <select
                          aria-label={`????? ???? ?????? ${entry.eventNumber}`}
                          value={entry.status}
                          onChange={(e) = id="field_114" name="field_114">
                            handleStatusChange(
                              entry.id,
                              e.target.value as EventInvestigationStatus
                            )
                          }
                          className="rounded-lg border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] text-slate-100 focus:outline-none"
                        >
                          {INVESTIGATION_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>

                        <button
                          type="button"
                          onClick={() => handleConvertToTask(entry)}
                          className="flex items-center gap-1 rounded-lg bg-sky-600/20 px-2.5 py-1 text-[11px] font-semibold text-sky-300 hover:bg-sky-600/30"
                        >
                          <ArrowRightCircle className="h-3.5 w-3.5" />
                          <span>????? ??????? ??? ????</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDeleteEntry(entry.id)}
                        className="flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-rose-300 hover:bg-rose-950/50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>???</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}














