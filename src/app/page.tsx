'use client';
import { OneHandSafetyBar } from "../components/OneHandSafetyBar";
import MobileOneHandedShell, {
  type MobileNavItem,
  type MobileQuickAction,
  type MobileTimelineItem,
} from '../components/mobile/MobileOneHandedShell';
import { ShieldAlert, Siren, BellRing, Flame, GraduationCap, BarChart3, FileCheck, Settings } from 'lucide-react';
import { logAudit } from '../lib/safetySync';

import React, { Component, type ErrorInfo, type ReactNode, useEffect, useMemo, useState, useCallback } from 'react';
import BrandLogo from '../components/BrandLogo';
import { useLanguage } from '../i18n/LanguageContext';
import SafetyRecordsTab from '../components/tabs/SafetyRecordsTab';
import ClinicEmergencyTab from '../components/tabs/ClinicEmergencyTab';
import EvacuationPlanTab from '../components/tabs/EvacuationPlanTab';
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
  MainMenuKey,
  DepartmentItem,
  ZoneItem,
  VehicleInspectionEntry,
  WorkPermitEntry,
  FireAlarmEntry,
  TrainingSessionEntry,
  RiskAssessmentEntry,
} from '../types/safety';
import { asArray, extractClinicLogs, extractSafetyRecords, normalizeWorkspaceSnapshotRows } from "@/core/workspaceNormalizers";

type ExtendedMenuKey = MainMenuKey | 'ready_forms';

function formatTaskStatusAr(status: unknown): string {
  const raw = String(status ?? '').trim();
  if (!raw) return 'مفتوح';
  const key = raw.toLowerCase();
  if (key === 'open' || raw === 'مفتوح') return 'مفتوح';
  if (key === 'in_progress' || key === 'in progress' || raw === 'قيد المعالجة') return 'قيد المعالجة';
  if (key === 'closed' || raw === 'مغلق') return 'مغلق';
  if (key === 'active' || raw === 'نشط' || raw === 'معتمد') return 'معتمد';
  return raw;
}

function formatTaskZoneAr(zone: unknown): string {
  const raw = String(zone ?? '').trim();
  if (!raw) return 'عام';
  if (raw.toLowerCase() === 'general') return 'عام';
  return raw;
}

