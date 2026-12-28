'use client';

import React, { useMemo, useState, useEffect } from 'react';
import { useLanguage } from '../../i18n/LanguageContext';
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

function formatSeverity(value: string | undefined, isAr: boolean): string {
  const raw = String(value ?? '').trim();
  if (!raw) return '-';
  if (!isAr) return raw;
  const key = raw.toLowerCase();
  if (key === 'low' || raw === 'منخفض') return 'منخفض';
  if (key === 'medium' || raw === 'متوسط') return 'متوسط';
  if (key === 'high' || raw === 'عالي') return 'عالي';
  if (key === 'critical' || raw === 'حرج') return 'حرج';
  return raw;
}

function formatStatus(value: string | undefined, isAr: boolean): string {
  const raw = String(value ?? '').trim();
  if (!raw) return '-';
  if (!isAr) return raw;
  const key = raw.toLowerCase();
  if (key === 'open' || raw === 'مفتوح') return 'مفتوح';
  if (key === 'in_progress' || key === 'in progress' || raw === 'قيد المعالجة') {
    return 'قيد المعالجة';
  }
  if (key === 'closed' || raw === 'مغلق') return 'مغلق';
  return raw;
}

function formatZone(value: string | undefined, isAr: boolean): string {
  const raw = String(value ?? '').trim();
  if (!raw) return '-';
  if (isAr && raw.toLowerCase() === 'general') return 'عام';
  return raw;
}

const SEVERITY_TO_CHIP: Record<string, string> = {
  Low: 'منخفض',
  Medium: 'متوسط',
  High: 'عالي',
  Critical: 'عالي',
};

const CHIP_TO_SEVERITY: Record<string, SafetySeverity> = {
  منخفض: 'Low',
  متوسط: 'Medium',
  عالي: 'High',
};

const STATUS_TO_CHIP: Record<string, string> = {
  Open: 'مفتوح',
  'In Progress': 'قيد المعالجة',
  Closed: 'مغلق',
};

const CHIP_TO_STATUS: Record<string, SafetyStatus> = {
  مفتوح: 'Open',
  'قيد المعالجة': 'In Progress',
  مغلق: 'Closed',
};

const fieldClass =
  'w-full rounded-xl border border-cyan-200 bg-[#f4fdff] px-3.5 py-2.5 text-[16px] text-cyan-950 placeholder:text-cyan-700/70 focus:border-cyan-600 focus:bg-white focus:outline-none';

