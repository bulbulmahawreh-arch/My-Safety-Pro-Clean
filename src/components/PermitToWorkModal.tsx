'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  FileCheck2,
  Plus,
  Trash2,
  ArrowRightCircle,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Download,
  PenTool,
  AlertTriangle,
} from 'lucide-react';
import type { SafetyTask, TaskPriority } from './TasksBoardModal';
import { downloadCsvFile } from '../lib/export-reports';

/**
 * Supported Permit to Work categories in occupational safety operations.
 */
export type PermitCategory =
  | 'Hot Work'
  | 'Working at Height'
  | 'Confined Space'
  | 'Excavation'
  | 'Electrical Isolation';

/**
 * Lifecycle workflow statuses for a work permit.
 */
export type PermitWorkflowStatus =
  | 'Pending Approval'
  | 'Approved'
  | 'Active'
  | 'Closed';

/**
 * Represents a single Permit to Work record stored per workspace.
 */
export interface WorkPermitItem {
  id: string;
  workspaceId: string;
  permitNumber: string;
  title: string;
  category: PermitCategory;
  location: string;
  contractorOrAssignee: string;
  validFrom: string;
  validTo: string;
  precautions: string;
  status: PermitWorkflowStatus;
  approvedBy?: string;
  approvedAt?: string;
  signatureDataUrl?: string;
  createdAt: string;
}

interface PermitToWorkModalProps {
  isOpen: boolean;
  onClose: () => void;
  workspaceId?: string | null;
  workspaceName?: string;
  defaultAssigneeEmail?: string;
  activeRole?: string;
  onPermissionDenied?: (msg: string) => void;
}

const PERMIT_CATEGORIES: { value: PermitCategory; labelAr: string; defaultPriority: TaskPriority }[] = [
  { value: 'Hot Work', labelAr: 'أعمال ساخنة (Hot Work)', defaultPriority: 'Critical' },
  { value: 'Working at Height', labelAr: 'عمل على ارتفاع (Height)', defaultPriority: 'High' },
  { value: 'Confined Space', labelAr: 'أماكن مغلقة (Confined Space)', defaultPriority: 'Critical' },
  { value: 'Excavation', labelAr: 'حفريات (Excavation)', defaultPriority: 'High' },
  { value: 'Electrical Isolation', labelAr: 'عزل كهربائي (LOTO / Electrical)', defaultPriority: 'High' },
];

const PERMIT_STATUSES: PermitWorkflowStatus[] = [
  'Pending Approval',
  'Approved',
  'Active',
  'Closed',
];

function getPermitsStorageKey(workspaceId?: string | null): string {
  return workspaceId ? `mysafety_ptw_${workspaceId}` : 'mysafety_ptw_local';
}

function getTasksStorageKey(workspaceId?: string | null): string {
  return workspaceId ? `mysafety_tasks_${workspaceId}` : 'mysafety_tasks_local';
}

/**
 * Safely reads stored work permits from localStorage for the active workspace.
 */
function readStoredPermits(workspaceId?: string | null): WorkPermitItem[] {
  if (typeof window === 'undefined') return [];
  const key = getPermitsStorageKey(workspaceId);
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as WorkPermitItem[]) : [];
  } catch {
    return [];
  }
}

/**
 * Safely writes work permits to localStorage for the active workspace.
 */
function writeStoredPermits(workspaceId: string | null | undefined, items: WorkPermitItem[]): void {
  if (typeof window === 'undefined') return;
  const key = getPermitsStorageKey(workspaceId);
  try {
    window.localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // Ignore storage quota issues
  }
}

function getStatusBadgeClass(status: PermitWorkflowStatus): string {
  switch (status) {
    case 'Approved':
      return 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40';
    case 'Active':
      return 'bg-sky-500/20 text-sky-300 border border-sky-500/40';
    case 'Closed':
      return 'bg-slate-700/60 text-slate-300 border border-slate-600/60';
    default:
      return 'bg-amber-500/20 text-amber-300 border border-amber-500/40';
  }
}

/**
 * Interactive Permit to Work (PTW) modal supporting permit creation,
 * approval status transitions, filtering, and conversion into safety tasks.
 */
