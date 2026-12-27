import { ClinicDispensePanel } from '../clinic/ClinicDispensePanel';
/* eslint-disable @next/next/no-img-element */
'use client';

import React, { useMemo, useState, useCallback, useEffect } from 'react';
import {
  Activity,
  AlertCircle,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FileDown,
  FileText,
  Film,
  HeartPulse,
  History,
  ImagePlus,
  MessageCircle,
  Monitor,
  PhoneCall,
  PlusCircle,
  RotateCcw,
  Search,
  ShieldCheck,
  Siren,
  SkipForward,
  Trash2,
  Users,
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
  userRole?: 'admin' | 'safety_manager' | 'clinic_staff' | 'viewer';
}

type ClinicEntryWithContact = ClinicEmergencyEntry & {
  phone?: string;
  contactPhone?: string;
  patientPhone?: string;
  fullName?: string;
  patientName?: string;
  queueNumber?: number | string;
};

interface ContactOverride {
  fullName?: string;
  phone?: string;
  queueNumber?: string;
}

interface DispatchAuditEntry {
  id: string;
  entryId: string;
  caseCode: string;
  type: WhatsAppMessageType | 'copy';
  channel: 'whatsapp' | 'clipboard';
  sentAt: string;
  phoneNormalized: string;
  fullName: string;
  queueRef: string;
  messagePreview: string;
}

interface PreviewModalState {
  item: ClinicEntryWithContact;
  type: WhatsAppMessageType;
  phone: string;
  fullName: string;
  queueRef: string;
  message: string;
}

const STORAGE_CONTACTS_KEY = 'my_safety_pro_clinic_contacts_v2';
const STORAGE_AUDIT_KEY = 'my_safety_pro_clinic_audit_v2';
const STORAGE_QUEUE_ORDER_KEY = 'my_safety_pro_clinic_queue_order_v2';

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

const DISPATCH_LABELS: Record<WhatsAppMessageType | "copy", string> = {
  called: "نداء الدور",
  near_turn: "اقتراب الدور",
  follow_up: "متابعة",
  custom: "رسالة مخصصة",
  copy: "نسخ رسالة",
};

const MAX_ATTACHMENT_SIZE_MB = 15;

const getTodayDateString = () => new Date().toISOString().slice(0, 10);

const formatTimeShort = () =>
  new Date().toLocaleTimeString('ar-JO', { hour: '2-digit', minute: '2-digit' });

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
  override?: ContactOverride
): string => {
  const direct = override?.phone || item.phone || item.contactPhone || item.patientPhone || '';
  if (direct.trim()) return direct.trim();
  const combinedText = `${item.summary || ''} ${item.firstAidGiven || ''}`;
  const match = combinedText.match(/(?:\+?962|00962|0)?7[789]\d{7}/);
  return match ? match[0] : '';
};

const extractNameFromEntry = (
  item: ClinicEntryWithContact,
  override?: ContactOverride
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

const maskPhoneForViewer = (phone: string): string => {
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 6) return '***';
  return `${digits.slice(0, 5)}***${digits.slice(-2)}`;
};

const buildRichWhatsAppMessage = (params: {
  fullName: string;
  queueRef: string;
  type: WhatsAppMessageType;
  locationZone?: string;
  status?: ClinicStatus;
  followUpDate?: string;
  summary?: string;
}): string => {
  const { fullName, queueRef, type, locationZone, status, followUpDate, summary } = params;
  const locPart = locationZone ? ` (${locationZone})` : '';
  if (type === 'called') {
    return `مرحباً ${fullName}، حان دورك الآن في عيادة السلامة والصحة المهنية${locPart} (رقم الدور: ${queueRef}). يُرجى التفضل بالدخول.`;
  }
  if (type === 'near_turn') {
    return `مرحباً ${fullName}، يقترب دورك قريباً في عيادة السلامة والصحة المهنية${locPart} (رقم الدور: ${queueRef}). يُرجى الاستعداد والتواجد بالقرب من العيادة.`;
  }
  const followDateText = followUpDate ? ` بتاريخ ${followUpDate}` : '';
  const statusText = status ? ` — الحالة: ${status}` : '';
  const summaryText = summary ? ` (${summary})` : '';
  return `مرحباً ${fullName}، نود متابعة حالتك في عيادة السلامة والصحة المهنية${locPart}${followDateText}${statusText}${summaryText}. يُرجى إفادتنا بأي مستجدات.`;
};