class TabErrorBoundary extends Component<
  { children: ReactNode; tabName: string },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: ReactNode; tabName: string }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || 'حدث خطأ أثناء تحميل التبويب.' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(`Tab error [${this.props.tabName}]:`, error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="space-y-2 rounded-xl border border-cyan-300 bg-cyan-50 p-5 text-cyan-950">
          <div className="font-bold">تعذر تشغيل تبويب: {this.props.tabName}</div>
          <p className="text-sm text-cyan-800">{this.state.message}</p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: '' })}
            className="rounded-xl bg-cyan-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#075985]"
          >
            إعادة محاولة التبويب
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function HomePage() {
  const { t, dir, locale, toggleLocale, dict } = useLanguage();
  const isAr = dir === 'rtl';

  const [activeTab, setActiveTab] = useState<ExtendedMenuKey | 'evacuation_plan'>('safety_risk');
  const [mobileSearch, setMobileSearch] = useState<string>('');
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [safetyRecords, setSafetyRecords] = useState<SafetyRecord[]>([]);
  const [clinicLogs, setClinicLogs] = useState<ClinicEmergencyEntry[]>([]);
  const [departments, setDepartments] = useState<DepartmentItem[]>([]);
  const [zones, setZones] = useState<ZoneItem[]>([]);
  const [vehicles, setVehicles] = useState<VehicleInspectionEntry[]>([]);
  const [permits, setPermits] = useState<WorkPermitEntry[]>([]);
  const [alarms, setAlarms] = useState<FireAlarmEntry[]>([]);
  const [trainings, setTrainings] = useState<TrainingSessionEntry[]>([]);
  const [risks, setRisks] = useState<RiskAssessmentEntry[]>([]);
  const [workspaces, setWorkspaces] = useState<WorkspaceItem[]>([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string>('');
  const [isLoadingRecords, setIsLoadingRecords] = useState<boolean>(false);

  const resolvedWorkspaceId = activeWorkspaceId?.trim() || 'default';
  const supabaseReady = isSupabaseConfigured();

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncOnline = () => setIsOnline(navigator.onLine);
    syncOnline();
    window.addEventListener('online', syncOnline);
    window.addEventListener('offline', syncOnline);
    return () => {
      window.removeEventListener('online', syncOnline);
      window.removeEventListener('offline', syncOnline);
    };
  }, []);

  const refreshRecords = useCallback(async (wsId: string = resolvedWorkspaceId) => {
    setIsLoadingRecords(true);
    try {
      const [safetyRes, clinicRes] = await Promise.all([
        loadSafetyRecords(wsId),
        loadClinicLogs(wsId),
      ]);
      const safeRecords = Array.isArray(safetyRes)
        ? safetyRes
        : ((safetyRes as { records?: unknown[] } | null | undefined)?.records ?? []);
      const safeLogs = Array.isArray(clinicRes)
        ? clinicRes
        : ((clinicRes as { logs?: unknown[] } | null | undefined)?.logs ?? []);
      setSafetyRecords(asArray<SafetyRecord>(safeRecords));
      setClinicLogs(asArray<ClinicEmergencyEntry>(safeLogs));
    } finally {
      setIsLoadingRecords(false);
    }
  }, [resolvedWorkspaceId]);

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const [deptRows, zoneRows, vehicleRows, permitRows, alarmRows, trainingRows, riskRows] =
          await Promise.all([
            loadDepartments(activeWorkspaceId),
            loadZones(activeWorkspaceId),
            loadVehicleInspections(activeWorkspaceId),
            loadWorkPermits(activeWorkspaceId),
            loadFireAlarms(activeWorkspaceId),
            loadTrainingSessions(activeWorkspaceId),
            loadRiskAssessments(activeWorkspaceId),
          ]);
        if (!active) return;
        const snapshot = normalizeWorkspaceSnapshotRows({
          deptRows,
          zoneRows,
          vehicleRows,
          permitRows,
          alarmRows,
          trainingRows,
          riskRows,
        });
        setDepartments(snapshot.departments as DepartmentItem[]);
        setZones(snapshot.zones as ZoneItem[]);
        setVehicles(snapshot.vehicles as VehicleInspectionEntry[]);
        setPermits(snapshot.permits as WorkPermitEntry[]);
        setAlarms(snapshot.alarms as FireAlarmEntry[]);
        setTrainings(snapshot.trainings as TrainingSessionEntry[]);
        setRisks(snapshot.risks as RiskAssessmentEntry[]);

        const remoteWorkspaces = await loadUserWorkspaces().catch(() => []);
        if (active && Array.isArray(remoteWorkspaces)) {
          setWorkspaces(asArray<WorkspaceItem>(remoteWorkspaces));
        }
        await refreshRecords(resolvedWorkspaceId);
      } catch {
        // Keep safe initial state
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, [activeWorkspaceId, resolvedWorkspaceId, supabaseReady, refreshRecords]);

  const handleAddSafety = async (record: Record<string, unknown>) => {
    const result = await addSafetyRecord({
      ...record,
      workspace_id: activeWorkspaceId ?? resolvedWorkspaceId,
    } as Parameters<typeof addSafetyRecord>[0]);
    setSafetyRecords(asArray<SafetyRecord>(extractSafetyRecords(result)));
    setStatusBanner(t.common?.savedSuccess || 'تم الحفظ بنجاح.');
  };

  const handleChangeSafetyStatus = useCallback(async (id: string, status: SafetyRecord['status']) => {
    const result = await updateSafetyStatus(id, status, activeWorkspaceId ?? resolvedWorkspaceId);
    setSafetyRecords(Array.isArray(result) ? result : (result?.records ?? []));
    try { await logAudit({ action: 'upsert', entityType: 'safety_record', entityId: id }); } catch {}
    setStatusBanner(t.common?.updatedSuccess || 'تم التحديث بنجاح.');
  }, [activeWorkspaceId, resolvedWorkspaceId, t]);

  const handleDeleteSafety = useCallback(async (id: string) => {
    const result = await deleteSafetyRecord(id, activeWorkspaceId ?? resolvedWorkspaceId);
    setSafetyRecords(asArray<SafetyRecord>(extractSafetyRecords(result)));
    setStatusBanner(t.common?.deletedSuccess || 'تم الحذف بنجاح.');
  }, [activeWorkspaceId, resolvedWorkspaceId, t]);

  useEffect(() => {
    const onDeleteRecordEvent = (event: Event) => {
      const id = (event as CustomEvent<{ id?: string }>).detail?.id;
      if (!id) return;
      void handleDeleteSafety(id);
    };
    const onStatusChangeEvent = (event: Event) => {
      const detail = (event as CustomEvent<{ id?: string; status?: SafetyRecord['status'] }>).detail;
      if (!detail?.id || !detail?.status) return;
      void handleChangeSafetyStatus(detail.id, detail.status);
    };
    window.addEventListener('safety-record-delete', onDeleteRecordEvent as EventListener);
    window.addEventListener('safety-record-status-change', onStatusChangeEvent as EventListener);
    return () => {
      window.removeEventListener('safety-record-delete', onDeleteRecordEvent as EventListener);
      window.removeEventListener('safety-record-status-change', onStatusChangeEvent as EventListener);
    };
  }, [handleChangeSafetyStatus, handleDeleteSafety]);

  const handleAddClinic = async (entry: ClinicEmergencyEntry) => {
    const result = await addClinicLog(entry, activeWorkspaceId ?? resolvedWorkspaceId);
    setClinicLogs(asArray<ClinicEmergencyEntry>(extractClinicLogs(result)));
    setStatusBanner(t.common?.savedSuccess || 'تم الحفظ بنجاح.');
  };

  const handleChangeClinicStatus = async (id: string, status: ClinicEmergencyEntry['status']) => {
    const result = await updateClinicStatus(
      id,
      status as Parameters<typeof updateClinicStatus>[1],
      activeWorkspaceId ?? resolvedWorkspaceId
    );
    setClinicLogs(asArray<ClinicEmergencyEntry>(extractClinicLogs(result)));
    try { await logAudit({ action: 'upsert', entityType: 'safety_record', entityId: id }); } catch {}
    setStatusBanner(t.common?.updatedSuccess || 'تم التحديث بنجاح.');
  };

  const handleDeleteClinic = async (id: string) => {
    const result = await deleteClinicLog(id, activeWorkspaceId ?? resolvedWorkspaceId);
    setClinicLogs(asArray<ClinicEmergencyEntry>(extractClinicLogs(result)));
    setStatusBanner(t.common?.deletedSuccess || 'تم الحذف بنجاح.');
  };

  const handleSaveDepartments = (items: DepartmentItem[]) => {
    setDepartments(items);
    void saveDepartments(items);
    setStatusBanner('تم حفظ الأقسام بنجاح.');
  };

  const handleSaveZones = (items: ZoneItem[]) => {
    setZones(items);
    void saveZones(items);
    setStatusBanner('تم حفظ المناطق بنجاح.');
  };

  const handleSaveVehicles = (items: VehicleInspectionEntry[]) => {
    setVehicles(items);
    void saveVehicleInspections(items);
    setStatusBanner('تم حفظ فحوصات المركبات بنجاح.');
  };

  const handleSavePermits = (items: WorkPermitEntry[]) => {
    setPermits(items);
    void saveWorkPermits(items);
    setStatusBanner('تم حفظ تصاريح العمل بنجاح.');
  };

  const handleSaveAlarms = (items: FireAlarmEntry[]) => {
    setAlarms(items);
    void saveFireAlarms(items);
    setStatusBanner('تم حفظ بيانات الإنذار المبكر بنجاح.');
  };

  const handleSaveTrainings = (items: TrainingSessionEntry[]) => {
    setTrainings(items);
    void saveTrainingSessions(items);
    setStatusBanner('تم حفظ الجلسات التدريبية بنجاح.');
  };

  const handleSaveRisks = (items: RiskAssessmentEntry[]) => {
    setRisks(items);
    void saveRiskAssessments(items);
    setStatusBanner('تم حفظ تقييمات المخاطر بنجاح.');
  };

  const navItems: { key: ExtendedMenuKey | 'evacuation_plan'; label: string; icon: any }[] = [
    { key: 'safety_risk', label: locale === 'ar' ? 'سجل المخاطر والتفتيش' : 'Safety Risk & Inspection', icon: ShieldAlert },
    { key: 'clinic_emergency', label: locale === 'ar' ? 'العيادة والطوارئ' : 'Clinic & Emergency', icon: Siren },
    { key: 'evacuation_plan', label: locale === 'ar' ? 'خطة الإخلاء والطوارئ' : 'Evacuation Plan', icon: BellRing },
    { key: 'permits_equipment', label: locale === 'ar' ? 'التصاريح والمعدات' : 'Permits & Equipment', icon: Flame },
    { key: 'training_awareness', label: locale === 'ar' ? 'التدريب والتوعية' : 'Training & Awareness', icon: GraduationCap },
    { key: 'risk_analysis', label: locale === 'ar' ? 'تحليل المخاطر' : 'Risk Analysis', icon: BarChart3 },
    { key: 'ready_forms', label: locale === 'ar' ? 'النماذج الجاهزة' : 'Ready Forms', icon: FileCheck },
    { key: 'settings_zones', label: locale === 'ar' ? 'الإعدادات والمناطق' : 'Settings & Zones', icon: Settings },
  ];

  const activeNavLabel = navItems.find((n) => n.key === activeTab)?.label ?? '';

  const openSafetyCount = useMemo(
    () =>
      (Array.isArray(safetyRecords) ? safetyRecords : []).filter((r: any) =>
        ['open', 'in_progress', 'in progress', 'مفتوح', 'قيد المعالجة'].includes(
          String(r?.status ?? '').toLowerCase()
        )
      ).length,
    [safetyRecords]
  );

  const activePermitsCount = useMemo(() => {
    const list = Array.isArray(permits) ? permits : [];
    const activeOnes = list.filter(
      (p: any) => !['closed', 'cancelled', 'canceled', 'مغلق', 'ملغى'].includes(String(p?.status ?? '').toLowerCase())
    );
    return activeOnes.length > 0 ? activeOnes.length : list.length;
  }, [permits]);

  const filteredMobileSafetyRecords = useMemo(() => {
    const q = mobileSearch.trim().toLowerCase();
    const list = Array.isArray(safetyRecords) ? safetyRecords : [];
    if (!q) return list;
    return list.filter((r: any) =>
      [r?.reference_code, r?.zone_name, r?.hazard_title, r?.corrective_action, r?.status, r?.severity]
        .map((v) => String(v ?? '').toLowerCase())
        .join(' ')
        .includes(q)
    );
  }, [safetyRecords, mobileSearch]);

  const myTasksItems = useMemo<MobileTimelineItem[]>(() => {
    const openRecs = (Array.isArray(safetyRecords) ? safetyRecords : [])
      .filter((r: any) => !['closed', 'مغلق'].includes(String(r?.status ?? '').toLowerCase()))
      .slice(0, 4)
      .map((r: any, i: number) => ({
        id: String(r?.id ?? `rec-${i}`),
        time: r?.created_at
          ? new Date(r.created_at).toLocaleTimeString('ar-JO', { hour: '2-digit', minute: '2-digit' })
          : '08:30',
        title: String(r?.hazard_title || r?.reference_code || 'بلاغ سلامة'),
        meta: `${formatTaskZoneAr(r?.zone_name)} • ${formatTaskStatusAr(r?.status)}`,
        tone: 'alert' as const,
      }));
    return openRecs;
  }, [safetyRecords]);

  const orgLogsItems = useMemo<MobileTimelineItem[]>(() => {
    const clinicRows = (Array.isArray(clinicLogs) ? clinicLogs : []).slice(0, 3).map((c: any, i: number) => ({
      id: String(c?.id ?? `clinic-${i}`),
      time: '09:15',
      title: `زيارة عيادة • ${c?.worker_name || c?.case_type || 'فحص روتيني'}`,
      meta: formatTaskStatusAr(c?.status || 'مسجل'),
      tone: 'info' as const,
    }));
    const permitRows = (Array.isArray(permits) ? permits : []).slice(0, 2).map((p: any, i: number) => ({
      id: String(p?.id ?? `permit-${i}`),
      time: '08:00',
      title: `تصريح عمل • ${p?.permit_number || p?.title || 'PTW'}`,
      meta: `${formatTaskZoneAr(p?.zone_name)} • ${formatTaskStatusAr(p?.status || 'معتمد')}`,
      tone: 'ok' as const,
    }));
    return [...permitRows, ...clinicRows];
  }, [clinicLogs, permits]);

  const topShortcuts: MobileQuickAction[] = [
    { id: 'hazard', label: 'بلاغ خطر', badge: '!', onClick: () => setActiveTab('safety_risk') },
    { id: 'qr', label: 'مسح QR', badge: 'QR', onClick: () => setActiveTab('ready_forms') },
    { id: 'inspect', label: 'فحص ميداني', badge: '✓', onClick: () => setActiveTab('risk_analysis') },
    { id: 'clinic', label: 'العيادة', badge: '+', onClick: () => setActiveTab('clinic_emergency') },
    { id: 'permits', label: 'التصاريح', badge: 'PTW', onClick: () => setActiveTab('permits_equipment') },
  ];

  const moduleTiles: MobileQuickAction[] = [
    { id: 'evac', label: 'خطة الإخلاء', badge: '🚨', onClick: () => setActiveTab('evacuation_plan') },
    { id: 'audit', label: 'سجل التدقيق', badge: '📋', onClick: () => setActiveTab('safety_risk') },
    { id: 'ppe', label: 'المعدات', badge: '🦺', onClick: () => setActiveTab('permits_equipment') },
    { id: 'alarms', label: 'الإنذار', badge: '🔔', onClick: () => setActiveTab('permits_equipment') },
    { id: 'training', label: 'التدريب', badge: '🎓', onClick: () => setActiveTab('training_awareness') },
    { id: 'analysis', label: 'التحليل', badge: '📊', onClick: () => setActiveTab('risk_analysis') },
    { id: 'forms', label: 'النماذج', badge: '📄', onClick: () => setActiveTab('ready_forms') },
    { id: 'settings', label: 'الإعدادات', badge: '⚙️', onClick: () => setActiveTab('settings_zones') },
  ];

  const activeMobileNav: MobileNavItem['id'] =
    activeTab === 'permits_equipment'
      ? 'permits'
      : activeTab === 'evacuation_plan'
        ? 'map'
        : activeTab === 'risk_analysis'
          ? 'reports'
          : activeTab === 'settings_zones' || activeTab === 'ready_forms'
            ? 'more'
            : 'home';

  const mobileNavItems: MobileNavItem[] = [
    { id: 'home', label: 'الرئيسية', onClick: () => setActiveTab('safety_risk') },
    { id: 'permits', label: 'التصاريح', onClick: () => setActiveTab('permits_equipment') },
    { id: 'map', label: 'الخريطة', onClick: () => setActiveTab('evacuation_plan') },
    { id: 'reports', label: 'التقارير', onClick: () => setActiveTab('risk_analysis') },
    { id: 'more', label: 'المزيد', onClick: () => setActiveTab('ready_forms') },
  ];

  const renderActiveTabContent = (recordsForSafety: SafetyRecord[]) => (
    <TabErrorBoundary tabName={activeNavLabel}>
      {activeTab === 'safety_risk' && (
        <SafetyRecordsTab
          records={recordsForSafety as any}
          workspaceId={resolvedWorkspaceId}
          onAddRecord={handleAddSafety as any}
          onSaveRecord={handleAddSafety as any}
          onRefresh={() => refreshRecords(resolvedWorkspaceId)}
          isLoading={isLoadingRecords}
        />
      )}
      {activeTab === 'clinic_emergency' && (
        <ClinicEmergencyTab
          logs={clinicLogs}
          onAddLog={handleAddClinic}
          onUpdateStatus={handleChangeClinicStatus}
          onDeleteLog={handleDeleteClinic}
        />
      )}
      {activeTab === 'permits_equipment' && (
        <PermitsEquipmentTab
          departments={departments}
          zones={zones}
          vehicles={vehicles}
          onSaveVehicles={handleSaveVehicles}
          permits={permits}
          onSavePermits={handleSavePermits}
          alarms={alarms}
          onSaveAlarms={handleSaveAlarms}
        />
      )}
      {activeTab === 'training_awareness' && (
        <TrainingAwarenessTab
          departments={departments}
          zones={zones}
          sessions={trainings}
          onSaveSessions={handleSaveTrainings}
        />
      )}
      {activeTab === 'risk_analysis' && (
        <RiskAnalysisTab
          departments={departments}
          zones={zones}
          assessments={risks}
          onSaveAssessments={handleSaveRisks}
        />
      )}
      {activeTab === 'ready_forms' && <ReadyFormsHubTab />}
      {activeTab === 'evacuation_plan' && <EvacuationPlanTab />}
      {activeTab === 'settings_zones' && (
        <SettingsZonesTab
          departments={departments}
          onSaveDepartments={handleSaveDepartments}
          zones={zones}
          onSaveZones={handleSaveZones}
        />
      )}
    </TabErrorBoundary>
  );

  return (
    <>
      <MobileOneHandedShell
        siteName={workspaces.find((w) => w.id === activeWorkspaceId)?.name || 'الشركة التجارية للمواد الأساسية - القسطل'}
        isOnline={isOnline}
        activePermitsCount={activePermitsCount}
        siteStatusLabel={openSafetyCount > 0 ? `${openSafetyCount} مفتوح` : 'آمن'}
        shiftLabel={isAr ? 'صباحية' : 'Day Shift'}
        searchValue={mobileSearch}
        onSearchChange={setMobileSearch}
        onNewPermit={() => {
          setActiveTab('permits_equipment');
          window.dispatchEvent(new CustomEvent('safety-quick-add', { detail: { type: 'permit' } }));
        }}
        onEmergencyReport={() => {
          setActiveTab('clinic_emergency');
          window.dispatchEvent(new CustomEvent('safety-quick-emergency'));
        }}
        topShortcuts={topShortcuts}
        moduleTiles={moduleTiles}
        myTasks={myTasksItems}
        orgLogs={orgLogsItems}
        activeNav={activeMobileNav}
        navItems={mobileNavItems}
      >
        {statusBanner && (
          <div className="flex items-center justify-between rounded-xl border border-[#6ba8c2] bg-[#d6ebf5] px-3.5 py-2 text-xs font-medium text-cyan-950">
            <span>{statusBanner}</span>
            <button type="button" onClick={() => setStatusBanner('')} className="text-cyan-700">
              ✕
            </button>
          </div>
        )}
        <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-2xs">
          {renderActiveTabContent(filteredMobileSafetyRecords)}
        </div>
      </MobileOneHandedShell>

      <main dir={isAr ? 'rtl' : 'ltr'} className="hidden min-h-screen bg-[#cfe8f3] p-4 pb-24 text-cyan-950 md:block md:p-6">
        <div className="mx-auto max-w-7xl space-y-5">
          <header className="min-w-0 max-w-full overflow-visible rounded-2xl border border-cyan-200 bg-white p-4 shadow-sm">
            <div className="flex flex-col gap-3 border-b border-cyan-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
                <div className="shrink-0 rounded-xl p-1">
                  <BrandLogo compact />
                </div>
                <div className="min-w-0 flex-1">
                  <h1 className="line-clamp-2 text-base font-bold leading-snug text-cyan-950 sm:truncate sm:text-xl">
                    {locale === 'ar' ? 'نظام السلامة والصحة المهنية' : 'Safety & HSE Platform'}
                  </h1>
                  <p className="line-clamp-2 text-[11px] leading-tight text-cyan-700 sm:truncate sm:text-xs">
                    {locale === 'ar' ? dict.appSubtitle : 'Unified light-cyan HSE workspace'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {workspaces.length > 0 && (
                  <select
                    value={activeWorkspaceId ?? ''}
                    onChange={(e) => setActiveWorkspaceId(e.target.value || null)}
                    className="max-w-full shrink-0 rounded-xl border border-cyan-300 bg-cyan-50 px-3 py-2 text-xs font-medium text-cyan-950"
                  >
                    <option value="">{isAr ? 'الكل / غير محدد' : 'All / Unassigned'}</option>
                    {workspaces.map((ws) => (
                      <option key={ws.id} value={ws.id}>
                        {ws.name}
                      </option>
                    ))}
                  </select>
                )}
                <button
                  type="button"
                  onClick={toggleLocale}
                  aria-label={locale === 'ar' ? 'Switch to English' : 'التبديل إلى العربية'}
                  className="inline-flex shrink-0 items-center rounded-xl border border-cyan-300 bg-white px-3 py-1.5 text-xs font-bold text-cyan-950 whitespace-nowrap hover:bg-cyan-50"
                >
                  {locale === 'ar' ? 'EN' : 'عربي'}
                </button>
              </div>
            </div>

            <nav className="no-scrollbar mt-3 flex min-w-0 max-w-full flex-nowrap items-center gap-2 overflow-x-auto scroll-px-2 px-2 pb-1">
              {navItems.map((item) => {
                const selected = activeTab === item.key;
                const IconComp = item.icon;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setActiveTab(item.key)}
                    className={`inline-flex min-h-[2.5rem] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                      selected
                        ? 'bg-[#0369a1] text-white shadow-sm shadow-cyan-200'
                        : 'border border-[#6ba8c2] bg-[#d6ebf5] text-[#0b2e3d] hover:bg-[#bfe0ef]'
                    }`}
                  >
                    {IconComp ? <IconComp className="h-5 w-5 shrink-0" /> : null}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </header>

          {statusBanner && (
            <div className="flex items-center justify-between rounded-xl border border-[#6ba8c2] bg-[#d6ebf5] px-4 py-2.5 text-xs font-medium text-cyan-950">
              <span>{statusBanner}</span>
              <button
                type="button"
                onClick={() => setStatusBanner('')}
                className="text-cyan-700 hover:text-cyan-950"
              >
                ✕
              </button>
            </div>
          )}

          <section className="rounded-2xl border border-cyan-200 bg-white p-4 shadow-sm md:p-6">
            {renderActiveTabContent(safetyRecords)}
          </section>
        </div>
        <OneHandSafetyBar
          activeTab={activeTab as any}
          onSelectTab={(tab: string) => setActiveTab(tab as any)}
          openCount={openSafetyCount}
        />
      </main>
    </>
  );
}gency'));
        }}
        topShortcuts={topShortcuts}
        moduleTiles={moduleTiles}
        myTasks={myTasksItems}
        orgLogs={orgLogsItems}
        activeNav={activeMobileNav}
        navItems={mobileNavItems}
      >
        {statusBanner && (
          <div className="flex items-center justify-between rounded-xl border border-[#6ba8c2] bg-[#d6ebf5] px-3.5 py-2 text-xs font-medium text-cyan-950">
            <span>{statusBanner}</span>
            <button type="button" onClick={() => setStatusBanner('')} className="text-cyan-700">
              ✕
            </button>
          </div>
        )}
        <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-2xs">
          {renderActiveTabContent(filteredMobileSafetyRecords)}
        </div>
      </MobileOneHandedShell>

      {/* واجهة سطح المكتب والأجهزة اللوحية */}
      <main dir={isAr ? 'rtl' : 'ltr'} className="hidden min-h-screen bg-[#cfe8f3] p-4 pb-24 text-cyan-950 md:block md:p-6">
        <div className="mx-auto max-w-7xl space-y-5">
          <header className="min-w-0 max-w-full overflow-visible rounded-2xl border border-cyan-200 bg-white p-4 shadow-sm">
            <div className="flex flex-col gap-3 border-b border-cyan-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
                <div className="shrink-0 rounded-xl p-1">
                  <BrandLogo compact />
                </div>
                <div className="min-w-0 flex-1">
                  <h1 className="line-clamp-2 text-base font-bold leading-snug text-cyan-950 sm:truncate sm:text-xl">
                    {locale === 'ar' ? 'نظام السلامة والصحة المهنية' : 'Safety & HSE Platform'}
                  </h1>
                  <p className="line-clamp-2 text-[11px] leading-tight text-cyan-700 sm:truncate sm:text-xs">
                    {locale === 'ar' ? dict.appSubtitle : 'Unified light-cyan HSE workspace'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {workspaces.length > 0 && (
                  <select
                    value={activeWorkspaceId ?? ''}
                    onChange={(e) => setActiveWorkspaceId(e.target.value || null)}
                    className="max-w-full shrink-0 rounded-xl border border-cyan-300 bg-cyan-50 px-3 py-2 text-xs font-medium text-cyan-950"
                  >
                    <option value="">{isAr ? 'الكل / غير محدد' : 'All / Unassigned'}</option>
                    {workspaces.map((ws) => (
                      <option key={ws.id} value={ws.id}>
                        {ws.name}
                      </option>
                    ))}
                  </select>
                )}
                <button
                  type="button"
                  onClick={toggleLocale}
                  aria-label={locale === 'ar' ? 'Switch to English' : 'التبديل إلى العربية'}
                  className="inline-flex shrink-0 items-center rounded-xl border border-cyan-300 bg-white px-3 py-1.5 text-xs font-bold text-cyan-950 whitespace-nowrap hover:bg-cyan-50"
                >
                  {locale === 'ar' ? 'EN' : 'عربي'}
                </button>
              </div>
            </div>

            <nav className="no-scrollbar mt-3 flex min-w-0 max-w-full flex-nowrap items-center gap-2 overflow-x-auto scroll-px-2 px-2 pb-1">
              {navItems.map((item) => {
                const selected = activeTab === item.key;
                const IconComp = item.icon;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setActiveTab(item.key)}
                    className={`inline-flex min-h-[2.5rem] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                      selected
                        ? 'bg-[#0369a1] text-white shadow-sm shadow-cyan-200'
                        : 'border border-[#6ba8c2] bg-[#d6ebf5] text-[#0b2e3d] hover:bg-[#bfe0ef]'
                    }`}
                  >
                    {IconComp ? <IconComp className="h-5 w-5 shrink-0" /> : null}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </header>

          {statusBanner && (
            <div className="flex items-center justify-between rounded-xl border border-[#6ba8c2] bg-[#d6ebf5] px-4 py-2.5 text-xs font-medium text-cyan-950">
              <span>{statusBanner}</span>
              <button
                type="button"
                onClick={() => setStatusBanner('')}
                className="text-cyan-700 hover:text-cyan-950"
              >
                ✕
              </button>
            </div>
          )}

          <section className="rounded-2xl border border-cyan-200 bg-white p-4 shadow-sm md:p-6">
            {renderActiveTabContent(safetyRecords)}
          </section>
        </div>
        <OneHandSafetyBar
          activeTab={activeTab as any}
          onSelectTab={(tab: string) => setActiveTab(tab as any)}
          openCount={openSafetyCount}
        />
      </main>
    </>
  );
}