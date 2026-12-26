/* eslint-disable @next/next/no-img-element */
'use client';

import React, { useMemo, useState, useCallback } from 'react';
import {
  Activity,
  AlertCircle,
  CalendarClock,
  Check,
  CheckCircle2,
  Copy,
  FileDown,
  FileText,
  Film,
  HeartPulse,
  ImagePlus,
  MessageCircle,
  PhoneCall,
  PlusCircle,
  Search,
  Siren,
  Trash2,
  X,
} from 'lucide-react';
import {
  ClinicEmergencyEntry,
  ClinicCaseType,
  ClinicStatus,
  SafetyAttachment,
} from '../../types/safety';
import { generateReferenceCode, sanitizeText } from '../../lib/safety-engine';
import { exportClinicLogsToCsv, exportPrintablePdfReport } from '../../lib/export-reports';
import { useFeatureFlags } from '@/core/hooks/useFeatureFlags';
import {
  openWhatsAppNotification,
  copyWhatsAppMessage,
  normalizePhoneForWhatsApp,
  type WhatsAppMessageType,
} from '../../services/clinicPortal';

interface ClinicEmergencyTabProps {
  logs: ClinicEmergencyEntry[];
  onAddLog: (entry: ClinicEmergencyEntry) => Promise<void>;
  onUpdateStatus: (id: string, status: ClinicStatus) => Promise<void>;
  onDeleteLog: (id: string) => Promise<void>;
  piUsername?: string;
}

type ClinicEntryWithContact = ClinicEmergencyEntry & {
  phone?: string;
  contactPhone?: string;
  patientPhone?: string;
  fullName?: string;
  patientName?: string;
  queueNumber?: number | string;
};

const STATUS_BADGES: Record<ClinicStatus, string> = {
  Resolved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Follow-up': 'bg-amber-50 text-amber-800 border-amber-200',
  Escalated: 'bg-rose-50 text-rose-700 border-rose-200',
};

const CASE_TYPE_LABELS: Record<ClinicCaseType, string> = {
  'First Aid': 'إسعاف أولي (First Aid)',
  'Emergency Drill': 'تمرين طوارئ (Emergency Drill)',
  'Medical Check': 'فحص / متابعة (Medical Check)',
  'Supply Stock': 'مستلزمات العيادة (Supply Stock)',
};

const MAX_ATTACHMENT_SIZE_MB = 15;

const getTodayDateString = () => new Date().toISOString().slice(0, 10);

const readAttachmentFile = (file: File): Promise<SafetyAttachment> => {
  return new Promise((resolve, reject) => {
    const isImage = file.type.startsWith('image/');
    const isVideo = file.type.startsWith('video/');
    if (!isImage && !isVideo) {
      reject(new Error('يرجى اختيار ملف صورة أو فيديو فقط.'));
      return;
    }

    const maxBytes = MAX_ATTACHMENT_SIZE_MB * 1024 * 1024;
    if (file.size > maxBytes) {
      reject(new Error(`حجم الملف يتجاوز الحد المسموح (${MAX_ATTACHMENT_SIZE_MB} ميجابايت).`));
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        reject(new Error('تعذر قراءة الملف المرفق.'));
        return;
      }
      resolve({
        name: file.name,
        type: isImage ? 'image' : 'video',
        mimeType: file.type,
        sizeBytes: file.size,
        url: reader.result,
      });
    };
    reader.onerror = () => reject(new Error('حدث خطأ أثناء تحميل المرفق.'));
    reader.readAsDataURL(file);
  });
};

const extractPhoneFromEntry = (
  item: ClinicEntryWithContact,
  override?: { fullName?: string; phone?: string; queueNumber?: string }
): string => {
  const direct =
    override?.phone || item.phone || item.contactPhone || item.patientPhone || '';
  if (direct.trim()) return direct.trim();

  const combinedText = `${item.summary || ''} ${item.firstAidGiven || ''}`;
  const match = combinedText.match(/(?:\+?962|00962|0)?7[789]\d{7}/);
  return match ? match[0] : '';
};