export default function ClinicEmergencyTab({
  logs,
  onAddLog,
  onUpdateStatus,
  onDeleteLog,
  piUsername,
  userRole = 'clinic_staff',
}: ClinicEmergencyTabProps) {
  const { flags: featureFlags, isLoaded: flagsLoaded } = useFeatureFlags();
  const isPiIntegrationEnabled = flagsLoaded && featureFlags.piIntegration;
  const canViewFullPhones = userRole !== 'viewer';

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
  const [overdueTodayOnly, setOverdueTodayOnly] = useState(false);
  const [sortByQueue, setSortByQueue] = useState(false);
  const [kioskMode, setKioskMode] = useState(false);

  const [feedbackMessage, setFeedbackMessage] = useState<string>('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [contactOverrides, setContactOverrides] = useState<Record<string, ContactOverride>>({});
  const [auditHistory, setAuditHistory] = useState<DispatchAuditEntry[]>([]);
  const [deferredIds, setDeferredIds] = useState<string[]>([]);
  const [storageHydrated, setStorageHydrated] = useState(false);

  const [editingContactId, setEditingContactId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editQueue, setEditQueue] = useState('');

  const [previewModal, setPreviewModal] = useState<PreviewModalState | null>(null);
  const [auditModalOpen, setAuditModalOpen] = useState(false);
  const [batchModalOpen, setBatchModalOpen] = useState(false);

  useEffect(() => {
    try {
      const rawContacts = window.localStorage.getItem(STORAGE_CONTACTS_KEY);
      if (rawContacts) setContactOverrides(JSON.parse(rawContacts));
      const rawAudit = window.localStorage.getItem(STORAGE_AUDIT_KEY);
      if (rawAudit) setAuditHistory(JSON.parse(rawAudit));
      const rawDeferred = window.localStorage.getItem(STORAGE_QUEUE_ORDER_KEY);
      if (rawDeferred) setDeferredIds(JSON.parse(rawDeferred));
    } catch {
      // Ignore storage errors
    } finally {
      setStorageHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!storageHydrated) return;
    try {
      window.localStorage.setItem(STORAGE_CONTACTS_KEY, JSON.stringify(contactOverrides));
      window.localStorage.setItem(STORAGE_AUDIT_KEY, JSON.stringify(auditHistory.slice(0, 200)));
      window.localStorage.setItem(STORAGE_QUEUE_ORDER_KEY, JSON.stringify(deferredIds));
    } catch {
      // Ignore storage errors
    }
  }, [contactOverrides, auditHistory, deferredIds, storageHydrated]);

  const todayStr = getTodayDateString();

  const isNeedsFollowUp = useCallback(
    (item: ClinicEmergencyEntry) => {
      if (item.status === 'Follow-up' || item.status === 'Escalated') return true;
      if (item.followUpDate && item.followUpDate <= todayStr && item.status !== 'Resolved') return true;
      return false;
    },
    [todayStr]
  );

  const isOverdueToday = useCallback(
    (item: ClinicEmergencyEntry) =>
      Boolean(item.followUpDate && item.followUpDate <= todayStr && item.status !== 'Resolved'),
    [todayStr]
  );

  const lastDispatchByEntry = useMemo(() => {
    const map: Record<string, DispatchAuditEntry> = {};
    for (const entry of auditHistory) {
      if (entry.channel === 'whatsapp' && !map[entry.entryId]) {
        map[entry.entryId] = entry;
      }
    }
    return map;
  }, [auditHistory]);

  const knownContacts = useMemo(() => {
    const list: Array<{ name: string; phone: string }> = [];
    const seen = new Set<string>();
    for (const [id, ov] of Object.entries(contactOverrides)) {
      const norm = normalizePhoneForWhatsApp(ov.phone || '');
      if (norm && !seen.has(norm)) {
        seen.add(norm);
        list.push({ name: ov.fullName || id, phone: ov.phone || norm });
      }
    }
    return list;
  }, [contactOverrides]);

  const stats = useMemo(() => {
    return {
      total: logs.length,
      firstAid: logs.filter((l) => l.incidentType === 'First Aid').length,
      followUp: logs.filter((l) => isNeedsFollowUp(l)).length,
      overdueToday: logs.filter((l) => isOverdueToday(l)).length,
      drills: logs.filter((l) => l.incidentType === 'Emergency Drill').length,
    };
  }, [logs, isNeedsFollowUp, isOverdueToday]);

  const filteredLogs = useMemo(() => {
    const base = logs.filter((item) => {
      const matchesType = typeFilter === 'ALL' || item.incidentType === typeFilter;
      const matchesStatus = statusFilter === 'ALL' || item.status === statusFilter;
      const matchesAction = !needsActionOnly || isNeedsFollowUp(item);
      const matchesOverdue = !overdueTodayOnly || isOverdueToday(item);
      const q = searchQuery.trim().toLowerCase();
      const matchesQuery =
        !q ||
        item.caseCode.toLowerCase().includes(q) ||
        item.locationZone.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.firstAidGiven.toLowerCase().includes(q) ||
        (item.followUpDate || '').toLowerCase().includes(q);
      return matchesType && matchesStatus && matchesAction && matchesOverdue && matchesQuery;
    });

    return [...base].sort((a, b) => {
      const aDeferred = deferredIds.includes(a.id) ? 1 : 0;
      const bDeferred = deferredIds.includes(b.id) ? 1 : 0;
      if (aDeferred !== bDeferred) return aDeferred - bDeferred;

      if (sortByQueue) {
        const qa = Number(contactOverrides[a.id]?.queueNumber ?? (a as ClinicEntryWithContact).queueNumber ?? 9999);
        const qb = Number(contactOverrides[b.id]?.queueNumber ?? (b as ClinicEntryWithContact).queueNumber ?? 9999);
        return (Number.isNaN(qa) ? 9999 : qa) - (Number.isNaN(qb) ? 9999 : qb);
      }
      return 0;
    });
  }, [
    logs,
    typeFilter,
    statusFilter,
    needsActionOnly,
    overdueTodayOnly,
    searchQuery,
    deferredIds,
    sortByQueue,
    contactOverrides,
    isNeedsFollowUp,
    isOverdueToday,
  ]);

  const showFeedback = (msg: string) => {
    setFeedbackMessage(msg);
    window.setTimeout(() => {
      setFeedbackMessage((prev) => (prev === msg ? '' : prev));
    }, 4500);
  };

  const toggleDeferQueue = (id: string) => {
    setDeferredIds((prev) => {
      const exists = prev.includes(id);
      const next = exists ? prev.filter((x) => x !== id) : [...prev, id];
      showFeedback(exists ? 'تمت إعادة السجل إلى ترتيب الدور الطبيعي.' : 'تم نقل المراجع إلى نهاية الدور.');
      return next;
    });
  };

  const callNextPatient = () => {
    const candidate =
      filteredLogs.find((item) => {
        const c = item as ClinicEntryWithContact;
        const phone = extractPhoneFromEntry(c, contactOverrides[c.id]);
        return isNeedsFollowUp(item) && Boolean(normalizePhoneForWhatsApp(phone));
      }) ||
      filteredLogs.find((item) => {
        const c = item as ClinicEntryWithContact;
        const phone = extractPhoneFromEntry(c, contactOverrides[c.id]);
        return Boolean(normalizePhoneForWhatsApp(phone));
      });

    if (!candidate) {
      showFeedback('لا يوجد مراجع برقم واتساب صالح في القائمة الحالية لندائه.');
      return;
    }
    prepareWhatsAppPreview(candidate as ClinicEntryWithContact, 'called');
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
    const norm = normalizePhoneForWhatsApp(editPhone);
    if (!norm) {
      showFeedback('يرجى إدخال رقم موبايل أردني صحيح (مثل 079xxxxxxx أو 96279xxxxxxx).');
      return;
    }
    setContactOverrides((prev) => ({
      ...prev,
      [editingContactId]: {
        fullName: editName.trim() || undefined,
        phone: editPhone.trim(),
        queueNumber: editQueue.trim() || undefined,
      },
    }));
    showFeedback('تم حفظ بيانات التواصل والدور محلياً وتفعيل واتساب.');
    setEditingContactId(null);
  };

  const clearContactOverride = () => {
    if (!editingContactId) return;
    setContactOverrides((prev) => {
      const next = { ...prev };
      delete next[editingContactId];
      return next;
    });
    showFeedback('تم مسح الرقم المخصص لهذا السجل.');
    setEditingContactId(null);
  };

  const prepareWhatsAppPreview = (item: ClinicEntryWithContact, type: WhatsAppMessageType) => {
    const ov = contactOverrides[item.id];
    const phone = extractPhoneFromEntry(item, ov);
    const normalized = normalizePhoneForWhatsApp(phone);
    if (!normalized) {
      showFeedback('تعذر فتح واتساب: لا يوجد رقم هاتف أردني صالح. اضغط «رقم» لإضافته.');
      return;
    }
    const fullName = extractNameFromEntry(item, ov);
    const queueRef = String(ov?.queueNumber || item.queueNumber || item.caseCode);
    const message = buildRichWhatsAppMessage({
      fullName,
      queueRef,
      type,
      locationZone: item.locationZone,
      status: item.status,
      followUpDate: item.followUpDate,
      summary: item.summary,
    });
    setPreviewModal({ item, type, phone, fullName, queueRef, message });
  };

  const confirmAndSendWhatsApp = () => {
    if (!previewModal) return;
    const { item, type, phone, fullName, queueRef, message } = previewModal;
    const normalized = normalizePhoneForWhatsApp(phone);
    if (!normalized) {
      showFeedback('الرقم المدخل غير صالح كرقم أردني.');
      return;
    }
    const url = `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
    const opened = window.open(url, '_blank', 'noopener,noreferrer');
    if (!opened) {
      openWhatsAppNotification(phone, fullName, queueRef, type);
    }

    const record: DispatchAuditEntry = {
      id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      entryId: item.id,
      caseCode: item.caseCode,
      type,
      channel: 'whatsapp',
      sentAt: formatTimeShort(),
      phoneNormalized: normalized,
      fullName,
      queueRef,
      messagePreview: message,
    };
    setAuditHistory((prev) => [record, ...prev]);
    showFeedback(`تم فتح واتساب (${DISPATCH_LABELS[type]}) للمراجع: ${fullName}`);
    setPreviewModal(null);
  };

  const handleCopyMessage = async (item: ClinicEntryWithContact) => {
    const ov = contactOverrides[item.id];
    const phone = extractPhoneFromEntry(item, ov);
    const normalized = normalizePhoneForWhatsApp(phone);
    const fullName = extractNameFromEntry(item, ov);
    const queueRef = String(ov?.queueNumber || item.queueNumber || item.caseCode);
    const type: WhatsAppMessageType =
      item.status === 'Follow-up' || item.status === 'Escalated' ? 'follow_up' : 'called';

    const richMessage = buildRichWhatsAppMessage({
      fullName,
      queueRef,
      type,
      locationZone: item.locationZone,
      status: item.status,
      followUpDate: item.followUpDate,
      summary: item.summary,
    });

    let copied = false;
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(richMessage);
        copied = true;
      }
    } catch {
      copied = false;
    }
    if (!copied) {
      copied = await copyWhatsAppMessage({
        phone: phone || '0790000000',
        fullName,
        queueNumber: queueRef,
        type,
      });
    }

    if (copied) {
      setCopiedId(item.id);
      setAuditHistory((prev) => [
        {
          id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          entryId: item.id,
          caseCode: item.caseCode,
          type: 'copy',
          channel: 'clipboard',
          sentAt: formatTimeShort(),
          phoneNormalized: normalized || '-',
          fullName,
          queueRef,
          messagePreview: richMessage,
        },
        ...prev,
      ]);
      showFeedback(`تم نسخ رسالة الواتساب الخاصة بالسجل ${item.caseCode}.`);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === item.id ? null : prev));
      }, 2000);
    } else {
      showFeedback('تعذر نسخ الرسالة إلى الحافظة.');
    }
  };

  const exportAuditCsv = () => {
    const header = ['الرمز', 'المراجع', 'النوع', 'القناة', 'الوقت', 'الرقم', 'الدور', 'النص'];
    const rows = auditHistory.map((r) => [
      r.caseCode,
      r.fullName,
      DISPATCH_LABELS[r.type],
      r.channel,
      r.sentAt,
      r.phoneNormalized,
      r.queueRef,
      r.messagePreview,
    ]);
    const csv = [header, ...rows]
      .map((row) => row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `clinic_whatsapp_audit_${todayStr}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const batchFollowUpItems = useMemo(() => {
    return filteredLogs
      .filter((item) => isNeedsFollowUp(item))
      .map((raw) => {
        const item = raw as ClinicEntryWithContact;
        const ov = contactOverrides[item.id];
        const phone = extractPhoneFromEntry(item, ov);
        const norm = normalizePhoneForWhatsApp(phone);
        const fullName = extractNameFromEntry(item, ov);
        const queueRef = String(ov?.queueNumber || item.queueNumber || item.caseCode);
        const message = buildRichWhatsAppMessage({
          fullName,
          queueRef,
          type: 'follow_up',
          locationZone: item.locationZone,
          status: item.status,
          followUpDate: item.followUpDate,
          summary: item.summary,
        });
        return {
          item,
          fullName,
          phone,
          norm,
          queueRef,
          message,
          url: norm ? `https://wa.me/${norm}?text=${encodeURIComponent(message)}` : '',
        };
      });
  }, [filteredLogs, contactOverrides, isNeedsFollowUp]);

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
      const mergedFirstAid = [sanitizeText(firstAidGiven), contactNotes].filter(Boolean).join(' — ');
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

  const enrichLogsForExport = (items: ClinicEmergencyEntry[]): ClinicEmergencyEntry[] => {
    return items.map((raw) => {
      const item = raw as ClinicEntryWithContact;
      const ov = contactOverrides[item.id];
      const d = lastDispatchByEntry[item.id];
      const phone = extractPhoneFromEntry(item, ov);
      const name = ov?.fullName || item.fullName || item.patientName;
      const qNum = ov?.queueNumber || item.queueNumber;
      const metaParts = [
        item.firstAidGiven || '',
        name ? `المراجع: ${name}` : '',
        phone ? `هاتف: ${canViewFullPhones ? phone : maskPhoneForViewer(phone)}` : '',
        qNum ? `دور: ${qNum}` : '',
        d ? `آخر واتساب: ${DISPATCH_LABELS[d.type]} (${d.sentAt})` : '',
      ].filter(Boolean);
      return { ...item, firstAidGiven: metaParts.join(' | ') || '-' };
    });
  };

  const handleExportCsv = () => exportClinicLogsToCsv(enrichLogsForExport(filteredLogs));
  const handleExportPdf = () => {
    const enriched = enrichLogsForExport(filteredLogs);
    exportPrintablePdfReport(
      'تقرير العيادة والطوارئ والإسعافات الأولية',
      `تقرير العيادة والطوارئ | الإجمالي: ${enriched.length} | تحتاج متابعة / تصعيد: ${stats.followUp}`,
      ['رمز الحالة', 'التاريخ', 'النوع', 'الموقع', 'الملخص', 'الإسعاف والتواصل', 'موعد المتابعة', 'المرفق', 'الحالة'],
      enriched.map((l) => [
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

  if (kioskMode) {
    const activeQueue = filteredLogs.filter((l) => l.status !== 'Resolved').slice(0, 6);
    return (
      <div className="bg-slate-900 text-white rounded-3xl p-6 space-y-6 border border-slate-700">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-700 pb-4">
          <div className="flex items-center gap-3">
            <Monitor className="w-7 h-7 text-emerald-400" />
            <div>
              <h2 className="text-xl font-extrabold">شاشة انتظار العيادة — غرفة المراجعين</h2>
              <p className="text-xs text-slate-400">عرض أرقام الأدوار النشطة فقط بدون بيانات طبية حساسة</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setKioskMode(false)}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-500 text-slate-950 hover:bg-emerald-400"
          >
            العودة إلى لوحة العيادة
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {activeQueue.length === 0 ? (
            <div className="col-span-full py-12 text-center text-slate-400 text-lg">
              لا يوجد مراجعون في قائمة الانتظار حالياً.
            </div>
          ) : (
            activeQueue.map((raw, idx) => {
              const item = raw as ClinicEntryWithContact;
              const ov = contactOverrides[item.id];
              const qRef = ov?.queueNumber || item.queueNumber || item.caseCode;
              return (
                <div
                  key={item.id}
                  className={`rounded-2xl p-5 border ${
                    idx === 0 ? 'bg-emerald-950/60 border-emerald-400' : 'bg-slate-800/80 border-slate-700'
                  }`}
                >
                  <div className="text-xs font-bold text-emerald-300">
                    {idx === 0 ? 'الدور الحالي' : 'في الانتظار'}
                  </div>
                  <div className="text-4xl font-black mt-2 font-mono">#{qRef}</div>
                  <div className="text-sm text-slate-300 mt-2">{item.locationZone}</div>
                </div>
              );
            })
          )}
        </div>
      </div>
    );
  }

  const liveFormNormalized = normalizePhoneForWhatsApp(patientPhone);

  return (
    <div className="space-y-6">
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">تبويب العيادة والطوارئ</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            إدارة الطابور، نداء واتساب، سجل التدقيق، قائمة المتابعة، وشاشة الانتظار
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={callNextPatient}
            className="inline-flex shrink-0 items-center gap-1.5 px-3.5 py-2 min-h-[2.5rem] rounded-xl text-sm font-bold bg-emerald-600 text-white hover:bg-emerald-700 transition"
          >
            <Users className="w-4 h-4" />
            نداء التالي
          </button>
          <button
            type="button"
            onClick={() => setBatchModalOpen(true)}
            className="inline-flex shrink-0 items-center gap-1.5 px-3.5 py-2 min-h-[2.5rem] rounded-xl text-sm font-semibold bg-amber-600 text-white hover:bg-amber-700 transition"
          >
            <MessageCircle className="w-4 h-4" />
            قائمة المتابعة ({batchFollowUpItems.length})
          </button>
          <button
            type="button"
            onClick={() => setAuditModalOpen(true)}
            className="inline-flex shrink-0 items-center gap-1.5 px-3.5 py-2 min-h-[2.5rem] rounded-xl text-sm font-semibold bg-indigo-600 text-white hover:bg-indigo-700 transition"
          >
            <History className="w-4 h-4" />
            سجل التواصل ({auditHistory.length})
          </button>
          <button
            type="button"
            onClick={() => setKioskMode(true)}
            className="inline-flex shrink-0 items-center gap-1.5 px-3.5 py-2 min-h-[2.5rem] rounded-xl text-sm font-semibold bg-slate-900 text-white hover:bg-slate-800 transition"
          >
            <Monitor className="w-4 h-4" />
            شاشة الانتظار
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex shrink-0 items-center gap-1.5 px-3.5 py-2 min-h-[2.5rem] rounded-xl text-sm font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 transition"
          >
            <FileDown className="w-4 h-4" />
            CSV ({filteredLogs.length})
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex shrink-0 items-center gap-1.5 px-3.5 py-2 min-h-[2.5rem] rounded-xl text-sm font-semibold bg-slate-100 text-slate-800 border border-slate-200 hover:bg-slate-200 transition"
          >
            <FileText className="w-4 h-4" />
            PDF
          </button>
        </div>
      </div>

      {feedbackMessage && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-2xl px-4 py-3 text-xs font-bold flex items-center justify-between gap-2">
          <span>{feedbackMessage}</span>
          <button type="button" onClick={() => setFeedbackMessage('')} aria-label="إغلاق التنبيه">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {stats.overdueToday > 0 && (
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2.5 text-rose-900 text-sm font-bold">
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
            <span>تنبيه عاجل: يوجد {stats.overdueToday} سجل متأخر أو مستحق المتابعة اليوم.</span>
          </div>
          <button
            type="button"
            onClick={() => setOverdueTodayOnly((prev) => !prev)}
            className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-rose-600 text-white hover:bg-rose-700 transition self-start sm:self-auto"
          >
            {overdueTodayOnly ? 'عرض الكل' : `عرض المتأخر اليوم (${stats.overdueToday})`}
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500">إجمالي السجلات</p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1">{stats.total}</p>
          </div>
          <Activity className="w-6 h-6 text-slate-600" />
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500">حالات إسعاف أولي</p>
            <p className="text-2xl font-extrabold text-rose-600 mt-1">{stats.firstAid}</p>
          </div>
          <HeartPulse className="w-6 h-6 text-rose-600" />
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500">تحتاج متابعة / متأخر اليوم</p>
            <p className="text-2xl font-extrabold text-amber-600 mt-1">
              {stats.followUp} <span className="text-xs text-rose-600">({stats.overdueToday} اليوم)</span>
            </p>
          </div>
          <CalendarClock className="w-6 h-6 text-amber-600" />
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500">تمارين الطوارئ</p>
            <p className="text-2xl font-extrabold text-emerald-600 mt-1">{stats.drills}</p>
          </div>
          <Siren className="w-6 h-6 text-emerald-600" />
        </div>
      </div>

      <form onSubmit={handleSubmit} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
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
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm bg-white"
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
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">حالة المتابعة</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as ClinicStatus)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm bg-white"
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
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
            {knownContacts.length > 0 && (
              <div className="mt-1 flex flex-wrap gap-1">
                {knownContacts.slice(0, 3).map((kc) => (
                  <button
                    key={kc.phone}
                    type="button"
                    onClick={() => {
                      setPatientName(kc.name);
                      setPatientPhone(kc.phone);
                    }}
                    className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700"
                  >
                    {kc.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">رقم واتساب المراجع (أردني)</label>
            <input
              dir="ltr"
              type="tel"
              value={patientPhone}
              onChange={(e) => setPatientPhone(e.target.value)}
              placeholder="079xxxxxxx أو 96279xxxxxxx"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
            {patientPhone.trim() && (
              <div className={`mt-1 text-[11px] font-semibold ${liveFormNormalized ? 'text-emerald-700' : 'text-rose-600'}`}>
                {liveFormNormalized ? `الصيغة الدولية: +${liveFormNormalized}` : 'صيغة رقم أردني غير مكتملة'}
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">رقم الدور (اختياري)</label>
            <input
              dir="ltr"
              type="text"
              value={queueNumber}
              onChange={(e) => setQueueNumber(e.target.value)}
              placeholder="مثال: 12"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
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
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">موعد المتابعة / الاستحقاق</label>
            <input
              dir="ltr"
              type="date"
              value={followUpDate}
              onChange={(e) => setFollowUpDate(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm bg-white"
            />
          </div>
          <div className="md:col-span-3">
            <label className="block text-xs font-bold text-slate-700 mb-1.5">الإسعاف أو التجهيز المقدم</label>
            <input
              type="text"
              value={firstAidGiven}
              onChange={(e) => setFirstAidGiven(e.target.value)}
              placeholder="مثال: تعقيم وضماد / فحص حقيبة الطوارئ"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>

          <div className="md:col-span-3 border-t border-slate-100 pt-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700">
                <ImagePlus className="w-4 h-4 text-rose-600" />
                إرفاق صورة أو فيديو (حد أقصى {MAX_ATTACHMENT_SIZE_MB}MB)
              </label>
              {attachment && (
                <button type="button" onClick={clearAttachment} className="text-xs font-semibold text-rose-600">
                  إزالة المرفق
                </button>
              )}
            </div>
            <input
              key={fileInputKey}
              type="file"
              accept="image/*,video/*"
              onChange={handleAttachmentChange}
              className="block w-full text-xs text-slate-600 file:ml-3 file:py-2 file:px-3.5 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-rose-50 file:text-rose-700 border border-slate-300 rounded-xl p-1.5 bg-white"
            />
            {attachmentError && <p className="text-xs font-semibold text-rose-600">{attachmentError}</p>}
          </div>

          <div className="md:col-span-3 flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-50"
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
            placeholder="بحث في سجلات العيادة..."
            className="w-full rounded-xl border border-slate-300 pr-10 pl-3.5 py-2 text-sm"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as 'ALL' | ClinicCaseType)}
          className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm bg-white"
        >
          <option value="ALL">فلترة النوع: كل الأنواع</option>
          <option value="First Aid">إسعاف أولي</option>
          <option value="Emergency Drill">تمرين طوارئ</option>
          <option value="Medical Check">فحص / متابعة</option>
          <option value="Supply Stock">مستلزمات العيادة</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'ALL' | ClinicStatus)}
          className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm bg-white"
        >
          <option value="ALL">فلترة الحالة: كل الحالات</option>
          <option value="Resolved">Resolved</option>
          <option value="Follow-up">Follow-up</option>
          <option value="Escalated">Escalated</option>
        </select>

        <div className="md:col-span-4 flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setNeedsActionOnly((prev) => !prev)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                needsActionOnly ? 'bg-amber-600 text-white border-amber-600' : 'bg-white text-slate-700 border-slate-300'
              }`}
            >
              المحتاجة للمتابعة ({stats.followUp})
            </button>
            <button
              type="button"
              onClick={() => setOverdueTodayOnly((prev) => !prev)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                overdueTodayOnly ? 'bg-rose-600 text-white border-rose-600' : 'bg-white text-slate-700 border-slate-300'
              }`}
            >
              متأخر اليوم ({stats.overdueToday})
            </button>
            <button
              type="button"
              onClick={() => setSortByQueue((prev) => !prev)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                sortByQueue ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-slate-700 border-slate-300'
              }`}
            >
              فرز حسب رقم الدور
            </button>
          </div>
          <span className="text-xs text-slate-500">عدد النتائج المعروضة: {filteredLogs.length}</span>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
        <table className="w-full text-sm text-right">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold">
            <tr>
              <th className="py-3.5 px-4 whitespace-nowrap">الرمز / الدور</th>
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
                const lastDispatch = lastDispatchByEntry[item.id];
                const actionNeeded = isNeedsFollowUp(item);
                const overdue = isOverdueToday(item);
                const isDeferred = deferredIds.includes(item.id);
                const extractedPhone = extractPhoneFromEntry(item, ov);
                const hasValidPhone = Boolean(normalizePhoneForWhatsApp(extractedPhone));
                const hasSavedOverride = Boolean(ov?.phone);
                const queueDisplay = ov?.queueNumber || item.queueNumber;

                return (
                  <tr
                    key={item.id}
                    className={`transition-colors ${
                      overdue ? 'bg-rose-50/40' : actionNeeded ? 'bg-amber-50/40' : 'hover:bg-slate-50/80'
                    }`}
                  >
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-700 whitespace-nowrap">
                      <div>{item.caseCode}</div>
                      {queueDisplay && <div className="text-[11px] text-indigo-700">دور: #{queueDisplay}</div>}
                    </td>
                    <td className="py-3 px-4 text-xs whitespace-nowrap">
                      <div className="text-slate-600">{item.createdAt}</div>
                      {item.followUpDate && (
                        <div className={`mt-0.5 font-semibold ${overdue ? 'text-rose-700' : 'text-amber-700'}`}>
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
                        {overdue && (
                          <span className="inline-flex px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-800">
                            متأخر
                          </span>
                        )}
                        {isDeferred && (
                          <span className="inline-flex px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-200 text-slate-700">
                            مؤجل
                          </span>
                        )}
                      </div>
                      {lastDispatch && (
                        <div className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                          <Clock className="w-3 h-3" />
                          <span>
                            آخر واتساب: {DISPATCH_LABELS[lastDispatch.type]} ({lastDispatch.sentAt})
                          </span>
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {item.attachment ? (
                        item.attachment.type === 'image' ? (
                          <a href={item.attachment.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600">
                            <img src={item.attachment.url} alt={item.attachment.name} className="w-8 h-8 rounded object-cover border" />
                            <span>صورة</span>
                          </a>
                        ) : (
                          <a href={item.attachment.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600">
                            <Film className="w-4 h-4" />
                            <span>فيديو</span>
                          </a>
                        )
                      ) : (
                        <span className="text-xs text-slate-400">-</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      <div>{item.firstAidGiven || '-'}</div>
                      {extractedPhone && (
                        <div className="text-[11px] text-slate-500 font-mono" dir="ltr">
                          {canViewFullPhones ? extractedPhone : maskPhoneForViewer(extractedPhone)}
                        </div>
                      )}
                    </td>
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
                          onClick={() => prepareWhatsAppPreview(item, 'called')}
                          disabled={!hasValidPhone}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 disabled:opacity-40"
                        >
                          <PhoneCall className="w-3.5 h-3.5" />
                          <span>نداء</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => prepareWhatsAppPreview(item, 'near_turn')}
                          disabled={!hasValidPhone}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-sky-50 text-sky-700 border border-sky-200 disabled:opacity-40"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>قريب</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => prepareWhatsAppPreview(item, 'follow_up')}
                          disabled={!hasValidPhone}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200 disabled:opacity-40"
                        >
                          <span>متابعة</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopyMessage(item)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-slate-50 text-slate-700 border border-slate-200"
                        >
                          {copiedId === item.id ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>{copiedId === item.id ? 'نُسخ' : 'نسخ'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleDeferQueue(item.id)}
                          title={isDeferred ? 'إعادة الدور' : 'تأجيل إلى نهاية الدور'}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                        >
                          {isDeferred ? <RotateCcw className="w-3.5 h-3.5" /> : <SkipForward className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => openContactEditor(item)}
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold border ${
                            hasSavedOverride
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                          }`}
                        >
                          <span>{hasSavedOverride ? 'رقم ✓' : 'رقم'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteLog(item.id)}
                          title="حذف السجل"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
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
          <form onSubmit={saveContactEditor} className="bg-white w-full max-w-md rounded-2xl border p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b pb-3">
              <h4 className="text-sm font-bold text-slate-900">إضافة / تعديل رقم واتساب والدور</h4>
              <button type="button" onClick={() => setEditingContactId(null)}><X className="w-4 h-4" /></button>
            </div>
            <div className="space-y-3">
              <input type="text" value={editName} onChange={(e) => setEditName(e.target.value)} placeholder="اسم المراجع" className="w-full rounded-xl border px-3 py-2 text-sm" />
              <input dir="ltr" type="tel" required value={editPhone} onChange={(e) => setEditPhone(e.target.value)} placeholder="079xxxxxxx أو 96279xxxxxxx" className="w-full rounded-xl border px-3 py-2 text-sm" />
              {editPhone.trim() && (
                <div className={`text-[11px] font-semibold ${normalizePhoneForWhatsApp(editPhone) ? 'text-emerald-700' : 'text-rose-600'}`}>
                  {normalizePhoneForWhatsApp(editPhone) ? `صالح: +${normalizePhoneForWhatsApp(editPhone)}` : 'رقم أردني غير صالح'}
                </div>
              )}
              <input dir="ltr" type="text" value={editQueue} onChange={(e) => setEditQueue(e.target.value)} placeholder="رقم الدور" className="w-full rounded-xl border px-3 py-2 text-sm" />
            </div>
            <div className="flex items-center justify-between pt-2">
              <button type="button" onClick={clearContactOverride} className="text-xs font-bold text-rose-600">مسح الرقم</button>
              <div className="flex gap-2">
                <button type="button" onClick={() => setEditingContactId(null)} className="px-4 py-2 rounded-xl text-xs font-bold border">إلغاء</button>
                <button type="submit" className="px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 text-white">حفظ</button>
              </div>
            </div>
          </form>
        </div>
      )}

      {previewModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-lg rounded-2xl border p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b pb-3">
              <h4 className="text-sm font-bold text-slate-900">معاينة رسالة واتساب — {DISPATCH_LABELS[previewModal.type]}</h4>
              <button type="button" onClick={() => setPreviewModal(null)}><X className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <input type="text" value={previewModal.fullName} onChange={(e) => setPreviewModal((p) => (p ? { ...p, fullName: e.target.value } : null))} className="rounded-xl border px-3 py-1.5" />
              <input dir="ltr" type="tel" value={previewModal.phone} onChange={(e) => setPreviewModal((p) => (p ? { ...p, phone: e.target.value } : null))} className="rounded-xl border px-3 py-1.5" />
            </div>
            <textarea rows={4} value={previewModal.message} onChange={(e) => setPreviewModal((p) => (p ? { ...p, message: e.target.value } : null))} className="w-full rounded-xl border p-3 text-sm" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setPreviewModal(null)} className="px-4 py-2 rounded-xl text-xs font-bold border">إلغاء</button>
              <button type="button" onClick={confirmAndSendWhatsApp} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 text-white">
                <ExternalLink className="w-3.5 h-3.5" />
                <span>فتح واتساب وإرسال</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {auditModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-2xl rounded-2xl border p-5 space-y-4 shadow-xl max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between border-b pb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-indigo-600" />
                <h4 className="text-sm font-bold text-slate-900">سجل التدقيق والتواصل ({auditHistory.length})</h4>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={exportAuditCsv} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 text-white">
                  <Download className="w-3.5 h-3.5" />
                  <span>تصدير CSV</span>
                </button>
                <button type="button" onClick={() => setAuditModalOpen(false)}><X className="w-4 h-4" /></button>
              </div>
            </div>
            <div className="overflow-y-auto divide-y text-xs">
              {auditHistory.length === 0 ? (
                <p className="py-8 text-center text-slate-500">لا توجد محاولات تواصل مسجلة بعد.</p>
              ) : (
                auditHistory.map((row) => (
                  <div key={row.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                    <div>
                      <span className="font-bold text-slate-900">{row.fullName}</span>{' '}
                      <span className="text-slate-500 font-mono">({row.caseCode} • #{row.queueRef})</span>
                      <div className="text-slate-600 mt-0.5">{row.messagePreview}</div>
                    </div>
                    <div className="text-left font-mono text-[11px] text-indigo-700 shrink-0">
                      {DISPATCH_LABELS[row.type]} • {row.sentAt}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {batchModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-2xl rounded-2xl border p-5 space-y-4 shadow-xl max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between border-b pb-3">
              <h4 className="text-sm font-bold text-slate-900">قائمة المتابعة المنسّقة ({batchFollowUpItems.length})</h4>
              <button type="button" onClick={() => setBatchModalOpen(false)}><X className="w-4 h-4" /></button>
            </div>
            <div className="overflow-y-auto divide-y text-xs">
              {batchFollowUpItems.length === 0 ? (
                <p className="py-8 text-center text-slate-500">لا توجد حالات متابعة حالياً.</p>
              ) : (
                batchFollowUpItems.map((b) => (
                  <div key={b.item.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <div className="font-bold text-slate-900">{b.fullName} — {b.item.caseCode}</div>
                      <div className="text-slate-500 font-mono" dir="ltr">
                        {b.phone ? (canViewFullPhones ? b.phone : maskPhoneForViewer(b.phone)) : 'بدون رقم'}
                      </div>
                    </div>
                    {b.url ? (
                      <a
                        href={b.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 text-white"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>فتح واتساب</span>
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setBatchModalOpen(false);
                          openContactEditor(b.item);
                        }}
                        className="px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200"
                      >
                        إضافة رقم
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    
      <section className="mt-6">
        <ClinicDispensePanel />
      </section>
    </div>
  );
}
