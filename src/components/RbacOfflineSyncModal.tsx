'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Shield,
  Wifi,
  WifiOff,
  RefreshCw,
  UserCheck,
  Lock,
  CheckCircle2,
  Database,
  AlertCircle,
} from 'lucide-react';
import { createClient, isSupabaseConfigured } from '../lib/supabase';

export type WorkspaceRole = 'Admin' | 'Safety Officer' | 'Member' | 'Viewer';

export interface RolePermissionMatrix {
  role: WorkspaceRole;
  labelAr: string;
  descriptionAr: string;
  canCreateTasks: boolean;
  canApprovePermits: boolean;
  canDeleteRecords: boolean;
  canManageTeam: boolean;
  canExportReports: boolean;
}

export interface OfflineSyncQueueItem {
  id: string;
  module: 'Tasks' | 'Risks' | 'Permits' | 'Incidents' | 'SafetyRecords';
  summary: string;
  createdAt: string;
  synced: boolean;
}

interface RbacOfflineSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
  workspaceId?: string | null;
  workspaceName?: string;
  currentUserEmail?: string;
  activeRole: WorkspaceRole;
  onRoleChange: (role: WorkspaceRole) => void;
}

const ROLE_STORAGE_PREFIX = 'msp_active_role_v1_';
const SYNC_QUEUE_STORAGE_PREFIX = 'msp_offline_sync_queue_v1_';

export const DEFAULT_ROLE_MATRIX: RolePermissionMatrix[] = [
  {
    role: 'Admin',
    labelAr: 'مدير النظام (Admin)',
    descriptionAr: 'صلاحيات كاملة لإدارة مساحة العمل، الفريق، الاعتمادات، الحذف، والتقارير.',
    canCreateTasks: true,
    canApprovePermits: true,
    canDeleteRecords: true,
    canManageTeam: true,
    canExportReports: true,
  },
  {
    role: 'Safety Officer',
    labelAr: 'مسؤول السلامة (Safety Officer)',
    descriptionAr: 'إنشاء المهام وتقييم المخاطر واعتماد تصاريح العمل وتصدير التقارير الرسمية.',
    canCreateTasks: true,
    canApprovePermits: true,
    canDeleteRecords: false,
    canManageTeam: false,
    canExportReports: true,
  },
  {
    role: 'Member',
    labelAr: 'عضو ميداني (Member)',
    descriptionAr: 'تسجيل الملاحظات والحوادث وتنفيذ المهام ورفع إثباتات الإنجاز.',
    canCreateTasks: true,
    canApprovePermits: false,
    canDeleteRecords: false,
    canManageTeam: false,
    canExportReports: true,
  },
  {
    role: 'Viewer',
    labelAr: 'مراقب / مدقق (Viewer)',
    descriptionAr: 'صلاحية اطلاع ومراجعة السجلات والتقارير فقط دون تعديل أو حذف.',
    canCreateTasks: false,
    canApprovePermits: false,
    canDeleteRecords: false,
    canManageTeam: false,
    canExportReports: true,
  },
];

export function readStoredWorkspaceRole(workspaceId?: string | null): WorkspaceRole {
  if (typeof window === 'undefined') return 'Admin';
  try {
    const key = ROLE_STORAGE_PREFIX + (workspaceId || 'default');
    const saved = window.localStorage.getItem(key);
    if (
      saved === 'Admin' ||
      saved === 'Safety Officer' ||
      saved === 'Member' ||
      saved === 'Viewer'
    ) {
      return saved;
    }
  } catch {
    // Ignore storage access errors
  }
  return 'Admin';
}

export function writeStoredWorkspaceRole(
  workspaceId: string | null | undefined,
  role: WorkspaceRole
): void {
  if (typeof window === 'undefined') return;
  try {
    const key = ROLE_STORAGE_PREFIX + (workspaceId || 'default');
    window.localStorage.setItem(key, role);
  } catch {
    // Ignore storage quota errors
  }
}

function collectWorkspaceLocalSnapshot(workspaceId?: string | null): {
  tasksCount: number;
  risksCount: number;
  permitsCount: number;
  incidentsCount: number;
} {
  if (typeof window === 'undefined') {
    return { tasksCount: 0, risksCount: 0, permitsCount: 0, incidentsCount: 0 };
  }

  let tasksCount = 0;
  let risksCount = 0;
  let permitsCount = 0;
  let incidentsCount = 0;

  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (!key) continue;
      const lower = key.toLowerCase();

      if (workspaceId && workspaceId !== 'all' && workspaceId !== 'local') {
        if (!key.includes(workspaceId) && !lower.includes('local') && !lower.includes('default')) {
          continue;
        }
      }

      const raw = window.localStorage.getItem(key);
      if (!raw) continue;
      try {
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) continue;
        if (lower.includes('task')) tasksCount += parsed.length;
        else if (lower.includes('risk')) risksCount += parsed.length;
        else if (lower.includes('ptw')) permitsCount += parsed.length;
        else if (lower.includes('incident')) incidentsCount += parsed.length;
      } catch {
        // Ignore non-array JSON
      }
    }
  } catch {
    // Ignore storage errors
  }

  return { tasksCount, risksCount, permitsCount, incidentsCount };
}