export default function PermitToWorkModal({
  isOpen,
  onClose,
  workspaceId,
  workspaceName,
  defaultAssigneeEmail,
}: PermitToWorkModalProps) {
  const [permits, setPermits] = useState<WorkPermitItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<'ALL' | PermitWorkflowStatus>('ALL');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<PermitCategory>('Hot Work');
  const [location, setLocation] = useState('');
  const [contractorOrAssignee, setContractorOrAssignee] = useState('');
  const [validFrom, setValidFrom] = useState('');
  const [validTo, setValidTo] = useState('');
  const [precautions, setPrecautions] = useState('');
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [signingPermitId, setSigningPermitId] = useState<string | null>(null);
  const [approverName, setApproverName] = useState<string>('');
  const [hasDrawnSignature, setHasDrawnSignature] = useState<boolean>(false);
  const signatureCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef<boolean>(false);

  useEffect(() => {
    if (!isOpen) return;
    setPermits(readStoredPermits(workspaceId));
    setFeedbackMessage(null);
    if (!contractorOrAssignee && defaultAssigneeEmail) {
      setContractorOrAssignee(defaultAssigneeEmail);
    }
  }, [isOpen, workspaceId, defaultAssigneeEmail, contractorOrAssignee]);

  const stats = useMemo(() => {
    const total = permits.length;
    const pending = permits.filter((p) => p.status === 'Pending Approval').length;
    const activeOrApproved = permits.filter(
      (p) => p.status === 'Approved' || p.status === 'Active'
    ).length;
    const closed = permits.filter((p) => p.status === 'Closed').length;
    return { total, pending, activeOrApproved, closed };
  }, [permits]);

  const filteredPermits = useMemo(() => {
    if (statusFilter === 'ALL') return permits;
    return permits.filter((p) => p.status === statusFilter);
  }, [permits, statusFilter]);

  if (!isOpen) return null;

  const handleCreatePermit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setFeedbackMessage('يرجى إدخال عنوان أو وصف تصريح العمل أولاً.');
      return;
    }

    if (validFrom && validTo && new Date(validTo) < new Date(validFrom)) {
      setFeedbackMessage('تاريخ انتهاء الصلاحية يجب أن يكون بعد تاريخ البدء.');
      return;
    }

    try {
      const effectiveWs = workspaceId || 'local';
      const randomSeq = String(Math.floor(1000 + Math.random() * 9000));
      const newPermit: WorkPermitItem = {
        id: 'ptw-' + Date.now(),
        workspaceId: effectiveWs,
        permitNumber: `PTW-${randomSeq}`,
        title: cleanTitle,
        category,
        location: location.trim() || 'موقع العمل الرئيسي',
        contractorOrAssignee:
          contractorOrAssignee.trim() || defaultAssigneeEmail || 'مسؤول السلامة',
        validFrom: validFrom ? validFrom : '',
        validTo: validTo ? validTo : '',
        precautions:
          precautions.trim() ||
          'فحص منطقة العمل، توفير طفاية حريق مناسبة، والتزام كامل بمعدات الوقاية الشخصية.',
        status: 'Pending Approval',
        createdAt: new Date().toISOString(),
      };

      const nextList = [newPermit, ...permits];
      setPermits(nextList);
      writeStoredPermits(workspaceId, nextList);

      setTitle('');
      setLocation('');
      setPrecautions('');
      setFeedbackMessage(`تم إنشاء تصريح العمل رقم (${newPermit.permitNumber}) بنجاح.`);
    } catch {
      setFeedbackMessage('حدث خطأ أثناء حفظ تصريح العمل.');
    }
  };

  const handleStatusChange = (permitId: string, nextStatus: PermitWorkflowStatus) => {
    try {
      const nextList = permits.map((p) =>
        p.id === permitId ? { ...p, status: nextStatus } : p
      );
      setPermits(nextList);
      writeStoredPermits(workspaceId, nextList);
      setFeedbackMessage(`تم تحديث حالة التصريح إلى (${nextStatus}).`);
    } catch {
      setFeedbackMessage('تعذر تحديث حالة التصريح.');
    }
  };

  /**
   * Computes pointer coordinates mapped accurately to the internal canvas resolution.
   */
  const getCanvasPoint = (
    canvas: HTMLCanvasElement,
    e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>
  ) => {
    const rect = canvas.getBoundingClientRect();
    const safeWidth = rect.width || 1;
    const safeHeight = rect.height || 1;
    const scaleX = canvas.width / safeWidth;
    const scaleY = canvas.height / safeHeight;

    if ('touches' in e && e.touches.length > 0) {
      return {
        x: (e.touches[0].clientX - rect.left) * scaleX,
        y: (e.touches[0].clientY - rect.top) * scaleY,
      };
    }

    const mouseEvt = e as React.MouseEvent<HTMLCanvasElement>;
    return {
      x: (mouseEvt.clientX - rect.left) * scaleX,
      y: (mouseEvt.clientY - rect.top) * scaleY,
    };
  };

  const handleStartSignature = (
    e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>
  ) => {
    const canvas = signatureCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const pt = getCanvasPoint(canvas, e);
    isDrawingRef.current = true;
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    setHasDrawnSignature(true);
  };

  const handleMoveSignature = (
    e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>
  ) => {
    if (!isDrawingRef.current) return;
    const canvas = signatureCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const pt = getCanvasPoint(canvas, e);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  };

  const handleEndSignature = () => {
    isDrawingRef.current = false;
  };

  const handleClearSignaturePad = () => {
    const canvas = signatureCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasDrawnSignature(false);
  };

  /**
   * Saves the digital signature (from canvas or generated SVG fallback) and marks
   * the permit as Approved with approver and timestamp metadata.
   */
  const handleConfirmDigitalSignature = () => {
    if (!signingPermitId) return;

    try {
      const signer = approverName.trim() || defaultAssigneeEmail || 'Safety Officer';
      const signedTime = new Date().toLocaleString();
      let signatureUrl = '';

      const canvas = signatureCanvasRef.current;
      if (canvas && hasDrawnSignature && typeof canvas.toDataURL === 'function') {
        try {
          signatureUrl = canvas.toDataURL('image/png');
        } catch {
          signatureUrl = '';
        }
      }

      if (!signatureUrl) {
        const safeLabel = signer.replace(/[<>&"]/g, '');
        const svgMarkup = `<svg xmlns="http://www.w3.org/2000/svg" width="260" height="70" viewBox="0 0 260 70"><rect width="260" height="70" rx="8" fill="#0f172a"/><path d="M18 46 Q 55 14, 92 40 T 165 36 T 235 42" stroke="#34d399" stroke-width="2.5" fill="none" stroke-linecap="round"/><text x="18" y="62" fill="#94a3b8" font-size="11" font-family="sans-serif">${safeLabel}</text></svg>`;
        signatureUrl = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgMarkup);
      }

      const nextList = permits.map((p) =>
        p.id === signingPermitId
          ? {
              ...p,
              status: 'Approved' as PermitWorkflowStatus,
              approvedBy: signer,
              approvedAt: signedTime,
              signatureDataUrl: signatureUrl,
            }
          : p
      );

      setPermits(nextList);
      writeStoredPermits(workspaceId, nextList);
      setSigningPermitId(null);
      setHasDrawnSignature(false);
      setFeedbackMessage(`تم اعتماد التصريح وتوثيق التوقيع الإلكتروني بواسطة (${signer}).`);
    } catch {
      setFeedbackMessage('تعذر حفظ التوقيع الإلكتروني.');
    }
  };

  /**
   * Returns a warning badge if a non-closed permit is expired or expiring within 2 hours.
   */
  const getPermitExpiryBadge = (permit: WorkPermitItem) => {
    if (!permit.validTo || permit.status === 'Closed') return null;
    const endMs = Date.parse(permit.validTo);
    if (Number.isNaN(endMs)) return null;
    const diffHours = (endMs - Date.now()) / (1000 * 60 * 60);
    if (diffHours < 0) {
      return {
        label: 'منتهي الصلاحية!',
        badgeClass: 'bg-rose-950 text-rose-300 border border-rose-600/70 animate-pulse',
      };
    }
    if (diffHours <= 2) {
      return {
        label: 'ينتهي خلال ساعتين',
        badgeClass: 'bg-amber-950 text-amber-300 border border-amber-600/70',
      };
    }
    return null;
  };

  const handleDeletePermit = (permitId: string) => {
    try {
      const nextList = permits.filter((p) => p.id !== permitId);
      setPermits(nextList);
      writeStoredPermits(workspaceId, nextList);
      setFeedbackMessage('تم حذف تصريح العمل.');
    } catch {
      setFeedbackMessage('تعذر حذف تصريح العمل.');
    }
  };

  /**
   * Exports all recorded work permits for the active workspace into a UTF-8 CSV file.
   */
  const handleExportPermitsCsv = () => {
    try {
      if (permits.length === 0) {
        setFeedbackMessage('لا توجد تصاريح عمل مسجلة لتصديرها إلى ملف CSV.');
        return;
      }

      const headers = [
        'Permit Number',
        'Workspace',
        'Title',
        'Category',
        'Location',
        'Assignee / Contractor',
        'Status',
        'Valid From',
        'Valid To',
        'Precautions',
        'Created At',
      ];

      const rows = permits.map((p) => [
        p.permitNumber,
        workspaceName || p.workspaceId || 'local',
        p.title,
        p.category,
        p.location,
        p.contractorOrAssignee,
        p.status,
        p.validFrom || '',
        p.validTo || '',
        p.precautions,
        p.createdAt,
      ]);

      const safeWsSlug =
        (workspaceName || workspaceId || 'workspace')
          .toLowerCase()
          .replace(/[^a-z0-9\u0600-\u06ff]+/g, '-')
          .replace(/^-+|-+$/g, '') || 'workspace';

      downloadCsvFile(`work-permits-${safeWsSlug}.csv`, headers, rows);
      setFeedbackMessage(`تم تصدير (${permits.length}) تصريح عمل إلى ملف CSV بنجاح.`);
    } catch {
      setFeedbackMessage('حدث خطأ أثناء تصدير تصاريح العمل.');
    }
  };

  const handleConvertPermitToTask = (permit: WorkPermitItem) => {
    if (typeof window === 'undefined') return;
    try {
      const categoryMeta = PERMIT_CATEGORIES.find((c) => c.value === permit.category);
      const priority: TaskPriority = categoryMeta ? categoryMeta.defaultPriority : 'High';
      const effectiveWs = workspaceId || 'local';
      const tasksKey = getTasksStorageKey(workspaceId);

      const newTask: SafetyTask = {
        id: 'task-from-ptw-' + Date.now(),
        workspaceId: effectiveWs,
        title: `[${permit.permitNumber} • ${permit.category}] ${permit.title} (${permit.location})`,
        assigneeEmail: permit.contractorOrAssignee || defaultAssigneeEmail || undefined,
        priority,
        status: 'Pending',
        startTime: permit.validFrom || undefined,
        endTime: permit.validTo || undefined,
        proofNote: `PTW Precautions: ${permit.precautions}`,
        createdAt: new Date().toISOString(),
      };

      const raw = window.localStorage.getItem(tasksKey);
      const existing: SafetyTask[] = raw ? JSON.parse(raw) : [];
      const updated = Array.isArray(existing) ? [newTask, ...existing] : [newTask];
      window.localStorage.setItem(tasksKey, JSON.stringify(updated));
      setFeedbackMessage(
        `تم تحويل التصريح (${permit.permitNumber}) إلى مهمة سلامة بأولوية (${priority}).`
      );
    } catch {
      setFeedbackMessage('تعذر تحويل التصريح إلى مهمة.');
    }
  };

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
    >
      <div className="flex max-h-[92vh] w-full max-w-6xl flex-col rounded-2xl border border-slate-700 bg-slate-900 p-5 text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
              <FileCheck2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">
                نظام تصاريح العمل (Permit to Work - PTW)
              </h2>
              <p className="text-xs text-slate-400">
                مساحة العمل: {workspaceName || (workspaceId ? workspaceId : 'Local / All')} • إدارة
                تصاريح الأعمال الخطرة والصلاحية والاعتماد
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[2.5rem] min-w-[2.5rem] items-center justify-center rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            aria-label="إغلاق نظام تصاريح العمل"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* KPI Cards */}
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5">
            <div className="text-[11px] text-slate-400">إجمالي التصاريح</div>
            <div className="mt-1 text-xl font-bold text-white">{stats.total}</div>
          </div>
          <div className="rounded-xl border border-amber-900/50 bg-amber-950/20 p-2.5">
            <div className="text-[11px] text-amber-300">بانتظار الاعتماد</div>
            <div className="mt-1 text-xl font-bold text-amber-300">{stats.pending}</div>
          </div>
          <div className="rounded-xl border border-emerald-900/50 bg-emerald-950/20 p-2.5">
            <div className="text-[11px] text-emerald-300">معتمدة / سارية</div>
            <div className="mt-1 text-xl font-bold text-emerald-400">{stats.activeOrApproved}</div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5">
            <div className="text-[11px] text-slate-400">مغلقة</div>
            <div className="mt-1 text-xl font-bold text-slate-300">{stats.closed}</div>
          </div>
        </div>

        {/* Body: Create Form + Permits List */}
        <div className="mt-4 grid flex-1 grid-cols-1 gap-4 overflow-y-auto pr-1 lg:grid-cols-12">
          {/* Permit Creation Form */}
          <form
            onSubmit={handleCreatePermit}
            className="space-y-2.5 rounded-2xl border border-slate-800 bg-slate-950/60 p-3.5 lg:col-span-5"
          >
            <div className="flex items-center gap-1.5 text-xs font-bold text-white">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              <span>إصدار تصريح عمل جديد</span>
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-slate-400">نوع التصريح</label>
              <select
                value={category}
                onChange={(e) = id="field_121" name="field_121"> setCategory(e.target.value as PermitCategory)}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white focus:border-emerald-500 focus:outline-none"
              >
                {PERMIT_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.labelAr}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-slate-400">وصف العمل المطلوب</label>
              <input
                type="text"
                value={title}
                onChange={(e) = id="field_122" name="field_122"> setTitle(e.target.value)}
                placeholder="مثال: لحام أنابيب في خط الإنتاج رقم 2"
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">الموقع / المنطقة</label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) = id="field_123" name="field_123"> setLocation(e.target.value)}
                  placeholder="مثال: غرفة الغلايات"
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] text-slate-400">المسؤول / المقاول</label>
                <input
                  type="text"
                  value={contractorOrAssignee}
                  onChange={(e) = id="field_124" name="field_124"> setContractorOrAssignee(e.target.value)}
                  placeholder="بريد أو اسم المسؤول"
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">بداية الصلاحية</label>
                <input
                  type="datetime-local"
                  value={validFrom}
                  onChange={(e) = id="field_125" name="field_125"> setValidFrom(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] text-slate-400">نهاية الصلاحية</label>
                <input
                  type="datetime-local"
                  value={validTo}
                  onChange={(e) = id="field_126" name="field_126"> setValidTo(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-slate-400">
                اشتراطات وضوابط السلامة قبل البدء
              </label>
              <input
                type="text"
                value={precautions}
                onChange={(e) = id="field_127" name="field_127"> setPrecautions(e.target.value)}
                placeholder="مثال: عزل الطاقة، مراقب حريق، تهوية ميكانيكية"
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
            >
              <Plus className="h-4 w-4" />
              <span>إصدار التصريح</span>
            </button>
          </form>

          {/* Permits Queue & Filters */}
          <div className="flex flex-col gap-3 rounded-2xl border border-slate-800 bg-slate-950/60 p-3.5 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                <CheckCircle2 className="h-4 w-4 text-sky-400" />
                <span>سجل تصاريح العمل ({filteredPermits.length})</span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportPermitsCsv}
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-700/60 bg-emerald-950/40 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-900/50"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>تصدير CSV</span>
                </button>

                <select
                  value={statusFilter}
                  onChange={(e) = id="field_128" name="field_128"> setStatusFilter(e.target.value as 'ALL' | PermitWorkflowStatus)}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
                >
                  <option value="ALL">جميع الحالات ({permits.length})</option>
                  {PERMIT_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {feedbackMessage && (
              <div className="rounded-xl border border-emerald-800/60 bg-emerald-950/30 px-3 py-2 text-xs text-emerald-300">
                {feedbackMessage}
              </div>
            )}

            {filteredPermits.length === 0 ? (
              <div className="flex flex-1 items-center justify-center py-10 text-center text-xs text-slate-400">
                لا توجد تصاريح عمل مطابقة حالياً. أضف تصريح عمل جديد من النموذج الجانبي.
              </div>
            ) : (
              <div className="max-h-[430px] space-y-2.5 overflow-y-auto pr-0.5">
                {filteredPermits.map((permit) => (
                  <div
                    key={permit.id}
                    className="rounded-xl border border-slate-800 bg-slate-900/90 p-3 text-xs"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-300">
                            {permit.permitNumber}
                          </span>
                          <span className="font-bold text-white">{permit.title}</span>
                        </div>
                        <div className="mt-1 text-[11px] text-slate-400">
                          النوع: <span className="text-sky-300">{permit.category}</span> • الموقع:{' '}
                          <span className="text-slate-200">{permit.location}</span> • المسؤول:{' '}
                          <span className="text-emerald-300">{permit.contractorOrAssignee}</span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {(() => {
                          const exp = getPermitExpiryBadge(permit);
                          return exp ? (
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${exp.badgeClass}`}
                            >
                              <AlertTriangle className="h-3 w-3" />
                              <span>{exp.label}</span>
                            </span>
                          ) : null;
                        })()}
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${getStatusBadgeClass(
                            permit.status
                          )}`}
                        >
                          {permit.status}
                        </span>
                      </div>
                    </div>

                    {(permit.validFrom || permit.validTo) && (
                      <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-slate-400">
                        <Clock className="h-3.5 w-3.5 text-amber-400" />
                        <span>
                          الصلاحية: {permit.validFrom ? permit.validFrom.replace('T', ' ') : '--'}
                          {'  →  '}
                          {permit.validTo ? permit.validTo.replace('T', ' ') : '--'}
                        </span>
                      </div>
                    )}

                    <div className="mt-1.5 text-[11px] text-emerald-300/90">
                      الاشتراطات: {permit.precautions}
                    </div>

                    {permit.signatureDataUrl && (
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-800/50 bg-emerald-950/25 px-2.5 py-1.5 text-[11px]">
                        <div className="text-emerald-200">
                          <span className="font-bold">معتمد إلكترونياً: </span>
                          <span>{permit.approvedBy}</span>
                          {permit.approvedAt ? ` • (${permit.approvedAt})` : ''}
                        </div>
                          {/* eslint-disable-next-line @next/next/no-img-element -- Digital signature data URL */}
                        <img
                          src={permit.signatureDataUrl}
                          alt="Digital Signature"
                          className="h-9 rounded border border-emerald-700/60 bg-slate-950 px-1.5"
                        />
                      </div>
                    )}

                    {signingPermitId === permit.id && (
                      <div className="mt-2.5 space-y-2 rounded-xl border border-emerald-600/60 bg-slate-950 p-3">
                        <div className="flex items-center justify-between text-[11px] font-bold text-emerald-300">
                          <span>ارسم التوقيع الإلكتروني لاعتماد التصريح ({permit.permitNumber})</span>
                          <button
                            type="button"
                            onClick={() => {
                              setSigningPermitId(null);
                              setHasDrawnSignature(false);
                            }}
                            className="text-slate-400 hover:text-white"
                          >
                            إلغاء
                          </button>
                        </div>
                        <input
                          type="text"
                          value={approverName}
                          onChange={(e) = id="field_129" name="field_129"> setApproverName(e.target.value)}
                          placeholder="اسم أو بريد مسؤول الاعتماد"
                          className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-white focus:border-emerald-500 focus:outline-none"
                        />
                        <canvas
                          ref={signatureCanvasRef}
                          width={420}
                          height={110}
                          onMouseDown={handleStartSignature}
                          onMouseMove={handleMoveSignature}
                          onMouseUp={handleEndSignature}
                          onMouseLeave={handleEndSignature}
                          onTouchStart={handleStartSignature}
                          onTouchMove={handleMoveSignature}
                          onTouchEnd={handleEndSignature}
                          className="h-24 w-full cursor-crosshair touch-none rounded-lg border border-dashed border-emerald-500/60 bg-slate-900"
                        />
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={handleClearSignaturePad}
                            className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] text-slate-300 hover:bg-slate-700"
                          >
                            مسح اللوحة
                          </button>
                          <button
                            type="button"
                            onClick={handleConfirmDigitalSignature}
                            className="rounded-lg bg-emerald-600 px-3 py-1 text-[11px] font-bold text-white hover:bg-emerald-500"
                          >
                            تأكيد التوقيع والاعتماد
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <select
                          aria-label={`تغيير حالة التصريح ${permit.permitNumber}`}
                          value={permit.status}
                          onChange={(e) = id="field_130" name="field_130">
                            handleStatusChange(permit.id, e.target.value as PermitWorkflowStatus)
                          }
                          className="rounded-lg border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] text-slate-100 focus:outline-none"
                        >
                          {PERMIT_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>

                        <button
                          type="button"
                          onClick={() => {
                            setSigningPermitId(permit.id);
                            setApproverName(defaultAssigneeEmail || permit.approvedBy || '');
                            setHasDrawnSignature(false);
                          }}
                          className="flex items-center gap-1 rounded-lg bg-emerald-600/20 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-600/30"
                        >
                          <PenTool className="h-3.5 w-3.5" />
                          <span>توقيع واعتماد</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleConvertPermitToTask(permit)}
                          className="flex items-center gap-1 rounded-lg bg-sky-600/20 px-2.5 py-1 text-[11px] font-semibold text-sky-300 hover:bg-sky-600/30"
                        >
                          <ArrowRightCircle className="h-3.5 w-3.5" />
                          <span>تحويل إلى مهمة</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDeletePermit(permit.id)}
                        className="flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-rose-300 hover:bg-rose-950/50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>حذف</span>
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
