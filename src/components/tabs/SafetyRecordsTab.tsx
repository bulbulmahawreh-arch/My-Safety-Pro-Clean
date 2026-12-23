'use client';

import React, { useMemo, useState, useEffect } from 'react';
import { fetchOrgUnits, type OrgUnitRecord } from '../../lib/safetySync';
import type { SafetySeverity, SafetyStatus } from '../../services/safetyStorageService';
import { QuickChips } from '../QuickChips';

export interface SafetyRecordItem {
  id?: string;
  reference_code?: string;
  referenceCode?: string;
  zone_name?: string;
  zoneName?: string;
  hazard_title?: string;
  hazardTitle?: string;
  severity?: SafetySeverity | string;
  status?: SafetyStatus | string;
  corrective_action?: string;
  correctiveAction?: string;
  workspace_id?: string | null;
  workspaceId?: string | null;
  created_at?: string;
  createdAt?: string;
}

export interface SafetyRecordsTabProps {
  records?: SafetyRecordItem[] | null;
  workspaceId?: string | null;
  onAddRecord?: (record: SafetyRecordItem) => Promise<void> | void;
  onSaveRecord?: (record: SafetyRecordItem) => Promise<void> | void;
  onRefresh?: () => Promise<void> | void;
  isLoading?: boolean;
}

function getRefCode(r: SafetyRecordItem): string {
  return String(r.reference_code ?? r.referenceCode ?? '').trim();
}
function getZoneName(r: SafetyRecordItem): string {
  return String(r.zone_name ?? r.zoneName ?? '').trim();
}
function getHazardTitle(r: SafetyRecordItem): string {
  return String(r.hazard_title ?? r.hazardTitle ?? '').trim();
}
function getCorrectiveAction(r: SafetyRecordItem): string {
  return String(r.corrective_action ?? r.correctiveAction ?? '').trim();
}
function getCreatedAt(r: SafetyRecordItem): string {
  return String(r.created_at ?? r.createdAt ?? '');
}

const SEVERITY_TO_CHIP: Record<string, string> = {
  Low: '?????',
  Medium: '?????',
  High: '????',
  Critical: '????',
};

const CHIP_TO_SEVERITY: Record<string, SafetySeverity> = {
  ?????: 'Low',
  ?????: 'Medium',
  ????: 'High',
};

const STATUS_TO_CHIP: Record<string, string> = {
  Open: '?????',
  'In Progress': '??? ????????',
  Closed: '????',
};

const CHIP_TO_STATUS: Record<string, SafetyStatus> = {
  ?????: 'Open',
  '??? ????????': 'In Progress',
  ????: 'Closed',
};

const fieldClass =
  'rounded-xl border border-cyan-200 bg-[#f4fdff] px-3.5 py-2.5 text-sm text-cyan-950 placeholder:text-cyan-700/70 focus:border-cyan-600 focus:bg-white focus:outline-none';