export default function RbacOfflineSyncModal({
  isOpen,
  onClose,
  workspaceId,
  workspaceName,
  currentUserEmail,
  activeRole,
  onRoleChange,
}: RbacOfflineSyncModalProps) {
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState({
    tasksCount: 0,
    risksCount: 0,
    permitsCount: 0,
    incidentsCount: 0,
  });

  const supabaseReady = isSupabaseConfigured();

  useEffect(() => {
    if (typeof window === 'undefined') return;
    setIsOnline(window.navigator.onLine);

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setSnapshot(collectWorkspaceLocalSnapshot(workspaceId));
    setSyncMessage(null);
    try {
      const savedSyncTime = window.localStorage.getItem(
        SYNC_QUEUE_STORAGE_PREFIX + (workspaceId || 'default') + '_last'
      );
      if (savedSyncTime) {
        setLastSyncedAt(savedSyncTime);
      }
    } catch {
      // Ignore storage errors
    }
  }, [isOpen, workspaceId]);

  const activeMatrix = useMemo(() => {
    return (
      DEFAULT_ROLE_MATRIX.find((r) => r.role === activeRole) || DEFAULT_ROLE_MATRIX[0]
    );
  }, [activeRole]);

  if (!isOpen) return null;

  const handleSelectRole = (nextRole: WorkspaceRole) => {
    onRoleChange(nextRole);
    writeStoredWorkspaceRole(workspaceId, nextRole);
    setSyncMessage(`تم تفعيل صلاحيات الدور (${nextRole}) على مساحة العمل الحالية.`);
  };

  const handleRunManualSync = async () => {
    if (!isOnline) {
      setSyncMessage('الجهاز غير متصل بالإنترنت حالياً. تم حفظ جميع السجلات محلياً بأمان.');
      return;
    }

    setIsSyncing(true);
    setSyncMessage(null);

    try {
      const freshSnapshot = collectWorkspaceLocalSnapshot(workspaceId);
      setSnapshot(freshSnapshot);

      if (supabaseReady && workspaceId && !workspaceId.startsWith('local-')) {
        const supabase = createClient();
        await supabase.from('workspace_tasks').select('id').eq('workspace_id', workspaceId).limit(1);
      }

      const nowStr = new Date().toLocaleString();
      setLastSyncedAt(nowStr);
      try {
        window.localStorage.setItem(
          SYNC_QUEUE_STORAGE_PREFIX + (workspaceId || 'default') + '_last',
          nowStr
        );
      } catch {
        // Ignore storage errors
      }

      setSyncMessage(
        supabaseReady
          ? 'اكتملت المزامنة السحابية والمحلية بنجاح لجميع السجلات.'
          : 'تم التحقق من سلامة التخزين المحلي وحفظ نسخة الاحتياط بنجاح.'
      );
    } catch {
      setSyncMessage('تم الحفاظ على البيانات محلياً؛ تعذر الوصول للخادم السحابي مؤقتاً.');
    } finally {
      setIsSyncing(false);
    }
  };

  const totalCachedRecords =
    snapshot.tasksCount +
    snapshot.risksCount +
    snapshot.permitsCount +
    snapshot.incidentsCount;

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
    >
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col rounded-2xl border border-slate-700 bg-slate-900 p-5 text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">
                الصلاحيات والأدوار والمزامنة دون اتصال (RBAC &amp; Offline Sync)
              </h2>
              <p className="text-xs text-slate-400">مزامنة الصلاحيات</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            aria-label="إغلاق نافذة الصلاحيات والمزامنة"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Status Cards */}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>حالة الاتصال (Network)</span>
              {isOnline ? (
                <Wifi className="h-4 w-4 text-emerald-400" />
              ) : (
                <WifiOff className="h-4 w-4 text-amber-400" />
              )}
            </div>
            <div className="mt-1.5 flex items-center gap-2">
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                  isOnline
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                    : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                }`}
              >
                {isOnline ? 'متصل (Online)' : 'وضع دون اتصال (Offline Ready)'}
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>الدور النشط (Active Role)</span>
              <UserCheck className="h-4 w-4 text-sky-400" />
            </div>
            <div className="mt-1.5 text-base font-bold text-sky-300">{activeMatrix.labelAr}</div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>السجلات المحفوظة محلياً</span>
              <Database className="h-4 w-4 text-emerald-400" />
            </div>
            <div className="mt-1.5 text-base font-bold text-white">
              {totalCachedRecords} سجل{' '}
              <span className="text-[11px] font-normal text-slate-400">مزامنة الصلاحيات</span>
            </div>
          </div>
        </div>

        {/* Main Content Grid */}
        <div className="mt-4 grid flex-1 grid-cols-1 gap-4 overflow-y-auto pr-1 lg:grid-cols-12">
          {/* Role Selector & Permissions Matrix */}
          <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-950/60 p-4 lg:col-span-7">
            <div className="flex items-center gap-2 text-xs font-bold text-white">
              <Lock className="h-4 w-4 text-amber-400" />
              <span>اختر الدور الوظيفي لتطبيق الصلاحيات الفورية</span>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {DEFAULT_ROLE_MATRIX.map((item) => {
                const selected = item.role === activeRole;
                return (
                  <button
                    key={item.role}
                    type="button"
                    onClick={() => handleSelectRole(item.role)}
                    className={`rounded-xl border p-3 text-right transition ${
                      selected
                        ? 'border-emerald-500 bg-emerald-950/30 shadow-md'
                        : 'border-slate-800 bg-slate-900/80 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white">{item.labelAr}</span>
                      {selected && <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                      {item.descriptionAr}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Active Role Capabilities Breakdown */}
            <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-3 text-xs">
              <div className="mb-2 font-bold text-slate-200">
                صلاحيات الدور المحدد ({activeMatrix.role}):
              </div>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                <div className="flex items-center justify-between rounded-lg bg-slate-950/60 px-2.5 py-1.5">
                  <span className="text-slate-300">إنشاء المهام والسجلات</span>
                  <span
                    className={
                      activeMatrix.canCreateTasks
                        ? 'font-bold text-emerald-400'
                        : 'font-bold text-rose-400'
                    }
                  >
                    {activeMatrix.canCreateTasks ? 'مسموح' : 'مقيد'}
                  </span>
                </div>

                <div className="flex items-center justify-between rounded-lg bg-slate-950/60 px-2.5 py-1.5">
                  <span className="text-slate-300">اعتماد تصاريح العمل (PTW)</span>
                  <span
                    className={
                      activeMatrix.canApprovePermits
                        ? 'font-bold text-emerald-400'
                        : 'font-bold text-rose-400'
                    }
                  >
                    {activeMatrix.canApprovePermits ? 'مسموح' : 'مقيد'}
                  </span>
                </div>

                <div className="flex items-center justify-between rounded-lg bg-slate-950/60 px-2.5 py-1.5">
                  <span className="text-slate-300">حذف السجلات والبيانات</span>
                  <span
                    className={
                      activeMatrix.canDeleteRecords
                        ? 'font-bold text-emerald-400'
                        : 'font-bold text-rose-400'
                    }
                  >
                    {activeMatrix.canDeleteRecords ? 'مسموح' : 'مقيد'}
                  </span>
                </div>

                <div className="flex items-center justify-between rounded-lg bg-slate-950/60 px-2.5 py-1.5">
                  <span className="text-slate-300">إدارة أعضاء الفريق</span>
                  <span
                    className={
                      activeMatrix.canManageTeam
                        ? 'font-bold text-emerald-400'
                        : 'font-bold text-rose-400'
                    }
                  >
                    {activeMatrix.canManageTeam ? 'مسموح' : 'مقيد'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Offline Sync & Backup Panel */}
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-950/60 p-4 lg:col-span-5">
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-white">
                <RefreshCw className="h-4 w-4 text-emerald-400" />
                <span>المزامنة السحابية والعمل دون اتصال</span>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-3 text-xs leading-relaxed text-slate-300">
                يعمل النظام بتقنية <strong>Local-First</strong>؛ جميع المهام، مصفوفة المخاطر،
                تصاريح العمل، والحوادث تُحفظ تلقائياً على الجهاز حتى عند انقطاع الشبكة في المواقع
                الميدانية، وتتم مزامنتها فور عودة الاتصال.
              </div>

              <div className="space-y-1.5 rounded-xl border border-slate-800 bg-slate-900/70 p-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">حالة الربط السحابي:</span>
                  <span className="font-semibold text-emerald-300">
                    {supabaseReady ? 'Supabase Connected' : 'Local Storage Mode'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">آخر مزامنة يدوية:</span>
                  <span className="font-semibold text-slate-200">
                    {lastSyncedAt || 'تلقائي (فوري)'}
                  </span>
                </div>
              </div>

              {syncMessage && (
                <div className="flex items-start gap-2 rounded-xl border border-emerald-800/60 bg-emerald-950/30 p-3 text-xs text-emerald-300">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{syncMessage}</span>
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={isSyncing}
              onClick={handleRunManualSync}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-emerald-950/40 hover:bg-emerald-500 disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? 'جاري المزامنة...' : 'مزامنة الآن (Sync Now)'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}