'use client';
import { OneHandSafetyBar } from "../components/OneHandSafetyBar";
import MobileFieldHome from '../components/MobileFieldHome';
import { ShieldAlert, Siren, BellRing, Flame, GraduationCap, BarChart3, FileCheck, Settings } from 'lucide-react';
import { logAudit } from '../lib/safetySync';

import React, { Component, type ErrorInfo, type ReactNode, useEffect, useState , useCallback} from 'react';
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
    setStatusBanner(t.common?.savedSuccess || 'ت م   ا ل ح ف ظ   ب ن ج ا ح .');
  };

  const handleChangeSafetyStatus = useCallback(async (id: string, status: SafetyRecord['status']) => {
    const result = await updateSafetyStatus(id, status, activeWorkspaceId ?? resolvedWorkspaceId);
    setSafetyRecords(Array.isArray(result) ? result : (result?.records ?? []));
        try { await logAudit({ action: 'upsert', entityType: 'safety_record', entityId: id }); } catch {}
    setStatusBanner(t.common?.updatedSuccess || 'ت م   ا ل ت ح د ي ث   ب ن ج ا ح .');
  }, [activeWorkspaceId, resolvedWorkspaceId, t]);

  const handleDeleteSafety = useCallback(async (id: string) => {
    const result = await deleteSafetyRecord(id, activeWorkspaceId ?? resolvedWorkspaceId);
    setSafetyRecords(asArray<SafetyRecord>(extractSafetyRecords(result)));
    setStatusBanner(t.common?.deletedSuccess || 'ت م   ا ل ح ذ ف   ب ن ج ا ح .');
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

    setStatusBanner(t.common?.savedSuccess || 'ت م   ا ل ح ف ظ   ب ن ج ا ح .');
  };

  const handleChangeClinicStatus = async (id: string, status: ClinicEmergencyEntry['status']) => {
    const result = await updateClinicStatus(
      id,
      status as Parameters<typeof updateClinicStatus>[1],
      activeWorkspaceId ?? resolvedWorkspaceId
    );
    setClinicLogs(asArray<ClinicEmergencyEntry>(extractClinicLogs(result)));

        try { await logAudit({ action: 'upsert', entityType: 'safety_record', entityId: id }); } catch {}
    setStatusBanner(t.common?.updatedSuccess || 'ت م   ا ل ت ح د ي ث   ب ن ج ا ح .');
  };

  const handleDeleteClinic = async (id: string) => {
    const result = await deleteClinicLog(id, activeWorkspaceId ?? resolvedWorkspaceId);
    setClinicLogs(asArray<ClinicEmergencyEntry>(extractClinicLogs(result)));

    setStatusBanner(t.common?.deletedSuccess || 'ت م   ا ل ح ذ ف   ب ن ج ا ح .');
  };

  // معالجات الحفظ للتبويبات الأربعة
  const handleSaveDepartments = (items: DepartmentItem[]) => {
    setDepartments(items);
    void saveDepartments(items);
    setStatusBanner('ت م   ح ف ظ   ا ل أ ق س ا م   ب ن ج ا ح .');
  };

  const handleSaveZones = (items: ZoneItem[]) => {
    setZones(items);
    void saveZones(items);
    setStatusBanner('ت م   ح ف ظ   ا ل م ن ا ط ق   ب ن ج ا ح .');
  };

  const handleSaveVehicles = (items: VehicleInspectionEntry[]) => {
    setVehicles(items);
    void saveVehicleInspections(items);
    setStatusBanner('ت م   ح ف ظ   ف ح و ص ا ت   ا ل م ر ك ب ا ت   ب ن ج ا ح .');
  };

  const handleSavePermits = (items: WorkPermitEntry[]) => {
    setPermits(items);
    void saveWorkPermits(items);
    setStatusBanner('ت م   ح ف ظ   ت ص ا ر ي ح   ا ل ع م ل   ب ن ج ا ح .');
  };

  const handleSaveAlarms = (items: FireAlarmEntry[]) => {
    setAlarms(items);
    void saveFireAlarms(items);
    setStatusBanner('ت م   ح ف ظ   ب ي ا ن ا ت   ا ل إ ن ذ ا ر   ا ل م ب ك ر   ب ن ج ا ح .');
  };

  const handleSaveTrainings = (items: TrainingSessionEntry[]) => {
    setTrainings(items);
    void saveTrainingSessions(items);
    setStatusBanner('ت م   ح ف ظ   ا ل ج ل س ا ت   ا ل ت د ر ي ب ي ة   ب ن ج ا ح .');
  };

  const handleSaveRisks = (items: RiskAssessmentEntry[]) => {
    setRisks(items);
    void saveRiskAssessments(items);
    setStatusBanner('ت م   ح ف ظ   ت ق ي ي م ا ت   ا ل م خ ا ط ر   ب ن ج ا ح .');
  };

  const navItems: { key: ExtendedMenuKey | 'evacuation_plan'; label: string; icon: any }[] = [
    { key: 'safety_risk', label: (locale === 'ar' ? 'سجل المخاطر والتفتيش' : 'Safety Risk & Inspection'), icon: ShieldAlert },
    { key: 'clinic_emergency', label: (locale === 'ar' ? 'العيادة والطوارئ' : 'Clinic & Emergency'), icon: Siren },
    { key: 'evacuation_plan', label: (locale === 'ar' ? 'خطة الإخلاء والطوارئ' : 'Evacuation Plan'), icon: BellRing },
    { key: 'permits_equipment', label: (locale === 'ar' ? 'التصاريح والمعدات' : 'Permits & Equipment'), icon: Flame },
    { key: 'training_awareness', label: (locale === 'ar' ? 'التدريب والتوعية' : 'Training & Awareness'), icon: GraduationCap },
    { key: 'risk_analysis', label: (locale === 'ar' ? 'تحليل المخاطر' : 'Risk Analysis'), icon: BarChart3 },
    { key: 'ready_forms', label: (locale === 'ar' ? 'النماذج الجاهزة' : 'Ready Forms'), icon: FileCheck },
    { key: 'settings_zones', label: (locale === 'ar' ? 'الإعدادات والمناطق' : 'Settings & Zones'), icon: Settings },
  ];

  const activeNavLabel = navItems.find((n) => n.key === activeTab)?.label ?? '';

  return (
    <main dir={isAr ? 'rtl' : 'ltr'} className="min-h-screen bg-[#cfe8f3] p-4 pb-24 text-cyan-950 md:p-6">
      <div className="mx-auto max-w-7xl space-y-5">
        <header className="min-w-0 max-w-full overflow-visible rounded-2xl border border-cyan-200 bg-white p-4 shadow-sm">
            <div className="flex flex-col gap-3 border-b border-cyan-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
                <div className="shrink-0 rounded-xl p-1">
                  <BrandLogo compact />
                </div>
                <div className="min-w-0 flex-1">
              <h1 className="line-clamp-2 text-base font-bold leading-snug text-cyan-950 sm:truncate sm:text-xl">{locale === 'ar' ? '\u0646\u0638\u0627\u0645 \u0627\u0644\u0633\u0644\u0627\u0645\u0629 \u0648\u0627\u0644\u0635\u062d\u0629 \u0627\u0644\u0645\u0647\u0646\u064a\u0629' : 'Safety & HSE Platform'}</h1>
              <p className="line-clamp-2 text-[11px] leading-tight text-cyan-700 sm:truncate sm:text-xs">{locale === 'ar' ? '\u0645\u0646\u0635\u0629 \u0645\u0648\u062d\u062f\u0629 \u0644\u0625\u062f\u0627\u0631\u0629 \u0627\u0644\u0633\u0644\u0627\u0645\u0629 \u0648\u062744\u0644\u0645\u0648\u0642\u0639' : 'Unified light-cyan HSE workspace'}</p>
                </div>
              </div>

              {workspaces.length > 0 && (
                <select
                  value={activeWorkspaceId ?? ''}
                  onChange={(e) => setActiveWorkspaceId(e.target.value || null)}
                  className="max-w-full shrink-0 rounded-xl border border-cyan-300 bg-cyan-50 px-3 py-2 text-xs font-medium text-cyan-950"
                >
                  <option value="">{isAr ? '\u0627\u0644\u0643\u0644 / \u063a\u064a\u0631 \u0645\u062d\u062f\u062f' : 'All / Unassigned'}</option>
                  {workspaces.map((ws) => (
                    <option key={ws.id} value={ws.id}>
                      {ws.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
              <button
                type="button"
                onClick={toggleLocale}
                aria-label={locale === 'ar' ? 'Switch to English' : 'التبديل إلى العربية'}
                className="inline-flex shrink-0 items-center rounded-xl border border-cyan-300 bg-white px-3 py-1.5 text-xs font-bold text-cyan-950 whitespace-nowrap hover:bg-cyan-50"
              >
                {locale === 'ar' ? 'EN' : 'عربي'}
              </button>

            <nav className="mt-3 flex min-w-0 max-w-full flex-nowrap items-center gap-2 overflow-x-auto scroll-px-2 px-2 pb-1">
              {navItems.map((item) => {
                const selected = activeTab === item.key;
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
                    {(() => {
                      const IconComp = (item as any).icon;
                      return IconComp ? <IconComp className="h-5 w-5 shrink-0" /> : null;
                    })()}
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
          <TabErrorBoundary tabName={activeNavLabel}>
            <MobileFieldHome
  openCount={(Array.isArray(safetyRecords) ? safetyRecords.filter((r: any) => r?.status === 'open' || r?.status === 'Open' || String(r?.status ?? '').toLowerCase() === 'open').length : 0)}
  permitsCount={(Array.isArray(permits) ? permits.length : 0)}
  onSelectTab={(tab: string) => setActiveTab(tab as any)}
  onQuickHazard={() => setActiveTab('safety_risk' as any)}
  onQuickEmergency={() => setActiveTab('clinic_emergency' as any)}
/>
{activeTab === 'safety_risk' && (
              <SafetyRecordsTab
                {...({
                  records: safetyRecords,
                  workspaceId: resolvedWorkspaceId,
                  onAddRecord: handleAddSafety,
                  onUpdateStatus: handleChangeSafetyStatus,
                  onDeleteRecord: handleDeleteSafety,
                  onRefresh: () => refreshRecords(resolvedWorkspaceId),
                  isLoading: isLoadingRecords,
                } as Record<string, unknown>)}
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
        </section>
      </div>
      <OneHandSafetyBar activeTab={activeTab as any} onSelectTab={(t: string) => setActiveTab(t as any)} openCount={typeof safetyRecords !== 'undefined' && Array.isArray(safetyRecords) ? safetyRecords.filter((r: any) => r?.status === 'open' || String(r?.status ?? '').toLowerCase() === 'open').length : 0} />
    </main>
  );
}