export function SafetyRecordsTab({
  records,
  workspaceId = null,
  onAddRecord,
  onSaveRecord,
  onRefresh,
  isLoading = false,
}: SafetyRecordsTabProps) {
  const isAr = true;
  const safeRecords = useMemo<SafetyRecordItem[]>(
    () => (Array.isArray(records) ? records.filter(Boolean) : []),
    [records]
  );

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [severityFilter, setSeverityFilter] = useState<string>('ALL');

  const [referenceCode, setReferenceCode] = useState('');
  const [zoneName, setZoneName] = useState('');
  const [hazardTitle, setHazardTitle] = useState('');
  const [severity, setSeverity] = useState<SafetySeverity>('Medium');
  const [status, setStatus] = useState<SafetyStatus>('Open');
  const [correctiveAction, setCorrectiveAction] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [, setOrgUnits] = useState<OrgUnitRecord[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('safety_org_units_cache_v1') || '[]');
    } catch {
      return [];
    }
  });
  const [selectedUnitId] = useState<string>('');

  useEffect(() => {
    fetchOrgUnits()
      .then((units) => {
        setOrgUnits(units);
        try {
          localStorage.setItem('safety_org_units_cache_v1', JSON.stringify(units));
        } catch {}
      })
      .catch(() => {});
  }, []);

  const stats = useMemo(() => {
    const total = safeRecords.length;
    const open = safeRecords.filter((r) => r.status === 'Open').length;
    const inProgress = safeRecords.filter((r) => r.status === 'In Progress').length;
    const closed = safeRecords.filter((r) => r.status === 'Closed').length;
    return { total, open, inProgress, closed };
  }, [safeRecords]);

  const filteredRecords = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return safeRecords.filter((r) => {
      const matchesStatus = statusFilter === 'ALL' || r.status === statusFilter;
      const matchesSeverity = severityFilter === 'ALL' || r.severity === severityFilter;
      if (!matchesStatus || !matchesSeverity) return false;
      if (!q) return true;
      const haystack = [
        getRefCode(r),
        getZoneName(r),
        getHazardTitle(r),
        getCorrectiveAction(r),
        String(r.status ?? ''),
        String(r.severity ?? ''),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [safeRecords, searchTerm, statusFilter, severityFilter]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    const cleanHazard = hazardTitle.trim();
    if (!cleanHazard) {
      setFeedback({ type: 'error', text: '???? ????? ????? ????????.' });
      return;
    }

    const payload: SafetyRecordItem = {
      reference_code: referenceCode.trim() || `SR-${Date.now()}`,
      zone_name: zoneName.trim() || 'General',
      hazard_title: cleanHazard,
      ...(selectedUnitId ? { unit_id: selectedUnitId } : {}),
      severity,
      status,
      corrective_action: correctiveAction.trim(),
      workspace_id: workspaceId ?? null,
    };

    const submitHandler = onAddRecord ?? onSaveRecord;
    if (!submitHandler) {
      setFeedback({ type: 'error', text: '?? ??? ??? ????? ??? ?????.' });
      return;
    }

    try {
      setSubmitting(true);
      await submitHandler(payload);
      setReferenceCode('');
      setZoneName('');
      setHazardTitle('');
      setSeverity('Medium');
      setStatus('Open');
      setCorrectiveAction('');
      setFeedback({ type: 'success', text: '?? ??? ??? ??????? ?????.' });
      if (onRefresh) await onRefresh();
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : '???? ??? ?????.' });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6 text-cyan-950" dir="rtl">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="rounded-xl border border-cyan-200 bg-cyan-50 p-4">
          <div className="text-xs font-medium text-cyan-800">????????</div>
          <div className="mt-1 text-2xl font-bold text-cyan-950">{stats.total}</div>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
          <div className="text-xs font-medium text-amber-800">?????</div>
          <div className="mt-1 text-2xl font-bold text-amber-900">{stats.open}</div>
        </div>
        <div className="rounded-xl border border-teal-200 bg-teal-50 p-4">
          <div className="text-xs font-medium text-teal-800">??? ????????</div>
          <div className="mt-1 text-2xl font-bold text-teal-900">{stats.inProgress}</div>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
          <div className="text-xs font-medium text-emerald-800">????</div>
          <div className="mt-1 text-2xl font-bold text-emerald-900">{stats.closed}</div>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-xl border border-cyan-200 bg-[#f4fdff] p-4"
      >
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-cyan-950">????? ??? ????? ????</h3>
          {onRefresh && (
            <button
              type="button"
              onClick={() => void onRefresh()}
              disabled={isLoading || submitting}
              className="rounded-xl border border-cyan-300 bg-white px-3 py-1.5 text-xs font-semibold text-cyan-900 hover:bg-cyan-100 disabled:opacity-50"
            >
              ?????
            </button>
          )}
        </div>

        <QuickChips
          severity={SEVERITY_TO_CHIP[severity] ?? '?????'}
          onChangeSeverity={(val) => setSeverity(CHIP_TO_SEVERITY[val] ?? 'Medium')}
          status={STATUS_TO_CHIP[status] ?? '?????'}
          onChangeStatus={(val) => setStatus(CHIP_TO_STATUS[val] ?? 'Open')}
        />

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <input
            type="text"
            placeholder="????? ??????? (???????)"
            value={referenceCode}
            onChange={(e) = id="field_74" name="field_74"> setReferenceCode(e.target.value)}
            className={fieldClass}
          />
          <input
            type="text"
            placeholder="??????? / ?????"
            value={zoneName}
            onChange={(e) = id="field_75" name="field_75"> setZoneName(e.target.value)}
            className={fieldClass}
          />
          <input
            type="text"
            placeholder="????? ???????? *"
            value={hazardTitle}
            onChange={(e) = id="field_76" name="field_76"> setHazardTitle(e.target.value)}
            className={fieldClass}
            required
          />
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <select
            value={severity}
            onChange={(e) = id="field_77" name="field_77"> setSeverity(e.target.value as SafetySeverity)}
            className={fieldClass}
          >
            <option value="Low">{isAr ? '?????' : 'Low'}</option>
            <option value="Medium">{isAr ? '?????' : 'Medium'}</option>
            <option value="High">{isAr ? '?????' : 'High'}</option>
            <option value="Critical">{isAr ? '???' : 'Critical'}</option>
          </select>

          <select
            value={status}
            onChange={(e) = id="field_78" name="field_78"> setStatus(e.target.value as SafetyStatus)}
            className={fieldClass}
          >
            <option value="Open">{isAr ? '?????' : 'Open'}</option>
            <option value="In Progress">{isAr ? '??? ????????' : 'In Progress'}</option>
            <option value="Closed">{isAr ? '????' : 'Closed'}</option>
          </select>

          <input
            type="text"
            placeholder="??????? ????????"
            value={correctiveAction}
            onChange={(e) = id="field_79" name="field_79"> setCorrectiveAction(e.target.value)}
            className={fieldClass}
          />
        </div>

        {feedback && (
          <div
            className={`rounded-xl border px-3.5 py-2.5 text-sm font-medium ${
              feedback.type === 'success'
                ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                : 'border-rose-300 bg-rose-50 text-rose-900'
            }`}
          >
            {feedback.text}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="min-h-[44px] w-full rounded-xl bg-cyan-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#15803d] disabled:opacity-50 md:w-auto"
        >
          {submitting ? (isAr ? '???? ?????...' : 'Saving...') : isAr ? '??? ?????' : 'Save Record'}
        </button>
      </form>

      <div className="flex flex-wrap gap-3">
        <input
          type="text"
          placeholder="??? ?????? ?? ??????? ?? ????????..."
          value={searchTerm}
          onChange={(e) = id="field_80" name="field_80"> setSearchTerm(e.target.value)}
          className={`min-w-[220px] flex-1 ${fieldClass}`}
        />
        <select
          value={statusFilter}
          onChange={(e) = id="field_81" name="field_81"> setStatusFilter(e.target.value)}
          className={fieldClass}
        >
          <option value="ALL">?? ???????</option>
          <option value="Open">{isAr ? '?????' : 'Open'}</option>
          <option value="In Progress">{isAr ? '??? ????????' : 'In Progress'}</option>
          <option value="Closed">{isAr ? '????' : 'Closed'}</option>
        </select>
        <select
          value={severityFilter}
          onChange={(e) = id="field_82" name="field_82"> setSeverityFilter(e.target.value)}
          className={fieldClass}
        >
          <option value="ALL">?? ???????</option>
          <option value="Low">{isAr ? '?????' : 'Low'}</option>
          <option value="Medium">{isAr ? '?????' : 'Medium'}</option>
          <option value="High">{isAr ? '?????' : 'High'}</option>
          <option value="Critical">{isAr ? '???' : 'Critical'}</option>
        </select>
      </div>

      <div className="overflow-x-auto rounded-xl border border-cyan-200 bg-white">
        <table className="w-full text-right text-sm text-cyan-950">
          <thead className="border-b border-cyan-200 bg-cyan-100 text-cyan-950">
            <tr>
              <th className="p-3.5 font-semibold">?????</th>
              <th className="p-3.5 font-semibold">???????</th>
              <th className="p-3.5 font-semibold">????????</th>
              <th className="p-3.5 font-semibold">???????</th>
              <th className="p-3.5 font-semibold">??????</th>
              <th className="p-3.5 font-semibold">??????? ????????</th>
              <th className="p-3.5 font-semibold">???????</th>
              <th data-col="actions" className="px-3 py-2.5 text-right font-semibold">
                ???????
              </th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={8} className="p-5 text-center text-cyan-700">
                  ???? ????? ???????...
                </td>
              </tr>
            ) : filteredRecords.length === 0 ? (
              <tr>
                <td colSpan={8} className="p-5 text-center text-cyan-700">
                  ?? ???? ????? ??????.
                </td>
              </tr>
            ) : (
              filteredRecords.map((record, idx) => (
                <tr
                  key={record.id ?? `${getRefCode(record)}-${idx}`}
                  className="border-b border-cyan-100 hover:bg-cyan-50/80"
                >
                  <td className="p-3.5 font-mono text-cyan-900">{getRefCode(record) || '-'}</td>
                  <td className="p-3.5">{getZoneName(record) || '-'}</td>
                  <td className="p-3.5 font-semibold text-cyan-950">{getHazardTitle(record) || '-'}</td>
                  <td className="p-3.5">{record.severity ?? '-'}</td>
                  <td className="p-3.5">{record.status ?? '-'}</td>
                  <td className="p-3.5">{getCorrectiveAction(record) || '-'}</td>
                  <td className="p-3.5 text-cyan-700">
                    {getCreatedAt(record)
                      ? new Date(getCreatedAt(record)).toLocaleDateString('ar-JO')
                      : '-'}
                  </td>
                  <td data-cell="actions" className="whitespace-nowrap px-3 py-2.5">
                    <div className="flex items-center gap-2">
                      <select
                        value={String((record as { status?: string }).status ?? 'Open')}
                        onChange={(e) = id="field_83" name="field_83"> {
                          const nextStatus = e.target.value;
                          const recId = String((record as { id?: string }).id ?? '');
                          if (!recId || typeof window === 'undefined') return;
                          window.dispatchEvent(
                            new CustomEvent('safety-record-status-change', {
                              detail: { id: recId, status: nextStatus },
                            })
                          );
                        }}
                        className="rounded-lg border border-[#6ba8c2] bg-[#f4fafd] px-2 py-1 text-xs text-[#0b2e3d]"
                      >
                        <option value="Open">{isAr ? '?????' : 'Open'}</option>
                        <option value="In Progress">{isAr ? '??? ????????' : 'In Progress'}</option>
                        <option value="Closed">{isAr ? '????' : 'Closed'}</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          const recId = String((record as { id?: string }).id ?? '');
                          if (!recId || typeof window === 'undefined') return;
                          window.dispatchEvent(
                            new CustomEvent('safety-record-delete', {
                              detail: { id: recId },
                            })
                          );
                        }}
                        className="rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                      >
                        ???
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default SafetyRecordsTab;