export function SafetyRecordsTab({
  records,
  workspaceId = null,
  onAddRecord,
  onSaveRecord,
  onRefresh,
  isLoading = false,
}: SafetyRecordsTabProps) {
  const { locale } = useLanguage();
  const isAr = locale !== 'en';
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
        formatZone(getZoneName(r), true),
        getHazardTitle(r),
        getCorrectiveAction(r),
        String(r.status ?? ''),
        formatStatus(String(r.status ?? ''), true),
        String(r.severity ?? ''),
        formatSeverity(String(r.severity ?? ''), true),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [safeRecords, searchTerm, statusFilter, severityFilter]);

  function dispatchStatusChange(recId: string, nextStatus: string) {
    if (!recId || typeof window === 'undefined') return;
    window.dispatchEvent(
      new CustomEvent('safety-record-status-change', {
        detail: { id: recId, status: nextStatus },
      })
    );
  }

  function dispatchDelete(recId: string) {
    if (!recId || typeof window === 'undefined') return;
    window.dispatchEvent(
      new CustomEvent('safety-record-delete', {
        detail: { id: recId },
      })
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    const cleanHazard = hazardTitle.trim();
    if (!cleanHazard) {
      setFeedback({ type: 'error', text: isAr ? 'يرجى إدخال عنوان المخاطرة.' : 'Hazard title is required.' });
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
      setFeedback({ type: 'error', text: isAr ? 'تعذر حفظ السجل.' : 'Save handler is missing.' });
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
      setFeedback({ type: 'success', text: isAr ? 'تم حفظ السجل بنجاح.' : 'Saved successfully.' });
      if (onRefresh) await onRefresh();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : isAr ? 'تعذر حفظ السجل.' : 'Failed to save record.',
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="msp-page-shell space-y-6 pb-24 text-cyan-950" dir={isAr ? 'rtl' : 'ltr'}>
      <div className="grid grid-cols-2 gap-3 pb-2 md:grid-cols-4">
        <div className="rounded-xl border border-cyan-200 bg-cyan-50 p-4">
          <div className="text-[16px] font-medium text-cyan-800">{isAr ? 'إجمالي السجلات' : 'Total Records'}</div>
          <div className="mt-1 text-2xl font-bold text-cyan-950">{stats.total}</div>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
          <div className="text-[16px] font-medium text-amber-800">{isAr ? 'مفتوح' : 'Open'}</div>
          <div className="mt-1 text-2xl font-bold text-amber-900">{stats.open}</div>
        </div>
        <div className="rounded-xl border border-teal-200 bg-teal-50 p-4">
          <div className="text-[16px] font-medium text-teal-800">{isAr ? 'قيد المعالجة' : 'In Progress'}</div>
          <div className="mt-1 text-2xl font-bold text-teal-900">{stats.inProgress}</div>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
          <div className="text-[16px] font-medium text-emerald-800">{isAr ? 'مغلق' : 'Closed'}</div>
          <div className="mt-1 text-2xl font-bold text-emerald-900">{stats.closed}</div>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-6 rounded-xl border border-cyan-200 bg-[#f4fdff] p-4"
      >
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-cyan-950">{isAr ? 'إضافة سجل سلامة جديد' : 'Add Safety Record'}</h3>
          {onRefresh && (
            <button
              type="button"
              onClick={() => void onRefresh()}
              disabled={isLoading || submitting}
              className="rounded-xl border border-cyan-300 bg-white px-4 py-2.5 text-[16px] font-semibold text-cyan-900 hover:bg-cyan-100 disabled:opacity-50"
            >
              {isAr ? 'تحديث' : 'Refresh'}
            </button>
          )}
        </div>

        <QuickChips
          severity={SEVERITY_TO_CHIP[severity] ?? 'متوسط'}
          onChangeSeverity={(val) => setSeverity(CHIP_TO_SEVERITY[val] ?? 'Medium')}
          status={STATUS_TO_CHIP[status] ?? 'مفتوح'}
          onChangeStatus={(val) => setStatus(CHIP_TO_STATUS[val] ?? 'Open')}
        />

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <input
            id="record-reference"
            name="recordReference"
            aria-label="الرمز المرجعي"
            type="text"
            placeholder={isAr ? 'الرمز المرجعي (اختياري)' : 'Reference Code (optional)'}
            value={referenceCode}
            onChange={(e) => setReferenceCode(e.target.value)}
            className={fieldClass}
          />
          <input
            id="record-zone"
            name="recordZone"
            aria-label="المنطقة أو القسم"
            type="text"
            placeholder={isAr ? 'المنطقة / القسم' : 'Zone / Department'}
            value={zoneName}
            onChange={(e) => setZoneName(e.target.value)}
            className={fieldClass}
          />
          <input
            id="record-hazard-title"
            name="recordHazardTitle"
            aria-label="عنوان المخاطرة"
            type="text"
            placeholder={isAr ? 'عنوان المخاطرة *' : 'Hazard Title *'}
            value={hazardTitle}
            onChange={(e) => setHazardTitle(e.target.value)}
            className={fieldClass}
            required
          />
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <select
            id="record-severity"
            name="recordSeverity"
            aria-label="درجة الخطورة"
            value={severity}
            onChange={(e) => setSeverity(e.target.value as SafetySeverity)}
            className={fieldClass}
          >
            <option value="Low">{isAr ? 'منخفض' : 'Low'}</option>
            <option value="Medium">{isAr ? 'متوسط' : 'Medium'}</option>
            <option value="High">{isAr ? 'عالي' : 'High'}</option>
            <option value="Critical">{isAr ? 'حرج' : 'Critical'}</option>
          </select>

          <select
            id="record-status"
            name="recordStatus"
            aria-label="حالة السجل"
            value={status}
            onChange={(e) => setStatus(e.target.value as SafetyStatus)}
            className={fieldClass}
          >
            <option value="Open">{isAr ? 'مفتوح' : 'Open'}</option>
            <option value="In Progress">{isAr ? 'قيد المعالجة' : 'In Progress'}</option>
            <option value="Closed">{isAr ? 'مغلق' : 'Closed'}</option>
          </select>

          <input
            id="record-corrective-action"
            name="recordCorrectiveAction"
            aria-label="الإجراء التصحيحي"
            type="text"
            placeholder={isAr ? 'الإجراء التصحيحي' : 'Corrective Action'}
            value={correctiveAction}
            onChange={(e) => setCorrectiveAction(e.target.value)}
            className={fieldClass}
          />
        </div>

        {feedback && (
          <div
            className={`rounded-xl border px-3.5 py-2.5 text-[16px] font-medium ${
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
          className="min-h-[44px] w-full rounded-xl bg-cyan-600 px-5 py-2.5 text-[16px] font-semibold text-white transition hover:bg-[#15803d] disabled:opacity-50 md:w-auto"
        >
          {submitting ? (isAr ? 'جاري الحفظ...' : 'Saving...') : isAr ? 'حفظ السجل' : 'Save Record'}
        </button>
      </form>

      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <input
          id="records-search"
          name="recordsSearch"
          aria-label="بحث في سجلات السلامة"
          type="text"
          placeholder={isAr ? 'بحث بالرمز أو المنطقة أو المخاطرة...' : 'Search by code, zone, or hazard...'}
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className={`min-w-0 flex-1 sm:min-w-[220px] ${fieldClass}`}
        />
        <select
          id="records-status-filter"
          name="recordsStatusFilter"
          aria-label="تصفية حسب الحالة"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className={`sm:w-auto ${fieldClass}`}
        >
          <option value="ALL">{isAr ? 'كل الحالات' : 'All Statuses'}</option>
          <option value="Open">{isAr ? 'مفتوح' : 'Open'}</option>
          <option value="In Progress">{isAr ? 'قيد المعالجة' : 'In Progress'}</option>
          <option value="Closed">{isAr ? 'مغلق' : 'Closed'}</option>
        </select>
        <select
          id="records-severity-filter"
          name="recordsSeverityFilter"
          aria-label="تصفية حسب درجة الخطورة"
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value)}
          className={`sm:w-auto ${fieldClass}`}
        >
          <option value="ALL">{isAr ? 'كل الدرجات' : 'All Severities'}</option>
          <option value="Low">{isAr ? 'منخفض' : 'Low'}</option>
          <option value="Medium">{isAr ? 'متوسط' : 'Medium'}</option>
          <option value="High">{isAr ? 'عالي' : 'High'}</option>
          <option value="Critical">{isAr ? 'حرج' : 'Critical'}</option>
        </select>
      </div>

      {/* بطاقات عرض للموبايل بدون اقتطاع أو شريط تمرير */}
      <div className="space-y-5 md:hidden">
        {isLoading ? (
          <div className="rounded-xl border border-cyan-200 bg-white p-5 text-center text-[16px] text-cyan-700">
            {isAr ? 'جاري تحميل السجلات...' : 'Loading records...'}
          </div>
        ) : filteredRecords.length === 0 ? (
          <div className="rounded-xl border border-cyan-200 bg-white p-5 text-center text-[16px] text-cyan-700">
            {isAr ? 'لا توجد سجلات مطابقة.' : 'No matching records.'}
          </div>
        ) : (
          filteredRecords.map((record, idx) => {
            const recId = String(record.id ?? '');
            const currentStatus = String(record.status ?? 'Open');
            const dateStr = getCreatedAt(record)
              ? new Date(getCreatedAt(record)).toLocaleDateString(isAr ? 'ar-JO' : 'en-US')
              : '-';

            return (
              <div
                key={record.id ?? `${getRefCode(record)}-${idx}`}
                className="space-y-2.5 rounded-xl border border-cyan-200 bg-white p-4 shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="font-mono text-[16px] text-cyan-700">{getRefCode(record) || '-'}</div>
                    <div className="break-words text-[16px] font-bold text-cyan-950">
                      {getHazardTitle(record) || '-'}
                    </div>
                  </div>
                  <span className="shrink-0 rounded-lg bg-cyan-50 px-2 py-1 text-[16px] font-semibold text-cyan-900">
                    {formatSeverity(String(record.severity ?? ''), isAr)}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 text-[16px] text-cyan-800">
                  <div className="break-words">
                    <span className="font-semibold">{isAr ? 'المنطقة: ' : 'Zone: '}</span>
                    {formatZone(getZoneName(record), isAr)}
                  </div>
                  <div className="text-start text-cyan-700">
                    <span className="font-semibold">{isAr ? 'التاريخ: ' : 'Date: '}</span>
                    {dateStr}
                  </div>
                </div>

                {getCorrectiveAction(record) && (
                  <div className="break-words rounded-lg bg-[#f4fdff] px-3 py-2 text-[16px] text-cyan-900">
                    <span className="font-semibold">{isAr ? 'الإجراء التصحيحي: ' : 'Corrective Action: '}</span>
                    {getCorrectiveAction(record)}
                  </div>
                )}

                <div className="flex items-center gap-3 pt-1">
                  <select
                    id={`record-card-status-${record.id ?? idx}`}
                    name={`recordCardStatus_${record.id ?? idx}`}
                    aria-label="تغيير حالة السجل"
                    value={currentStatus}
                    onChange={(e) => dispatchStatusChange(recId, e.target.value)}
                    className="min-w-0 flex-1 rounded-lg border border-[#6ba8c2] bg-[#f4fafd] px-2.5 py-1.5 text-[16px] text-[#0b2e3d]"
                  >
                    <option value="Open">{isAr ? 'مفتوح' : 'Open'}</option>
                    <option value="In Progress">{isAr ? 'قيد المعالجة' : 'In Progress'}</option>
                    <option value="Closed">{isAr ? 'مغلق' : 'Closed'}</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => dispatchDelete(recId)}
                    className="shrink-0 rounded-lg border border-rose-300 bg-rose-50 px-4 py-2.5 text-[16px] font-semibold text-rose-700 hover:bg-rose-100"
                  >
                    {isAr ? 'حذف' : 'Delete'}
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* جدول لسطح المكتب مع no-scrollbar */}
      <div className="no-scrollbar hidden overflow-x-auto rounded-xl border border-cyan-200 bg-white md:block">
        <table className="w-full min-w-[720px] text-start text-[16px] text-cyan-950">
          <thead className="border-b border-cyan-200 bg-cyan-100 text-cyan-950">
            <tr>
              <th className="p-3.5 font-semibold">{isAr ? 'الرمز' : 'Code'}</th>
              <th className="p-3.5 font-semibold">{isAr ? 'المنطقة' : 'Zone'}</th>
              <th className="p-3.5 font-semibold">{isAr ? 'المخاطرة' : 'Hazard'}</th>
              <th className="p-3.5 font-semibold">{isAr ? 'الخطورة' : 'Severity'}</th>
              <th className="p-3.5 font-semibold">{isAr ? 'الحالة' : 'Status'}</th>
              <th className="p-3.5 font-semibold">{isAr ? 'الإجراء التصحيحي' : 'Corrective Action'}</th>
              <th className="p-3.5 font-semibold">{isAr ? 'التاريخ' : 'Date'}</th>
              <th data-col="actions" className="px-3 py-2.5 text-right font-semibold">
                {isAr ? 'إجراءات' : 'Actions'}
              </th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={8} className="p-5 text-center text-cyan-700">
                  {isAr ? 'جاري تحميل السجلات...' : 'Loading records...'}
                </td>
              </tr>
            ) : filteredRecords.length === 0 ? (
              <tr>
                <td colSpan={8} className="p-5 text-center text-cyan-700">
                  {isAr ? 'لا توجد سجلات مطابقة.' : 'No matching records.'}
                </td>
              </tr>
            ) : (
              filteredRecords.map((record, idx) => {
                const recId = String(record.id ?? '');
                return (
                  <tr
                    key={record.id ?? `${getRefCode(record)}-${idx}`}
                    className="border-b border-cyan-100 hover:bg-cyan-50/80"
                  >
                    <td className="p-3.5 font-mono text-cyan-900">{getRefCode(record) || '-'}</td>
                    <td className="p-3.5">{formatZone(getZoneName(record), isAr)}</td>
                    <td className="p-3.5 font-semibold text-cyan-950">{getHazardTitle(record) || '-'}</td>
                    <td className="p-3.5">{formatSeverity(String(record.severity ?? ''), isAr)}</td>
                    <td className="p-3.5">{formatStatus(String(record.status ?? ''), isAr)}</td>
                    <td className="p-3.5">{getCorrectiveAction(record) || '-'}</td>
                    <td className="p-3.5 text-cyan-700">
                      {getCreatedAt(record)
                        ? new Date(getCreatedAt(record)).toLocaleDateString(isAr ? 'ar-JO' : 'en-US')
                        : '-'}
                    </td>
                    <td data-cell="actions" className="whitespace-nowrap px-3 py-2.5">
                      <div className="flex items-center gap-3">
                        <select
                          id={`record-row-status-${record.id ?? idx}`}
                          name={`recordRowStatus_${record.id ?? idx}`}
                          aria-label="تغيير حالة السجل"
                          value={String(record.status ?? 'Open')}
                          onChange={(e) => dispatchStatusChange(recId, e.target.value)}
                          className="rounded-lg border border-[#6ba8c2] bg-[#f4fafd] px-2 py-1 text-[16px] text-[#0b2e3d]"
                        >
                          <option value="Open">{isAr ? 'مفتوح' : 'Open'}</option>
                          <option value="In Progress">{isAr ? 'قيد المعالجة' : 'In Progress'}</option>
                          <option value="Closed">{isAr ? 'مغلق' : 'Closed'}</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => dispatchDelete(recId)}
                          className="rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-1 text-[16px] font-semibold text-rose-700 hover:bg-rose-100"
                        >
                          {isAr ? 'حذف' : 'Delete'}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default SafetyRecordsTab;