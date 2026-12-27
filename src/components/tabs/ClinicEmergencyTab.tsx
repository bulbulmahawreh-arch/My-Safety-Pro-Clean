'use client';

import React, { useMemo, useState, useCallback, useEffect } from 'react';
import {
  Boxes,
  Check,
  ClipboardList,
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
  PackageCheck,
  PhoneCall,
  PlusCircle,
  RotateCcw,
  Search,
  SkipForward,
  Stethoscope,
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
import { ClinicDispensePanel } from '../clinic/ClinicDispensePanel';

export type ClinicSubTab =
  | 'stock_status'
  | 'item_master'
  | 'stock_ledger'
  | 'patient_master'
  | 'patient_visits'
  | 'requisition';

const ClinicSubTabs: Array<{ id: ClinicSubTab; label: string; icon?: React.ReactNode }> = [
  { id: "stock_status", label: "Stock Status" },
  { id: "item_master", label: "Item Master" },
  { id: "stock_ledger", label: "Stock Ledger" },
];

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

interface RequisitionRow {
  id: string;
  itemName: string;
  unit: string;
  availableQty: number;
  reorderPoint: number;
  suggestedQty: number;
  status: 'مطلوب' | 'معتمد' | 'تم الصرف';
}

const STORAGE_CONTACTS_KEY = 'my_safety_pro_clinic_contacts_v2';
const STORAGE_AUDIT_KEY = 'my_safety_pro_clinic_audit_v2';
const STORAGE_QUEUE_ORDER_KEY = 'my_safety_pro_clinic_queue_order_v2';
const STORAGE_REQ_KEY = 'my_safety_pro_clinic_requisitions_v1';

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

const DISPATCH_LABELS: Record<WhatsAppMessageType | 'copy', string> = {
  called: 'نداء الدور',
  near_turn: 'اقتراب الدور',
  follow_up: 'متابعة',
  custom: 'رسالة مخصصة',
  copy: 'نسخ رسالة',
};

const SUB_TABS: Array<{
  id: ClinicSubTab;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'stock_status', label: 'حالة المخزون', subtitle: 'Stock Status', icon: Boxes },
  { id: 'item_master', label: 'دليل الأصناف', subtitle: 'Item Master', icon: PackageCheck },
  { id: 'stock_ledger', label: 'سجل الحركة', subtitle: 'Stock Ledger', icon: ClipboardList },
  { id: 'patient_master', label: 'سجل المرضى', subtitle: 'Patient Master', icon: Users },
  { id: 'patient_visits', label: 'زيارات المرضى', subtitle: 'Patient Visits', icon: Stethoscope },
  { id: 'requisition', label: 'طلبات الشراء', subtitle: 'Requisition', icon: FileDown },
];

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

  const [activeSubTab, setActiveSubTab] = useState<ClinicSubTab>('stock_status');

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
  const [busyRowId, setBusyRowId] = useState<string | null>(null);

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
  const [requisitions, setRequisitions] = useState<RequisitionRow[]>([]);
  const [newReqItem, setNewReqItem] = useState('');
  const [newReqQty, setNewReqQty] = useState('10');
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
      const rawReq = window.localStorage.getItem(STORAGE_REQ_KEY);
      if (rawReq) {
        setRequisitions(JSON.parse(rawReq));
      } else {
        setRequisitions([
          {
            id: 'req-1',
            itemName: 'شاش معقم (Sterile Gauze)',
            unit: 'عبوة',
            availableQty: 14,
            reorderPoint: 20,
            suggestedQty: 25,
            status: 'مطلوب',
          },
          {
            id: 'req-2',
            itemName: 'محلول تعقيم جروح (Antiseptic)',
            unit: 'لتر',
            availableQty: 5,
            reorderPoint: 8,
            suggestedQty: 10,
            status: 'معتمد',
          },
        ]);
      }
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
      window.localStorage.setItem(STORAGE_REQ_KEY, JSON.stringify(requisitions));
    } catch {
      // Ignore storage errors
    }
  }, [contactOverrides, auditHistory, deferredIds, requisitions, storageHydrated]);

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

  const patientDirectory = useMemo(() => {
    const map = new Map<
      string,
      { name: string; phone: string; visits: number; lastVisit: string; lastStatus: ClinicStatus }
    >();
    logs.forEach((raw) => {
      const item = raw as ClinicEntryWithContact;
      const ov = contactOverrides[item.id];
      const name = extractNameFromEntry(item, ov);
      const phone = extractPhoneFromEntry(item, ov);
      const key = `${name}::${phone || item.caseCode}`;
      const existing = map.get(key);
      if (!existing) {
        map.set(key, {
          name,
          phone,
          visits: 1,
          lastVisit: item.createdAt,
          lastStatus: item.status,
        });
      } else {
        existing.visits += 1;
        if (item.createdAt > existing.lastVisit) {
          existing.lastVisit = item.createdAt;
          existing.lastStatus = item.status;
        }
      }
    });
    return Array.from(map.values());
  }, [logs, contactOverrides]);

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

  const handleSafeUpdateStatus = async (id: string, nextStatus: ClinicStatus) => {
    setBusyRowId(id);
    try {
      await onUpdateStatus(id, nextStatus);
      showFeedback(`تم تحديث حالة السجل إلى ${nextStatus}.`);
    } catch {
      showFeedback('تعذر حفظ الحالة، يرجى المحاولة مرة أخرى.');
    } finally {
      setBusyRowId(null);
    }
  };

  const handleSafeDeleteLog = async (id: string) => {
    setBusyRowId(id);
    try {
      await onDeleteLog(id);
      showFeedback('تعذر حفظ الحالة، يرجى المحاولة مرة أخرى.');
    } catch {
      showFeedback('تعذر حفظ الحالة، يرجى المحاولة مرة أخرى.');
    } finally {
      setBusyRowId(null);
    }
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
      showFeedback('تعذر حفظ الحالة، يرجى المحاولة مرة أخرى.');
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
      showFeedback('تعذر حفظ الحالة، يرجى المحاولة مرة أخرى.');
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
    showFeedback('تعذر حفظ الحالة، يرجى المحاولة مرة أخرى.');
    setEditingContactId(null);
  };

  const clearContactOverride = () => {
    if (!editingContactId) return;
    setContactOverrides((prev) => {
      const next = { ...prev };
      delete next[editingContactId];
      return next;
    });
    showFeedback('تعذر حفظ الحالة، يرجى المحاولة مرة أخرى.');
    setEditingContactId(null);
  };

  const prepareWhatsAppPreview = (item: ClinicEntryWithContact, type: WhatsAppMessageType) => {
    const ov = contactOverrides[item.id];
    const phone = extractPhoneFromEntry(item, ov);
    const normalized = normalizePhoneForWhatsApp(phone);
    if (!normalized) {
      showFeedback('تعذر حفظ الحالة، يرجى المحاولة مرة أخرى.');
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
      showFeedback('تعذر حفظ الحالة، يرجى المحاولة مرة أخرى.');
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
      showFeedback('تعذر حفظ الحالة، يرجى المحاولة مرة أخرى.');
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
      .map((row) => row.map((v) => '"' + String(v).replace(/"/g, '""') + '"').join(','))
      .join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `clinic_whatsapp_audit_${todayStr}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleAddRequisition = (e: React.FormEvent) => {
    e.preventDefault();
    const name = sanitizeText(newReqItem).trim();
    const qty = Number(newReqQty);
    if (!name || Number.isNaN(qty) || qty <= 0) {
      showFeedback('تعذر حفظ الحالة، يرجى المحاولة مرة أخرى.');
      return;
    }
    const row: RequisitionRow = {
      id: `req-${Date.now()}`,
      itemName: name,
      unit: 'وحدة',
      availableQty: 0,
      reorderPoint: qty,
      suggestedQty: qty,
      status: 'مطلوب',
    };
    setRequisitions((prev) => [row, ...prev]);
    setNewReqItem('');
    setNewReqQty('10');
    showFeedback('تعذر حفظ الحالة، يرجى المحاولة مرة أخرى.');
  };

  const handleAttachmentChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAttachmentError('');
    try {
      const parsed = await readAttachmentFile(file);
      setAttachment(parsed);
    } catch (err) {
      setAttachmentError(err instanceof Error ? err.message : 'تعذر إرفاق الملف.');
    }
  };

  const handleCreateEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!summary.trim()) {
      showFeedback('تعذر حفظ الحالة، يرجى المحاولة مرة أخرى.');
      return;
    }
    setSubmitting(true);
    try {
      const id = `clinic-${Date.now()}`;
      const caseCode = generateReferenceCode('CLN');
      const entry: ClinicEntryWithContact = {
        id,
        caseCode,
        incidentType,
        locationZone: sanitizeText(locationZone.trim() || 'العيادة الرئيسية'),
        summary: sanitizeText(summary.trim()),
        firstAidGiven: sanitizeText(firstAidGiven.trim() || 'متابعة أولية'),
        followUpDate: followUpDate || undefined,
        status,
        createdAt: new Date().toISOString(),
        attachment,
        fullName: patientName.trim() || undefined,
        phone: patientPhone.trim() || undefined,
        queueNumber: queueNumber.trim() || undefined,
      };
      await onAddLog(entry);
      if (patientName.trim() || patientPhone.trim() || queueNumber.trim()) {
        setContactOverrides((prev) => ({
          ...prev,
          [id]: {
            fullName: patientName.trim() || undefined,
            phone: patientPhone.trim() || undefined,
            queueNumber: queueNumber.trim() || undefined,
          },
        }));
      }
      setLocationZone('');
      setPatientName('');
      setPatientPhone('');
      setQueueNumber('');
      setSummary('');
      setFirstAidGiven('');
      setFollowUpDate('');
      setStatus('Resolved');
      setAttachment(undefined);
      setAttachmentError('');
      setFileInputKey((k) => k + 1);
        showFeedback(`Case ${caseCode} saved.`);
    } catch {
        showFeedback('Saved with warning.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div dir="rtl" className="space-y-5 text-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
            <HeartPulse className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              العيادة والمخزون الطبي (Clinic &amp; Medical Store)
            </h2>
            <p className="text-xs text-slate-500">
              {isPiIntegrationEnabled && piUsername ? `Pi User: @${piUsername} · ` : ''}
              إجمالي الحالات: {stats.total} · بانتظار المتابعة: {stats.followUp} · متأخر اليوم:{' '}
              {stats.overdueToday}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={callNextPatient}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
          >
            <PhoneCall className="h-3.5 w-3.5" />
            نداء التالي
          </button>
          <button
            type="button"
            onClick={() => setBatchModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            جهات الاتصال ({knownContacts.length})
          </button>
          <button
            type="button"
            onClick={() => setAuditModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <History className="h-3.5 w-3.5" />
            سجل التدقيق ({auditHistory.length})
</button>
          <button
            type="button"
            onClick={() => setKioskMode((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Monitor className="h-3.5 w-3.5" />
            {kioskMode ? 'إنهاء العرض' : 'وضع العرض'}
          </button>
          <button
            type="button"
            onClick={() => exportClinicLogsToCsv(logs)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            CSV
          </button>
              <button
                type="button"
                onClick={() =>
                  exportPrintablePdfReport("Clinic Emergency Log", `${todayStr} · Total: ${stats.total}`, ["#", "Case", "Date", "Zone", "Type", "Status", "Summary"], logs.map((item, idx) => [String(idx + 1), item.caseCode || item.id, item.createdAt || "", item.locationZone || "", String(item.incidentType || ""), String(item.status || ""), item.summary || item.firstAidGiven || ""]))
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <FileText className="h-3.5 w-3.5" />
                PDF
              </button>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-2 shadow-sm">
        {ClinicSubTabs.map((tab) => {
          const active = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSubTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                active ? "bg-sky-700 text-white" : "bg-slate-50 text-slate-700 hover:bg-slate-100"
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {(['stock_status', 'item_master', 'stock_ledger'] as ClinicSubTab[]).includes(activeSubTab) && (
        <ClinicDispensePanel
          defaultVisitId={logs[0]?.id ?? ''}
          onDispensed={() => {
            setFeedbackMessage('Inventory and dispensing updated');
          }}
        />
      )}
      {feedbackMessage && (
            <div className="flex items-center justify-between gap-3 rounded-lg border border-sky-200 bg-sky-50 px-4 py-2.5 text-sm text-sky-900">
              <span>{feedbackMessage}</span>
              <button
                type="button"
                onClick={() => setFeedbackMessage('')}
                className="rounded px-2 py-0.5 text-xs font-medium text-sky-700 hover:bg-sky-100"
              >
                X
              </button>
            </div>
          )}
    </div>
  );
}