const extractNameFromEntry = (
  item: ClinicEntryWithContact,
  override?: { fullName?: string; phone?: string; queueNumber?: string }
): string => {
  return (
    override?.fullName ||
    item.fullName ||
    item.patientName ||
    item.locationZone ||
    item.caseCode ||
    'المراجع الكريم'
  );
};

export default function ClinicEmergencyTab({
  logs,
  onAddLog,
  onUpdateStatus,
  onDeleteLog,
  piUsername,
}: ClinicEmergencyTabProps) {
  const { flags: featureFlags, isLoaded: flagsLoaded } = useFeatureFlags();
  const isPiIntegrationEnabled = flagsLoaded && featureFlags.piIntegration;
  const [incidentType, setIncidentType] = useState<ClinicCaseType>('First Aid');
  const [locationZone, setLocationZone] = useState('');
  const [patientName, setPatientName] = useState('');
  const [patientPhone, setPatientPhone] = useState('');
  const [queueNumber, setQueueNumber] = useState('');
  const [summary, setSummary] = useState('');
  const [firstAidGiven, setFirstAidGiven] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [status, setStatus] = useState<ClinicStatus>('Resolved');
  const [attachment, setAttachment] = useState<SafetyAttachment | undefined>(undefined);
  const [attachmentError, setAttachmentError] = useState('');
  const [fileInputKey, setFileInputKey] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | ClinicCaseType>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | ClinicStatus>('ALL');
  const [needsActionOnly, setNeedsActionOnly] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState<string>('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [contactOverrides, setContactOverrides] = useState<
    Record<string, { fullName?: string; phone?: string; queueNumber?: string }>
  >({});
  const [editingContactId, setEditingContactId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editQueue, setEditQueue] = useState('');

  const todayStr = getTodayDateString();

  const isNeedsFollowUp = useCallback((item: ClinicEmergencyEntry) => {
    if (item.status === 'Follow-up' || item.status === 'Escalated') return true;
    if (item.followUpDate && item.followUpDate <= todayStr && item.status !== 'Resolved') return true;
    return false;
  }, [todayStr]);

  const stats = useMemo(() => {
    return {
      total: logs.length,
      firstAid: logs.filter((l) => l.incidentType === 'First Aid').length,
      followUp: logs.filter((l) => isNeedsFollowUp(l)).length,
      drills: logs.filter((l) => l.incidentType === 'Emergency Drill').length,
    };
  }, [logs, isNeedsFollowUp]);

  const filteredLogs = useMemo(() => {
    return logs.filter((item) => {
      const matchesType = typeFilter === 'ALL' || item.incidentType === typeFilter;
      const matchesStatus = statusFilter === 'ALL' || item.status === statusFilter;
      const matchesAction = !needsActionOnly || isNeedsFollowUp(item);
      const q = searchQuery.trim().toLowerCase();
      const matchesQuery =
        !q ||
        item.caseCode.toLowerCase().includes(q) ||
        item.locationZone.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.firstAidGiven.toLowerCase().includes(q) ||
        (item.followUpDate || '').toLowerCase().includes(q);
      return matchesType && matchesStatus && matchesAction && matchesQuery;
    });
  }, [logs, searchQuery, typeFilter, statusFilter, needsActionOnly, isNeedsFollowUp]);

  const showFeedback = (msg: string) => {
    setFeedbackMessage(msg);
    window.setTimeout(() => {
      setFeedbackMessage((prev) => (prev === msg ? '' : prev));
    }, 4000);
  };

  const openContactEditor = (item: ClinicEntryWithContact) => {
    const ov = contactOverrides[item.id] || {};
    setEditingContactId(item.id);
    setEditName(ov.fullName ?? item.fullName ?? item.patientName ?? '');
    setEditPhone(ov.phone ?? extractPhoneFromEntry(item, ov));
    setEditQueue(String(ov.queueNumber ?? item.queueNumber ?? ''));
  };

  const saveContactEditor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingContactId) return;
    setContactOverrides((prev) => ({
      ...prev,
      [editingContactId]: {
        fullName: editName.trim() || undefined,
        phone: editPhone.trim() || undefined,
        queueNumber: editQueue.trim() || undefined,
      },
    }));
    showFeedback('تم حفظ بيانات التواصل والدور لهذا السجل.');
    setEditingContactId(null);
  };

  const handleWhatsAppAction = (
    item: ClinicEntryWithContact,
    type: WhatsAppMessageType
  ) => {
    const ov = contactOverrides[item.id];
    const phone = extractPhoneFromEntry(item, ov);
    const normalized = normalizePhoneForWhatsApp(phone);
    if (!normalized) {
      showFeedback('تعذر فتح واتساب: لا يوجد رقم هاتف أردني صالح في هذا السجل.');
      return;
    }

    const fullName = extractNameFromEntry(item, ov);
    const queueRef = ov?.queueNumber || item.queueNumber || item.caseCode;
    const opened = openWhatsAppNotification(
      phone,
      fullName,
      queueRef,
      type
    );

    if (opened) {
      const label =
        type === 'called'
          ? 'نداء الدور'
          : type === 'near_turn'
            ? 'اقتراب الدور'
            : 'متابعة';
      showFeedback(`تم فتح واتساب (${label}) للمراجع: ${fullName}`);
    }
  };

  const handleCopyMessage = async (item: ClinicEntryWithContact) => {
    const ov = contactOverrides[item.id];
    const phone = extractPhoneFromEntry(item, ov);
    const fullName = extractNameFromEntry(item, ov);
    const queueRef = ov?.queueNumber || item.queueNumber || item.caseCode;
    const type: WhatsAppMessageType =
      item.status === 'Follow-up' || item.status === 'Escalated' ? 'follow_up' : 'called';

    const copied = await copyWhatsAppMessage({
      phone: phone || '0790000000',
      fullName,
      queueNumber: queueRef,
      type,
    });

    if (copied) {
      setCopiedId(item.id);
      showFeedback(`تم نسخ رسالة الواتساب الخاصة بالسجل ${item.caseCode}.`);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === item.id ? null : prev));
      }, 2000);
    } else {
      showFeedback('تعذر نسخ الرسالة إلى الحافظة.');
    }
  };

  const handleAttachmentChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setAttachmentError('');
    const file = e.target.files?.[0];
    if (!file) {
      setAttachment(undefined);
      return;
    }

    try {
      const parsed = await readAttachmentFile(file);
      setAttachment(parsed);
    } catch (err) {
      setAttachment(undefined);
      setAttachmentError(err instanceof Error ? err.message : 'تعذر إرفاق الملف.');
    }
  };

  const clearAttachment = () => {
    setAttachment(undefined);
    setAttachmentError('');
    setFileInputKey((k) => k + 1);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!locationZone.trim() || !summary.trim()) return;

    setSubmitting(true);
    try {
      const contactNotes = [
        patientName.trim() ? `المراجع: ${sanitizeText(patientName)}` : '',
        patientPhone.trim() ? `هاتف: ${sanitizeText(patientPhone)}` : '',
        queueNumber.trim() ? `دور: ${sanitizeText(queueNumber)}` : '',
      ]
        .filter(Boolean)
        .join(' | ');

      const mergedFirstAid = [sanitizeText(firstAidGiven), contactNotes]
        .filter(Boolean)
        .join(' — ');

      const entry: ClinicEntryWithContact = {
        id: `cln-${Date.now()}`,
        createdAt: getTodayDateString(),
        followUpDate: followUpDate.trim() || undefined,
        caseCode: generateReferenceCode('CLN'),
        incidentType,
        locationZone: sanitizeText(locationZone),
        summary: sanitizeText(summary),
        firstAidGiven: mergedFirstAid,
        status,
        piAuthRef: isPiIntegrationEnabled ? piUsername : undefined,
        attachment,
        phone: patientPhone.trim() || undefined,
        fullName: patientName.trim() || undefined,
        queueNumber: queueNumber.trim() || undefined,
      };
      await onAddLog(entry);
      setLocationZone('');
      setPatientName('');
      setPatientPhone('');
      setQueueNumber('');
      setSummary('');
      setFirstAidGiven('');
      setFollowUpDate('');
      setStatus('Resolved');
      clearAttachment();
    } finally {
      setSubmitting(false);
    }
  };

  const handleExportCsv = () => {
    exportClinicLogsToCsv(filteredLogs);
  };

  const handleExportPdf = () => {
    exportPrintablePdfReport(
      'تقرير العيادة والطوارئ والإسعافات الأولية',
      `تقرير العيادة والطوارئ | الإجمالي: ${filteredLogs.length} | تحتاج متابعة / تصعيد: ${stats.followUp}`,
      [
        'رمز الحالة',
        'التاريخ',
        'النوع',
        'الموقع',
        'الملخص',
        'الإسعاف المقدم',
        'موعد المتابعة',
        'المرفق',
        'الحالة',
      ],
      filteredLogs.map((l) => [
        l.caseCode,
        l.createdAt,
        CASE_TYPE_LABELS[l.incidentType] || l.incidentType,
        l.locationZone,
        l.summary,
        l.firstAidGiven || '-',
        l.followUpDate || '-',
        l.attachment ? `${l.attachment.type}: ${l.attachment.name}` : '-',
        l.status,
      ])
    );
  };

  return (
    <div className="space-y-6">
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">تبويب العيادة والطوارئ</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            متابعة حالات الإسعاف الأولي، إرفاق الصور أو الفيديوهات، مواعيد المتابعة، وتمارين الطوارئ
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex shrink-0 items-center gap-1.5 px-3.5 py-2 min-h-[2.5rem] rounded-xl text-sm font-semibold bg-emerald-600 text-white hover:bg-emerald-700 transition"
          >
            <FileDown className="w-4 h-4" />
            تصدير CSV ({filteredLogs.length})
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex shrink-0 items-center gap-1.5 px-3.5 py-2 min-h-[2.5rem] rounded-xl text-sm font-semibold bg-slate-800 text-white hover:bg-slate-900 transition"
          >
            <FileText className="w-4 h-4" />
            طباعة / PDF
          </button>
        </div>
      </div>

      {feedbackMessage && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-2xl px-4 py-3 text-xs font-bold flex items-center justify-between gap-2">
          <span>{feedbackMessage}</span>
          <button
            type="button"
            onClick={() => setFeedbackMessage('')}
            className="text-emerald-700 hover:text-emerald-950"
            aria-label="إغلاق التنبيه"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {stats.followUp > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2.5 text-amber-900 text-sm font-bold">
            <CalendarClock className="w-5 h-5 text-amber-600 shrink-0" />
            <span>تنبيه المتابعة: يوجد {stats.followUp} سجل يحتاج متابعة أو تصعيد.</span>
          </div>
          <button
            type="button"
            onClick={() => setNeedsActionOnly((prev) => !prev)}
            className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-amber-600 text-white hover:bg-amber-700 transition self-start sm:self-auto"
          >
            {needsActionOnly ? 'عرض الكل' : `عرض المحتاجة للمتابعة (${stats.followUp})`}
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500">إجمالي السجلات</p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1">{stats.total}</p>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-100 text-slate-700">
            <Activity className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500">حالات إسعاف أولي</p>
            <p className="text-2xl font-extrabold text-rose-600 mt-1">{stats.firstAid}</p>
          </div>
          <div className="p-2.5 rounded-xl bg-rose-50 text-rose-600">
            <HeartPulse className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500">تحتاج متابعة / تصعيد</p>
            <p className="text-2xl font-extrabold text-amber-600 mt-1">{stats.followUp}</p>
          </div>
          <div className="p-2.5 rounded-xl bg-amber-50 text-amber-600">
            <AlertCircle className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500">تمارين الطوارئ</p>
            <p className="text-2xl font-extrabold text-emerald-600 mt-1">{stats.drills}</p>
          </div>
          <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-600">
            <Siren className="w-6 h-6" />
          </div>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4"
      >
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <PlusCircle className="w-5 h-5 text-rose-600" />
          <h3 className="text-base font-bold text-slate-900">تسجيل بلاغ عيادة أو تمرين طوارئ</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">نوع الحالة / البلاغ</label>
            <select
              value={incidentType}
              onChange={(e) => setIncidentType(e.target.value as ClinicCaseType)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm bg-white focus:border-rose-500 focus:outline-none"
            >
              <option value="First Aid">إسعاف أولي (First Aid)</option>
              <option value="Emergency Drill">تمرين طوارئ (Emergency Drill)</option>
              <option value="Medical Check">فحص / متابعة (Medical Check)</option>
              <option value="Supply Stock">مستلزمات العيادة (Supply Stock)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">* الموقع / القسم</label>
            <input
              type="text"
              required
              value={locationZone}
              onChange={(e) => setLocationZone(e.target.value)}
              placeholder="مثال: العيادة الرئيسية / نقطة التجمع"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-rose-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">حالة المتابعة</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as ClinicStatus)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm bg-white focus:border-rose-500 focus:outline-none"
            >
              <option value="Resolved">تم التعامل (Resolved)</option>
              <option value="Follow-up">قيد المتابعة (Follow-up)</option>
              <option value="Escalated">تحويل / تصعيد (Escalated)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">اسم المراجع (اختياري لواتساب)</label>
            <input
              type="text"
              value={patientName}
              onChange={(e) => setPatientName(e.target.value)}
              placeholder="مثال: محمود أحمد"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-rose-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">رقم واتساب المراجع (أردني)</label>
            <input
              dir="ltr"
              type="tel"
              value={patientPhone}
              onChange={(e) => setPatientPhone(e.target.value)}
              placeholder="079xxxxxxx أو 96279xxxxxxx"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-rose-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">رقم الدور (اختياري)</label>
            <input
              dir="ltr"
              type="text"
              value={queueNumber}
              onChange={(e) => setQueueNumber(e.target.value)}
              placeholder="مثال: 12"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-rose-500 focus:outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-bold text-slate-700 mb-1.5">* ملخص الحالة أو الإجراء</label>
            <input
              type="text"
              required
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="وصف مختصر للحالة أو الفحص أو تمرين الإخلاء"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-rose-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">موعد المتابعة / الاستحقاق (اختياري)</label>
            <input
              dir="ltr"
              type="date"
              value={followUpDate}
              onChange={(e) => setFollowUpDate(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm bg-white focus:border-rose-500 focus:outline-none"
            />
            {followUpDate && (
              <div className="mt-1 text-[11px] text-slate-500">
                <span dir="ltr" className="font-mono">{followUpDate}</span>
              </div>
            )}
          </div>

          <div className="md:col-span-3">
            <label className="block text-xs font-bold text-slate-700 mb-1.5">الإسعاف أو التجهيز المقدم</label>
            <input
              type="text"
              value={firstAidGiven}
              onChange={(e) => setFirstAidGiven(e.target.value)}
              placeholder="مثال: تعقيم وضماد / فحص حقيبة الطوارئ"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-rose-500 focus:outline-none"
            />
          </div>

          {/* خانة إرفاق صورة أو فيديو */}
          <div className="md:col-span-3 border-t border-slate-100 pt-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700">
                <ImagePlus className="w-4 h-4 text-rose-600" />
                إرفاق صورة أو فيديو (اختياري - بحد أقصى {MAX_ATTACHMENT_SIZE_MB}MB)
              </label>
              {attachment && (
                <button
                  type="button"
                  onClick={clearAttachment}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-700"
                >
                  <X className="w-3.5 h-3.5" />
                  إزالة المرفق
                </button>
              )}
            </div>

            <input
              key={fileInputKey}
              type="file"
              accept="image/*,video/*"
              onChange={handleAttachmentChange}
              className="block w-full text-xs text-slate-600 file:ml-3 file:py-2 file:px-3.5 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-rose-50 file:text-rose-700 hover:file:bg-rose-100 border border-slate-300 rounded-xl p-1.5 bg-white"
            />

            {attachmentError && (
              <p className="text-xs font-semibold text-rose-600">{attachmentError}</p>
            )}

            {attachment && (
              <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
                {attachment.type === 'image' ? (
                  <img
                    src={attachment.url}
                    alt={attachment.name}
                    className="w-24 h-16 object-cover rounded-lg border border-slate-200 shrink-0"
                  />
                ) : (
                  <video
                    src={attachment.url}
                    controls
                    className="w-32 h-20 rounded-lg border border-slate-200 bg-black shrink-0"
                  />
                )}
                <div className="text-xs text-slate-700 space-y-0.5 overflow-hidden">
                  <p className="font-bold truncate">{attachment.name}</p>
                  <p className="text-slate-500">
                    النوع: {attachment.type === 'image' ? 'صورة' : 'فيديو'} | الحجم:{' '}
                    {(attachment.sizeBytes / (1024 * 1024)).toFixed(2)} MB
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="md:col-span-3 flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-50 transition shadow-sm"
            >
              <CheckCircle2 className="w-4 h-4" />
              {submitting ? 'جاري التسجيل...' : 'تسجيل بلاغ عيادة / طوارئ'}
            </button>
          </div>
        </div>
      </form>

      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="relative md:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="بحث في سجلات العيادة (الرمز، الموقع، الملخص، التاريخ)..."
            className="w-full rounded-xl border border-slate-300 pr-10 pl-3.5 py-2 text-sm focus:border-rose-500 focus:outline-none"
          />
        </div>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as 'ALL' | ClinicCaseType)}
          className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm bg-white focus:border-rose-500 focus:outline-none"
        >
          <option value="ALL">فلترة النوع: كل الأنواع</option>
          <option value="First Aid">إسعاف أولي (First Aid)</option>
          <option value="Emergency Drill">تمرين طوارئ (Emergency Drill)</option>
          <option value="Medical Check">فحص / متابعة (Medical Check)</option>
          <option value="Supply Stock">مستلزمات العيادة (Supply Stock)</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'ALL' | ClinicStatus)}
          className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm bg-white focus:border-rose-500 focus:outline-none"
        >
          <option value="ALL">فلترة الحالة: كل الحالات</option>
          <option value="Resolved">تم التعامل (Resolved)</option>
          <option value="Follow-up">قيد المتابعة (Follow-up)</option>
          <option value="Escalated">تحويل / تصعيد (Escalated)</option>
        </select>

        <div className="md:col-span-4 flex items-center justify-between pt-1">
          <button
            type="button"
            onClick={() => setNeedsActionOnly((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold border transition ${
              needsActionOnly
                ? 'bg-amber-600 text-white border-amber-600'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            <CalendarClock className="w-4 h-4" />
            {needsActionOnly ? 'عرض الكل' : `عرض المحتاجة للمتابعة (${stats.followUp})`}
          </button>
          <span className="text-xs text-slate-500">عدد النتائج المعروضة: {filteredLogs.length}</span>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
        <table className="w-full text-sm text-right">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold">
            <tr>
              <th className="py-3.5 px-4 whitespace-nowrap">الرمز</th>
              <th className="py-3.5 px-4 whitespace-nowrap">التاريخ / المتابعة</th>
              <th className="py-3.5 px-4 whitespace-nowrap">النوع</th>
              <th className="py-3.5 px-4 whitespace-nowrap">الموقع</th>
              <th className="py-3.5 px-4">الملخص</th>
              <th className="py-3.5 px-4 whitespace-nowrap">المرفق</th>
              <th className="py-3.5 px-4">الإجراء المقدم</th>
              <th className="py-3.5 px-4 whitespace-nowrap">الحالة</th>
              <th className="py-3.5 px-4 whitespace-nowrap">إجراء</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredLogs.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-8 text-center text-slate-500">
                  لا توجد سجلات مطابقة في العيادة والطوارئ.
                </td>
              </tr>
            ) : (
              filteredLogs.map((rawItem) => {
                const item = rawItem as ClinicEntryWithContact;
                const ov = contactOverrides[item.id];
                const actionNeeded = isNeedsFollowUp(item);
                const hasValidPhone = Boolean(
                  normalizePhoneForWhatsApp(extractPhoneFromEntry(item, ov))
                );
                const isCopied = copiedId === item.id;

                return (
                  <tr
                    key={item.id}
                    className={`transition-colors ${actionNeeded ? 'bg-amber-50/40 hover:bg-amber-50/70' : 'hover:bg-slate-50/80'}`}
                  >
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-700 whitespace-nowrap">
                      {item.caseCode}
                    </td>
                    <td className="py-3 px-4 text-xs whitespace-nowrap">
                      <div className="text-slate-600">{item.createdAt}</div>
                      {item.followUpDate && (
                        <div className="mt-0.5 font-semibold text-amber-700">
                          متابعة: <span dir="ltr">{item.followUpDate}</span>
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                      {CASE_TYPE_LABELS[item.incidentType] || item.incidentType}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">{item.locationZone}</td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span>{item.summary}</span>
                        {actionNeeded && (
                          <span className="inline-flex px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                            متابعة
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {item.attachment ? (
                        item.attachment.type === 'image' ? (
                          <a
                            href={item.attachment.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:underline"
                          >
                            <img
                              src={item.attachment.url}
                              alt={item.attachment.name}
                              className="w-8 h-8 rounded object-cover border border-slate-200"
                            />
                            <span>صورة</span>
                          </a>
                        ) : (
                          <a
                            href={item.attachment.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
                          >
                            <Film className="w-4 h-4" />
                            <span>فيديو</span>
                          </a>
                        )
                      ) : (
                        <span className="text-xs text-slate-400">-</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-600">{item.firstAidGiven || '-'}</td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <select
                        value={item.status}
                        onChange={(e) => onUpdateStatus(item.id, e.target.value as ClinicStatus)}
                        className={`rounded-lg border px-2.5 py-1 text-xs font-bold ${STATUS_BADGES[item.status]}`}
                      >
                        <option value="Resolved">Resolved</option>
                        <option value="Follow-up">Follow-up</option>
                        <option value="Escalated">Escalated</option>
                      </select>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleWhatsAppAction(item, 'called')}
                          disabled={!hasValidPhone}
                          title={hasValidPhone ? 'نداء عبر واتساب' : 'أضف رقم هاتف أردني صالح'}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 disabled:opacity-40 disabled:cursor-not-allowed transition"
                        >
                          <PhoneCall className="w-3.5 h-3.5" />
                          <span>نداء</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleWhatsAppAction(item, 'near_turn')}
                          disabled={!hasValidPhone}
                          title={hasValidPhone ? 'تنبيه اقتراب الدور' : 'أضف رقم هاتف أردني صالح'}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-sky-50 text-sky-700 border border-sky-200 hover:bg-sky-100 disabled:opacity-40 disabled:cursor-not-allowed transition"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>قريب</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleWhatsAppAction(item, 'follow_up')}
                          disabled={!hasValidPhone}
                          title={hasValidPhone ? 'رسالة متابعة واتساب' : 'أضف رقم هاتف أردني صالح'}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 disabled:opacity-40 disabled:cursor-not-allowed transition"
                        >
                          <span>متابعة</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleCopyMessage(item)}
                          title="نسخ رسالة الواتساب"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100 transition"
                        >
                          {isCopied ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>{isCopied ? 'نُسخ' : 'نسخ'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => openContactEditor(item)}
                          title="إضافة أو تعديل رقم واتساب والدور"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 transition"
                        >
                          <span>رقم</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onDeleteLog(item.id)}
                          title="حذف السجل"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                        >
                          <Trash2 className="w-4 h-4" />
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

      {editingContactId && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <form
            onSubmit={saveContactEditor}
            className="bg-white w-full max-w-md rounded-2xl border border-slate-200 shadow-xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h4 className="text-sm font-bold text-slate-900">
                إضافة / تعديل رقم واتساب والدور
              </h4>
              <button
                type="button"
                onClick={() => setEditingContactId(null)}
                className="text-slate-400 hover:text-slate-700"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">اسم المراجع</label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="مثال: محمود أحمد"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  رقم واتساب أردني
                </label>
                <input
                  dir="ltr"
                  type="tel"
                  required
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  placeholder="079xxxxxxx أو 96279xxxxxxx"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">رقم الدور</label>
                <input
                  dir="ltr"
                  type="text"
                  value={editQueue}
                  onChange={(e) => setEditQueue(e.target.value)}
                  placeholder="مثال: 12"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingContactId(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold border border-slate-300 text-slate-700 hover:bg-slate-50"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 text-white hover:bg-indigo-700"
              >
                حفظ وتفعيل واتساب
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
