$ErrorActionPreference = "Stop"

try {
  $projectRoot = Get-Location
  $pagePath = Join-Path $projectRoot "src\app\page.tsx"

  $cleanPageTsx = @'
'use client';

import React, { useEffect, useState } from 'react';
import {
  Cloud,
  HardDrive,
  Sparkles,
  BellRing,
} from 'lucide-react';
import KpiReportsModal from '@/components/KpiReportsModal';
import InteractiveRiskMatrixModal from '@/components/InteractiveRiskMatrixModal';
import PermitToWorkModal from '@/components/PermitToWorkModal';
import IncidentNearMissModal from '@/components/IncidentNearMissModal';
import QrFieldInspectionModal from '@/components/QrFieldInspectionModal';
import RbacOfflineSyncModal, {
  readStoredWorkspaceRole,
  type WorkspaceRole,
} from '@/components/RbacOfflineSyncModal';
import BrandLogo from '../components/BrandLogo';
import AuthAccountModal, {
  readSavedAccount,
  type ActiveAccountUser,
} from '../components/AuthAccountModal';
import TeamMembersModal from '../components/TeamMembersModal';
import TasksBoardModal from '../components/TasksBoardModal';
import { useLanguage } from '../i18n/LanguageContext';
import SafetyRecordsTab from '../components/tabs/SafetyRecordsTab';
import ClinicEmergencyTab from '../components/tabs/ClinicEmergencyTab';
import PermitsEquipmentTab from '../components/tabs/PermitsEquipmentTab';
import TrainingAwarenessTab from '../components/tabs/TrainingAwarenessTab';
import RiskAnalysisTab from '../components/tabs/RiskAnalysisTab';
import SettingsZonesTab from '../components/tabs/SettingsZonesTab';
import ReadyFormsHubTab from '../components/tabs/ReadyFormsHubTab';
import { isSupabaseConfigured } from '../lib/supabase';
import {
  loadSafetyRecords,
  addSafetyRecord,
  updateSafetyStatus,
  deleteSafetyRecord,
  loadClinicLogs,
  addClinicLog,
  updateClinicStatus,
  deleteClinicLog,
  loadUserWorkspaces,
  createWorkspace,
  type WorkspaceItem,
  loadDepartments,
  saveDepartments,
  loadZones,
  saveZones,
  loadVehicleInspections,
  saveVehicleInspections,
  loadWorkPermits,
  saveWorkPermits,
  loadFireAlarms,
  saveFireAlarms,
  loadTrainingSessions,
  saveTrainingSessions,
  loadRiskAssessments,
  saveRiskAssessments,
} from '../services/safetyStorageService';
import type {
  SafetyRecord,
  ClinicEmergencyEntry,
  PiSessionInfo,
  MainMenuKey,
  DepartmentItem,
  ZoneItem,
  VehicleInspectionEntry,
  WorkPermitEntry,
  FireAlarmEntry,
  TrainingSessionEntry,
  RiskAssessmentEntry,
} from '../types/safety';

type ExtendedMenuKey = MainMenuKey | 'ready_forms';

interface PiAuthResult {
  user?: {
    username?: string;
    uid?: string;
  };
}

interface PiSdk {
  authenticate: (
    scopes: string[],
    onIncompletePaymentFound: (payment: unknown) => void
  ) => Promise<PiAuthResult>;
}

const ACTIVE_WORKSPACE_STORAGE_KEY = 'msp_active_workspace_id';
const LOCAL_WORKSPACES_STORAGE_KEY = 'msp_local_workspaces_v1';

export default function HomePage() {
  const { t, toggleLocale } = useLanguage();

  const [isClientMounted, setIsClientMounted] = useState(false);
  const [activeMenu, setActiveMenu] = useState<ExtendedMenuKey>('safety_risk');

  const [safetyRecords, setSafetyRecords] = useState<SafetyRecord[]>([]);
  const [clinicLogs, setClinicLogs] = useState<ClinicEmergencyEntry[]>([]);
  const [departments, setDepartments] = useState<DepartmentItem[]>([]);
  const [zones, setZones] = useState<ZoneItem[]>([]);
  const [vehicles, setVehicles] = useState<VehicleInspectionEntry[]>([]);
  const [permits, setPermits] = useState<WorkPermitEntry[]>([]);
  const [alarms, setAlarms] = useState<FireAlarmEntry[]>([]);
  const [trainings, setTrainings] = useState<TrainingSessionEntry[]>([]);
  const [risks, setRisks] = useState<RiskAssessmentEntry[]>([]);

  const [dataSource, setDataSource] = useState<'supabase' | 'local'>('local');
  const [piSession, setPiSession] = useState<PiSessionInfo>({ connected: false });
  const [statusBanner, setStatusBanner] = useState<string>('');
  const [workspaces, setWorkspaces] = useState<WorkspaceItem[]>([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string | null>(null);
  const [newWorkspaceName, setNewWorkspaceName] = useState<string>('');
  const [currentAccount, setCurrentAccount] = useState<ActiveAccountUser | null>(null);
  const [activeRole, setActiveRole] = useState<WorkspaceRole>('Admin');

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [teamModalOpen, setTeamModalOpen] = useState(false);
  const [tasksModalOpen, setTasksModalOpen] = useState(false);
  const [kpiModalOpen, setKpiModalOpen] = useState(false);
  const [riskMatrixModalOpen, setRiskMatrixModalOpen] = useState(false);
  const [ptwModalOpen, setPtwModalOpen] = useState(false);
  const [incidentsModalOpen, setIncidentsModalOpen] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [rbacSyncModalOpen, setRbacSyncModalOpen] = useState(false);
  const [deadlineAlertsSummary, setDeadlineAlertsSummary] = useState<{
    overdue: number;
    dueSoon: number;
    sampleTitles: string[];
  }>({ overdue: 0, dueSoon: 0, sampleTitles: [] });

  const supabaseReady = isSupabaseConfigured();

  useEffect(() => {
    setIsClientMounted(true);
    try {
      const savedUser = readSavedAccount();
      if (savedUser) {
        setCurrentAccount(savedUser);
      }
      const savedWsId = window.localStorage.getItem(ACTIVE_WORKSPACE_STORAGE_KEY);
      if (savedWsId) {
        setActiveWorkspaceId(savedWsId);
        setActiveRole(readStoredWorkspaceRole(savedWsId));
      } else {
        setActiveRole(readStoredWorkspaceRole(null));
      }
    } catch {
      // Ignore storage access restrictions
    }
  }, []);

  useEffect(() => {
    let isActive = true;

    async function loadWorkspaceAndRecords() {
      try {
        setDepartments(loadDepartments());
        setZones(loadZones());
        setVehicles(loadVehicleInspections());
        setPermits(loadWorkPermits());
        setAlarms(loadFireAlarms());
        setTrainings(loadTrainingSessions());
        setRisks(loadRiskAssessments());

        let localList: WorkspaceItem[] = [];
        if (typeof window !== 'undefined') {
          try {
            const rawLocal = window.localStorage.getItem(LOCAL_WORKSPACES_STORAGE_KEY);
            if (rawLocal) {
              const parsed = JSON.parse(rawLocal);
              if (Array.isArray(parsed)) {
                localList = parsed;
              }
            }
          } catch {
            // Ignore malformed local workspace data
          }
        }

        if (isActive && localList.length > 0) {
          setWorkspaces(localList);
        }

        loadUserWorkspaces()
          .then((remoteList) => {
            if (!isActive) return;
            const mapById = new Map<string, WorkspaceItem>();
            for (const item of localList) {
              mapById.set(item.id, item);
            }
            for (const item of remoteList) {
              mapById.set(item.id, item);
            }
            const merged = Array.from(mapById.values());
            if (merged.length > 0) {
              setWorkspaces(merged);
            }
          })
          .catch(() => {
            // Keep local workspaces if remote fetch fails
          });

        const [safetyRes, clinicRes] = await Promise.all([
          loadSafetyRecords(activeWorkspaceId ?? undefined),
          loadClinicLogs(activeWorkspaceId ?? undefined),
        ]);

        if (!isActive) return;

        setSafetyRecords(safetyRes.records);
        setClinicLogs(clinicRes.logs);

        const hasSupabaseSource =
          supabaseReady &&
          (safetyRes.source === 'supabase' || clinicRes.source === 'supabase');
        setDataSource(hasSupabaseSource ? 'supabase' : 'local');
      } catch {
        if (!isActive) return;
        setDataSource('local');
      }
    }

    void loadWorkspaceAndRecords();

    return () => {
      isActive = false;
    };
  }, [supabaseReady, activeWorkspaceId]);

  const activeWorkspaceObj = workspaces.find((w) => w.id === activeWorkspaceId);
  const activeWorkspaceLabel = activeWorkspaceObj
    ? activeWorkspaceObj.name
    : activeWorkspaceId || 'All / Local';

  const handleConnectPi = async () => {
    if (typeof window === 'undefined') return;
    const pi = (window as unknown as { Pi?: PiSdk }).Pi;

    if (pi && typeof pi.authenticate === 'function') {
      try {
        const auth = await pi.authenticate(['username'], () => {});
        setPiSession({
          connected: true,
          username: auth.user?.username ?? 'PiMember',
          uid: auth.user?.uid,
        });
        setStatusBanner(`Pi Network (${auth.user?.username ?? ''})`);
        return;
      } catch {
        setStatusBanner(t.common.savedSuccess);
        return;
      }
    }

    setPiSession({
      connected: true,
      username: 'Preview-User',
      uid: 'local-preview',
    });
    setStatusBanner('Pi SDK');
  };

  const handleAddSafety = async (record: SafetyRecord) => {
    if (activeRole === 'Viewer') {
      setStatusBanner('صلاحية Viewer تسمح بالعرض فقط ولا تسمح بإضافة سجلات.');
      return;
    }
    const result = await addSafetyRecord(record, activeWorkspaceId ?? undefined);
    setSafetyRecords(result.records);
    setStatusBanner(t.common.savedSuccess);
  };

  const handleChangeSafetyStatus = async (id: string, status: SafetyRecord['status']) => {
    if (activeRole === 'Viewer') {
      setStatusBanner('صلاحية Viewer تسمح بالعرض فقط ولا تسمح بتعديل الحالة.');
      return;
    }
    const result = await updateSafetyStatus(id, status, activeWorkspaceId ?? undefined);
    setSafetyRecords(result.records);
    setStatusBanner(t.common.updatedSuccess);
  };

  const handleDeleteSafety = async (id: string) => {
    if (activeRole !== 'Admin') {
      setStatusBanner('حذف السجلات متاح لدور مدير النظام (Admin) فقط.');
      return;
    }
    const result = await deleteSafetyRecord(id, activeWorkspaceId ?? undefined);
    setSafetyRecords(result.records);
    setStatusBanner(t.common.deletedSuccess);
  };

  const handleAddClinic = async (entry: ClinicEmergencyEntry) => {
    if (activeRole === 'Viewer') {
      setStatusBanner('صلاحية Viewer تسمح بالعرض فقط ولا تسمح بإضافة بلاغات العيادة.');
      return;
    }
    const result = await addClinicLog(entry, activeWorkspaceId ?? undefined);
    setClinicLogs(result.logs);
    setStatusBanner(t.common.savedSuccess);
  };

  const handleChangeClinicStatus = async (
    id: string,
    status: ClinicEmergencyEntry['status']
  ) => {
    if (activeRole === 'Viewer') {
      setStatusBanner('صلاحية Viewer تسمح بالعرض فقط ولا تسمح بتعديل حالة البلاغ.');
      return;
    }
    const result = await updateClinicStatus(id, status, activeWorkspaceId ?? undefined);
    setClinicLogs(result.logs);
    setStatusBanner(t.common.updatedSuccess);
  };

  const handleDeleteClinic = async (id: string) => {
    if (activeRole !== 'Admin') {
      setStatusBanner('حذف بلاغات العيادة متاح لدور مدير النظام (Admin) فقط.');
      return;
    }
    const result = await deleteClinicLog(id, activeWorkspaceId ?? undefined);
    setClinicLogs(result.logs);
    setStatusBanner(t.common.deletedSuccess);
  };

  const handleTriggerBrowserAlerts = async () => {
    if (typeof window === 'undefined') return;

    try {
      const wsKeySuffix = activeWorkspaceId || 'default';
      const rawTasks =
        window.localStorage.getItem(`msp_workspace_tasks_v1_${wsKeySuffix}`) ||
        window.localStorage.getItem(
          activeWorkspaceId ? `mysafety_tasks_${activeWorkspaceId}` : 'mysafety_tasks_local'
        );

      const parsedTasks: Array<{
        title?: string;
        status?: string;
        endTime?: string;
      }> = rawTasks ? JSON.parse(rawTasks) : [];

      const nowMs = Date.now();
      let overdue = 0;
      let dueSoon = 0;
      const sampleTitles: string[] = [];

      for (const task of Array.isArray(parsedTasks) ? parsedTasks : []) {
        if (!task || task.status === 'Completed' || !task.endTime) continue;
        const endMs = Date.parse(task.endTime);
        if (Number.isNaN(endMs)) continue;
        const diffHours = (endMs - nowMs) / (1000 * 60 * 60);
        if (diffHours < 0) {
          overdue++;
          if (task.title && sampleTitles.length < 3) sampleTitles.push(task.title);
        } else if (diffHours <= 24) {
          dueSoon++;
          if (task.title && sampleTitles.length < 3) sampleTitles.push(task.title);
        }
      }

      setDeadlineAlertsSummary({ overdue, dueSoon, sampleTitles });

      const summaryText =
        overdue > 0 || dueSoon > 0
          ? `تنبيه المواعيد: ${overdue} مهام متأخرة و ${dueSoon} مهام مستحقة خلال 24 ساعة.`
          : 'جميع المهام المجدولة ضمن الإطار الزمني الطبيعي ولا توجد تأخيرات.';

      setStatusBanner(summaryText);

      if ('Notification' in window) {
        let permission = Notification.permission;
        if (permission === 'default') {
          permission = await Notification.requestPermission();
        }
        if (permission === 'granted') {
          new Notification('My Safety Pro — تنبيهات مواعيد السلامة', {
            body:
              sampleTitles.length > 0
                ? `${summaryText} (${sampleTitles.join(' • ')})`
                : summaryText,
          });
        }
      }
    } catch {
      setStatusBanner('تعذر فحص مواعيد الاستحقاق حالياً.');
    }
  };

  const handleSelectWorkspace = async (wsId: string) => {
    const nextId = wsId || null;
    setActiveWorkspaceId(nextId);
    setActiveRole(readStoredWorkspaceRole(nextId));

    if (typeof window !== 'undefined') {
      try {
        if (nextId) {
          window.localStorage.setItem(ACTIVE_WORKSPACE_STORAGE_KEY, nextId);
        } else {
          window.localStorage.removeItem(ACTIVE_WORKSPACE_STORAGE_KEY);
        }
      } catch {
        // Ignore storage errors
      }
    }

    try {
      const [sRes, cRes] = await Promise.all([
        loadSafetyRecords(nextId ?? undefined),
        loadClinicLogs(nextId ?? undefined),
      ]);
      setSafetyRecords(sRes.records);
      setClinicLogs(cRes.logs);
    } catch {
      setStatusBanner('Failed to reload workspace records.');
    }
  };

  const handleCreateWorkspace = async () => {
    const cleanName = newWorkspaceName.trim();
    if (!cleanName) {
      setStatusBanner('Please enter a workspace name first.');
      return;
    }

    try {
      const created = await createWorkspace(cleanName);
      if (created) {
        const updatedList = [...workspaces.filter((w) => w.id !== created.id), created];
        setWorkspaces(updatedList);
        setNewWorkspaceName('');
        await handleSelectWorkspace(created.id);
        setStatusBanner(t.common.savedSuccess);
        return;
      }

      const localWs: WorkspaceItem = {
        id: 'local-' + Date.now(),
        name: cleanName,
        slug:
          cleanName
            .toLowerCase()
            .replace(/[^a-z0-9\u0600-\u06ff]+/g, '-')
            .replace(/^-|-$/g, '') || 'workspace',
        role: 'owner',
      };

      let existingLocal: WorkspaceItem[] = [];
      if (typeof window !== 'undefined') {
        try {
          const raw = window.localStorage.getItem(LOCAL_WORKSPACES_STORAGE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) {
              existingLocal = parsed;
            }
          }
        } catch {
          // Ignore malformed JSON
        }
      }

      const nextLocal = [...existingLocal.filter((w) => w.id !== localWs.id), localWs];
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(LOCAL_WORKSPACES_STORAGE_KEY, JSON.stringify(nextLocal));
        } catch {
          // Ignore storage quota issues
        }
      }

      const merged = [...workspaces.filter((w) => w.id !== localWs.id), localWs];
      setWorkspaces(merged);
      setNewWorkspaceName('');
      await handleSelectWorkspace(localWs.id);
      setStatusBanner('Saved locally (no active Supabase sign-in session detected).');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to create workspace.';
      setStatusBanner(msg);
    }
  };

  const navItems: { key: ExtendedMenuKey; label: string }[] = [
    { key: 'safety_risk', label: 'سجل المخاطر والتفتيش' },
    { key: 'clinic_emergency', label: 'العيادة والطوارئ' },
    { key: 'permits_equipment', label: 'التصاريح والمعدات' },
    { key: 'training_awareness', label: 'التدريب والتوعية' },
    { key: 'risk_analysis', label: 'تحليل المخاطر' },
    { key: 'ready_forms', label: 'النماذج الجاهزة' },
    { key: 'settings_zones', label: 'الإعدادات والمناطق' },
  ];

  return (
    <main dir="rtl" className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-700/70 bg-slate-900/70 px-3 py-2 text-xs text-slate-200">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-emerald-400">Workspace:</span>
          <span className="rounded-md border border-slate-700 bg-slate-800/90 px-2 py-0.5 text-[11px] font-medium text-slate-300">
            {isClientMounted ? activeWorkspaceLabel : 'All / Local'}
          </span>

          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="rounded-lg border border-slate-600 bg-slate-800 px-3 py-1 text-xs font-semibold text-emerald-300 hover:bg-slate-700"
          >
            {isClientMounted && currentAccount?.email ? currentAccount.email : 'Account / Sign In'}
          </button>

          <button
            type="button"
            onClick={() => setTeamModalOpen(true)}
            className="rounded-lg border border-slate-600 bg-slate-800 px-3 py-1 text-xs font-semibold text-sky-300 hover:bg-slate-700"
          >
            Team
          </button>

          <button
            type="button"
            onClick={() => setTasksModalOpen(true)}
            className="rounded-lg border border-slate-600 bg-slate-800 px-3 py-1 text-xs font-semibold text-amber-300 hover:bg-slate-700"
          >
            Tasks
          </button>

          <button
            type="button"
            onClick={() => setRiskMatrixModalOpen(true)}
            className="rounded-lg border border-slate-600 bg-slate-800 px-3 py-1 text-xs font-semibold text-rose-300 hover:bg-slate-700"
          >
            Risk Matrix
          </button>

          <button
            type="button"
            onClick={() => setPtwModalOpen(true)}
            className="rounded-lg border border-slate-600 bg-slate-800 px-3 py-1 text-xs font-semibold text-amber-300 hover:bg-slate-700"
          >
            Work Permits
          </button>

          <button
            type="button"
            onClick={() => setIncidentsModalOpen(true)}
            className="rounded-lg border border-slate-600 bg-slate-800 px-3 py-1 text-xs font-semibold text-rose-300 hover:bg-slate-700"
          >
            Incidents
          </button>

          <button
            type="button"
            onClick={() => setQrModalOpen(true)}
            className="rounded-lg border border-emerald-500/80 bg-emerald-600/25 px-3 py-1 text-xs font-bold text-emerald-200 hover:bg-emerald-600/40"
          >
            QR Inspection
          </button>

          <button
            type="button"
            onClick={() => setKpiModalOpen(true)}
            className="rounded-lg border border-slate-600 bg-slate-800 px-3 py-1 text-xs font-semibold text-emerald-300 hover:bg-slate-700"
          >
            Reports
          </button>

          <button
            type="button"
            onClick={() => setRbacSyncModalOpen(true)}
            className="rounded-lg border border-sky-600/70 bg-sky-950/50 px-3 py-1 text-xs font-semibold text-sky-300 hover:bg-sky-900/60"
          >
            {isClientMounted ? `Role: ${activeRole} & Sync` : 'RBAC & Sync'}
          </button>

          <button
            type="button"
            onClick={handleTriggerBrowserAlerts}
            title="فحص المهام المتأخرة والمستحقة خلال 24 ساعة وإرسال إشعار متصفح"
            className="inline-flex items-center gap-1 rounded-lg border border-amber-600/60 bg-amber-950/40 px-2.5 py-1 text-xs font-semibold text-amber-300 hover:bg-amber-900/50"
          >
            <BellRing className="h-3.5 w-3.5" />
            <span>
              {isClientMounted &&
              (deadlineAlertsSummary.overdue > 0 || deadlineAlertsSummary.dueSoon > 0)
                ? `Alerts (${deadlineAlertsSummary.overdue + deadlineAlertsSummary.dueSoon})`
                : 'Alerts'}
            </span>
          </button>

          <select
            aria-label="Workspace Switcher"
            value={activeWorkspaceId ?? ''}
            onChange={(e) => handleSelectWorkspace(e.target.value)}
            className="rounded-lg border border-slate-600 bg-slate-800 px-2.5 py-1 text-xs text-white focus:outline-none"
          >
            <option value="">Local / All</option>
            {workspaces.map((ws: WorkspaceItem) => (
              <option key={ws.id} value={ws.id}>
                {ws.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            value={newWorkspaceName}
            onChange={(e) => setNewWorkspaceName(e.target.value)}
            placeholder="New workspace name"
            className="rounded-lg border border-slate-600 bg-slate-800 px-2.5 py-1 text-xs text-white placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={handleCreateWorkspace}
            className="rounded-lg bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-500"
          >
            Add
          </button>
        </div>
      </div>

      <header className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:flex-row md:items-center">
        <BrandLogo subtitle={t.appSubtitle} />

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold ${
              supabaseReady
                ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border border-amber-200 bg-amber-50 text-amber-800'
            }`}
          >
            {supabaseReady ? (
              <Cloud className="h-3.5 w-3.5" />
            ) : (
              <HardDrive className="h-3.5 w-3.5" />
            )}
            {supabaseReady ? `Supabase (${dataSource})` : 'Local Storage'}
          </span>

          <button
            type="button"
            onClick={handleConnectPi}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-slate-800"
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-400" />
            {piSession.connected ? `Pi: ${piSession.username}` : 'Pi Network'}
          </button>

          <button
            type="button"
            onClick={toggleLocale}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-800"
          >
            <span>{t.switchLangLabel}</span>
          </button>
        </div>
      </header>

      <nav
        aria-label="Safety Modules Navigation"
        className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm"
      >
        {navItems.map((tab) => {
          const isActive = activeMenu === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveMenu(tab.key)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                isActive
                  ? 'bg-emerald-700 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </nav>

      {statusBanner && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">
          <span>{statusBanner}</span>
          <button
            type="button"
            onClick={() => setStatusBanner('')}
            className="rounded-lg bg-emerald-700 px-2.5 py-1 text-xs font-bold text-white transition hover:bg-emerald-800"
          >
            {t.common.close}
          </button>
        </div>
      )}

      {activeMenu === 'safety_risk' && (
        <SafetyRecordsTab
          records={safetyRecords}
          departments={departments}
          zones={zones}
          onAddRecord={handleAddSafety}
          onChangeStatus={handleChangeSafetyStatus}
          onDeleteRecord={handleDeleteSafety}
        />
      )}

      {activeMenu === 'clinic_emergency' && (
        <ClinicEmergencyTab
          logs={clinicLogs}
          departments={departments}
          zones={zones}
          onAddLog={handleAddClinic}
          onChangeStatus={handleChangeClinicStatus}
          onDeleteLog={handleDeleteClinic}
        />
      )}

      {activeMenu === 'permits_equipment' && (
        <PermitsEquipmentTab
          departments={departments}
          zones={zones}
          vehicles={vehicles}
          permits={permits}
          alarms={alarms}
          onSaveVehicles={(items) => {
            setVehicles(saveVehicleInspections(items));
            setStatusBanner(t.common.savedSuccess);
          }}
          onSavePermits={(items) => {
            setPermits(saveWorkPermits(items));
            setStatusBanner(t.common.savedSuccess);
          }}
          onSaveAlarms={(items) => {
            setAlarms(saveFireAlarms(items));
            setStatusBanner(t.common.savedSuccess);
          }}
        />
      )}

      {activeMenu === 'training_awareness' && (
        <TrainingAwarenessTab
          departments={departments}
          zones={zones}
          sessions={trainings}
          onSaveSessions={(items) => {
            setTrainings(saveTrainingSessions(items));
            setStatusBanner(t.common.savedSuccess);
          }}
        />
      )}

      {activeMenu === 'risk_analysis' && (
        <RiskAnalysisTab
          departments={departments}
          zones={zones}
          assessments={risks}
          onSaveAssessments={(items) => {
            setRisks(saveRiskAssessments(items));
            setStatusBanner(t.common.savedSuccess);
          }}
        />
      )}

      {activeMenu === 'ready_forms' && <ReadyFormsHubTab />}

      {activeMenu === 'settings_zones' && (
        <SettingsZonesTab
          departments={departments}
          onSaveDepartments={(items) => {
            setDepartments(saveDepartments(items));
            setStatusBanner(t.common.updatedSuccess);
          }}
          zones={zones}
          onSaveZones={(items) => {
            setZones(saveZones(items));
            setStatusBanner(t.common.updatedSuccess);
          }}
        />
      )}

      <AuthAccountModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        currentUser={currentAccount}
        onUserChange={setCurrentAccount}
      />

      <TeamMembersModal
        isOpen={teamModalOpen}
        onClose={() => setTeamModalOpen(false)}
        workspaceId={activeWorkspaceId}
        workspaceName={activeWorkspaceLabel}
      />

      <TasksBoardModal
        isOpen={tasksModalOpen}
        onClose={() => setTasksModalOpen(false)}
        workspaceId={activeWorkspaceId}
        workspaceName={activeWorkspaceLabel}
        defaultAssigneeEmail={isClientMounted ? currentAccount?.email : ''}
        activeRole={isClientMounted ? activeRole : 'Admin'}
        onPermissionDenied={(msg) => setStatusBanner(msg)}
      />

      <InteractiveRiskMatrixModal
        isOpen={riskMatrixModalOpen}
        onClose={() => setRiskMatrixModalOpen(false)}
        workspaceId={activeWorkspaceId}
        workspaceName={activeWorkspaceLabel}
        defaultAssigneeEmail={isClientMounted ? currentAccount?.email : undefined}
        activeRole={isClientMounted ? activeRole : 'Admin'}
        onPermissionDenied={(msg) => setStatusBanner(msg)}
      />

      <PermitToWorkModal
        isOpen={ptwModalOpen}
        onClose={() => setPtwModalOpen(false)}
        workspaceId={activeWorkspaceId}
        workspaceName={activeWorkspaceLabel}
        defaultAssigneeEmail={isClientMounted ? currentAccount?.email : undefined}
        activeRole={isClientMounted ? activeRole : 'Admin'}
        onPermissionDenied={(msg) => setStatusBanner(msg)}
      />

      <IncidentNearMissModal
        isOpen={incidentsModalOpen}
        onClose={() => setIncidentsModalOpen(false)}
        workspaceId={activeWorkspaceId}
        workspaceName={activeWorkspaceLabel}
        defaultAssigneeEmail={isClientMounted ? currentAccount?.email : undefined}
        activeRole={isClientMounted ? activeRole : 'Admin'}
        onPermissionDenied={(msg) => setStatusBanner(msg)}
      />

      <QrFieldInspectionModal
        isOpen={qrModalOpen}
        onClose={() => setQrModalOpen(false)}
        workspaceId={activeWorkspaceId}
        workspaceName={activeWorkspaceLabel}
        defaultAssigneeEmail={isClientMounted ? currentAccount?.email : undefined}
        activeRole={isClientMounted ? activeRole : 'Admin'}
        onPermissionDenied={(msg) => setStatusBanner(msg)}
      />

      <KpiReportsModal
        isOpen={kpiModalOpen}
        onClose={() => setKpiModalOpen(false)}
        workspaceId={activeWorkspaceId}
        workspaceName={activeWorkspaceLabel}
        currentUserEmail={isClientMounted ? currentAccount?.email : undefined}
      />

      <RbacOfflineSyncModal
        isOpen={rbacSyncModalOpen}
        onClose={() => setRbacSyncModalOpen(false)}
        workspaceId={activeWorkspaceId}
        workspaceName={activeWorkspaceLabel}
        currentUserEmail={isClientMounted ? currentAccount?.email : undefined}
        activeRole={activeRole}
        onRoleChange={setActiveRole}
      />
    </main>
  );
}
'@

  $utf8NoBom = New-Object System.Text.UTF8Encoding $false
  [System.IO.File]::WriteAllText($pagePath, $cleanPageTsx + [Environment]::NewLine, $utf8NoBom)
  Write-Host "RESTORED_CLEAN_PAGE_TSX_OK" -ForegroundColor Green

  $nextDir = Join-Path $projectRoot ".next"
  if (Test-Path -LiteralPath $nextDir) {
    Remove-Item -LiteralPath $nextDir -Recurse -Force
  }

  Write-Host "RUNNING_NEXT_BUILD..." -ForegroundColor Cyan
  & npm run build
  if ($LASTEXITCODE -ne 0) {
    throw "BUILD_FAILED_WITH_CODE_$LASTEXITCODE"
  }

  Write-Host "ALL_BUILD_CHECKS_PASSED_OK" -ForegroundColor Green
}
catch {
  Write-Error ("RESTORE_CLEAN_PAGE_FAILED: " + $_.Exception.Message)
  exit 1
}