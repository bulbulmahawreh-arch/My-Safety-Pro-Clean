'use client';

import React, { useEffect, useMemo, useState } from 'react';import { saveEvacuationItemLocally } from '../../lib/evacuationDemoAdapter';
import { enqueueSyncItem } from '../../lib/offlineSyncQueue';

import { fetchEvacuationPlans,
  upsertEvacuationPlan,
  upsertDrillLog,
  logAudit, fetchOrgUnits, type OrgUnitRecord } from '../../lib/safetySync';

export interface RollCallMember {
  id: string;
  name: string;
  role: string;
  status: 'accounted' | 'missing' | 'absent';
}

export interface EvacuationItem {
  id: string;
  zone: string;
  assemblyPoint: string;
  coordinator: string;
  alarmType: string;
  status: 'Active' | 'Review' | 'Drill Pending';
  updatedAt: string;
  roster: RollCallMember[];
}

interface DrillLog {
  id: string;
  planId: string;
  zone: string;
  durationSec: number;
  accounted: number;
  total: number;
  recordedAt: string;
}

const STORAGE_KEY = 'my_safety_pro_evacuation_plans_v1';
const DRILL_LOG_KEY = 'my_safety_pro_evacuation_drills_v1';
const TARGET_DRILL_SEC = 5 * 60;

const DEFAULT_PLANS: EvacuationItem[] = [
  {
    id: 'EVP-01',
    zone: 'المستودعات والتحميل',
    assemblyPoint: 'الساحة الخارجية الشمالية - نقطة A',
    coordinator: 'مسؤول السلامة المناوب',
    alarmType: 'صافرة إنذار + لوحة إنذار مبكر',
    status: 'Active',
    updatedAt: new Date().toLocaleDateString('ar-JO'),
    roster: [
      { id: 'M-1', name: 'مشرف المستودع', role: 'ميداني', status: 'accounted' },
      { id: 'M-2', name: 'سائق رافعة 1', role: 'تشغيل', status: 'missing' },
      { id: 'M-3', name: 'فني التحميل', role: 'مستودع', status: 'accounted' },
    ],
  },
];

function formatDuration(totalSec: number) {
  const m = Math.floor(totalSec / 60).toString().padStart(2, '0');
  const s = (totalSec % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

function mapStatusToDb(status: EvacuationItem['status']): 'Active' | 'Draft' | 'Archived' {
  return status === 'Active' ? 'Active' : 'Draft';
}

function mapStatusFromDb(status?: string): EvacuationItem['status'] {
  if (status === 'Active') return 'Active';
  if (status === 'Draft') return 'Review';
  return 'Drill Pending';
}

export default function EvacuationPlanTab() {
  const isAr = true;
  const [plans, setPlans] = useState<EvacuationItem[]>([]);
  const [orgUnits, setOrgUnits] = useState<OrgUnitRecord[]>(() => { try { return JSON.parse(localStorage.getItem('safety_org_units_cache_v1') || '[]'); } catch { return []; } });
  const [selectedUnitId, setSelectedUnitId] = useState<string>('');
  const [selectedPlanId, setSelectedPlanId] = useState<string>('EVP-01');
  const [zone, setZone] = useState('');
  const [assemblyPoint, setAssemblyPoint] = useState('');
  const [coordinator, setCoordinator] = useState('');
  const [alarmType, setAlarmType] = useState('صافرة إنذار + لوحة إنذار مبكر');
  const [status, setStatus] = useState<EvacuationItem['status']>('Active');

  const [memberName, setMemberName] = useState('');
  const [memberRole, setMemberRole] = useState('');

  const [drillActive, setDrillActive] = useState(false);
  const [remainingSec, setRemainingSec] = useState(TARGET_DRILL_SEC);
  const [overtimeSec, setOvertimeSec] = useState(0);
  const [drillLogs, setDrillLogs] = useState<DrillLog[]>([]);

  useEffect(() => {
    let localPlans: EvacuationItem[] = DEFAULT_PLANS;

    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          localPlans = parsed.map((p: EvacuationItem) => ({
            ...p,
            roster: Array.isArray(p.roster) ? p.roster : [],
          }));
        } else {
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_PLANS));
        }
      } else {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_PLANS));
      }

      setPlans(localPlans);
      setSelectedPlanId(localPlans[0].id);

      const logsRaw = window.localStorage.getItem(DRILL_LOG_KEY);
      if (logsRaw) {
        const parsedLogs = JSON.parse(logsRaw);
        if (Array.isArray(parsedLogs)) setDrillLogs(parsedLogs);
      }
    } catch {
      setPlans(DEFAULT_PLANS);
    }

    // مزامنة خلفية من Supabase مع الحفاظ على الكاش المحلي وقوائم التفقد
    fetchEvacuationPlans()
      .then((remote) => {
        if (!remote || remote.length === 0) return;
        setPlans((current) => {
          const rosterMap = new Map(current.map((p) => [p.id, p.roster]));
          const merged: EvacuationItem[] = remote.map((r) => ({
            id: r.code,
            zone: r.area_name,
            assemblyPoint: r.assembly_point,
            coordinator: r.warden_name,
            alarmType: r.alarm_type,
            status: mapStatusFromDb(r.status),
            updatedAt: r.synced_at
              ? new Date(r.synced_at).toLocaleDateString('ar-JO')
              : new Date().toLocaleDateString('ar-JO'),
            roster: rosterMap.get(r.code) ?? [],
          }));
          try {
            window.localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
          } catch {
            // تجاهل
          }
          return merged;
        });
      })
      .catch((err) => {
        console.warn('Supabase fetch skipped (offline mode):', err?.message || err);
      });
  }, []);

  useEffect(() => {
    if (!drillActive) return;
    const timer = window.setInterval(() => {
      setRemainingSec((prev) => {
        if (prev > 0) return prev - 1;
        setOvertimeSec((o) => o + 1);
        return 0;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [drillActive]);

  const persistPlans = (next: EvacuationItem[]) => {
    setPlans(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(new Event('safety-evacuation-updated'));
    } catch {
      // تجاهل أخطاء التخزين
    }
  };

  const activePlan = useMemo(
    () => plans.find((p) => p.id === selectedPlanId) ?? plans[0] ?? null,
    [plans, selectedPlanId]
  );

  const rosterStats = useMemo(() => {
    const roster = activePlan?.roster ?? [];
    const total = roster.length;
    const accounted = roster.filter((r) => r.status === 'accounted').length;
    const missing = roster.filter((r) => r.status === 'missing').length;
    const absent = roster.filter((r) => r.status === 'absent').length;
    return { total, accounted, missing, absent };
  }, [activePlan]);

  const handleAddPlan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!zone.trim() || !assemblyPoint.trim()) return;
    const item: EvacuationItem = {
      id: `EVP-${Date.now().toString().slice(-4)}`,
      zone: zone.trim(),
      assemblyPoint: assemblyPoint.trim(),
      coordinator: coordinator.trim() || 'غير محدد',
      alarmType: alarmType.trim() || 'إنذار عام',
      status,
      updatedAt: new Date().toLocaleDateString('ar-JO'),
      roster: [],
    };
    const next = [item, ...plans];
    persistPlans(next);
    setSelectedPlanId(item.id);
    setZone('');
    setAssemblyPoint('');
    setCoordinator('');

    // مزامنة مع Supabase في الخلفية
    upsertEvacuationPlan({ code: item.id, area_name: item.zone, assembly_point: item.assemblyPoint, warden_name: item.coordinator, unit_id: selectedUnitId || null,
      alarm_type: item.alarmType,
      status: mapStatusToDb(item.status),
      client_record_id: item.id,
    }).catch((err) => {
      console.warn('Supabase plan sync failed:', err?.message || err);
    });
  };

  const handleDeletePlan = (id: string) => {
    if (!window.confirm('هل أنت متأكد من حذف خطة الإخلاء هذه؟')) return;
    const next = plans.filter((p) => p.id !== id);
    persistPlans(next);
    if (selectedPlanId === id && next[0]) setSelectedPlanId(next[0].id);
  };

  const handleStatusChange = (id: string, nextStatus: EvacuationItem['status']) => {
    const target = plans.find((p) => p.id === id);
    persistPlans(
      plans.map((p) =>
        p.id === id
          ? { ...p, status: nextStatus, updatedAt: new Date().toLocaleDateString('ar-JO') }
          : p
      )
    );

    if (target) {
      upsertEvacuationPlan({ code: target.id, area_name: target.zone, assembly_point: target.assemblyPoint, warden_name: target.coordinator, unit_id: selectedUnitId || null,
        alarm_type: target.alarmType,
        status: mapStatusToDb(nextStatus),
        client_record_id: target.id,
      })
        .then((saved) =>
          logAudit({
            action: 'status_change',
            entityType: 'evacuation_plans',
            entityId: saved.id,
            metadata: { code: target.id, new_status: nextStatus },
          })
        )
        .catch((err) => {
          console.warn('Supabase status sync failed:', err?.message || err);
        });
    }
  };

  const handleAddMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePlan || !memberName.trim()) return;
    const newMember: RollCallMember = {
      id: `M-${Date.now().toString().slice(-4)}`,
      name: memberName.trim(),
      role: memberRole.trim() || 'موظف',
      status: 'missing',
    };
    persistPlans(
      plans.map((p) =>
        p.id === activePlan.id ? { ...p, roster: [...p.roster, newMember] } : p
      )
    );
    setMemberName('');
    setMemberRole('');
  };

  const handleMemberStatus = (memberId: string, nextStatus: RollCallMember['status']) => {
    if (!activePlan) return;
    persistPlans(
      plans.map((p) =>
        p.id === activePlan.id
          ? {
              ...p,
              roster: p.roster.map((m) =>
                m.id === memberId ? { ...m, status: nextStatus } : m
              ),
            }
          : p
      )
    );
  };

  const handleRemoveMember = (memberId: string) => {
    if (!activePlan) return;
    persistPlans(
      plans.map((p) =>
        p.id === activePlan.id
          ? { ...p, roster: p.roster.filter((m) => m.id !== memberId) }
          : p
      )
    );
  };

  const triggerEmergencyMode = () => {
    setDrillActive(true);
    setRemainingSec(TARGET_DRILL_SEC);
    setOvertimeSec(0);
  };

  const finishEmergencyDrill = () => {
    if (!activePlan) {
      setDrillActive(false);
      return;
    }
    const elapsedSec = TARGET_DRILL_SEC - remainingSec + overtimeSec;
    const entry: DrillLog = {
      id: `DRL-${Date.now().toString().slice(-4)}`,
      planId: activePlan.id,
      zone: activePlan.zone,
      durationSec: elapsedSec,
      accounted: rosterStats.accounted,
      total: rosterStats.total,
      recordedAt: new Date().toLocaleString('ar-JO'),
    };
    const nextLogs = [entry, ...drillLogs].slice(0, 15);
    setDrillLogs(nextLogs);
    try {
      window.localStorage.setItem(DRILL_LOG_KEY, JSON.stringify(nextLogs));
    } catch {
      // تجاهل
    }

    // مزامنة سجل التمرين مع Supabase وتسجيله في audit_logs
    upsertDrillLog({ plan_code: activePlan.id, unit_id: selectedUnitId || null,
      target_sec: TARGET_DRILL_SEC,
      elapsed_sec: elapsedSec,
      overtime_sec: overtimeSec,
      total_count: rosterStats.total,
      accounted_count: rosterStats.accounted,
      missing_count: rosterStats.missing,
      absent_count: rosterStats.absent,
      client_record_id: entry.id,
    }).catch((err) => {
      console.warn('Supabase drill sync failed:', err?.message || err);
      try {
        enqueueSyncItem('evacuation_drill', String(entry?.id ?? ''), {
          plan_code: activePlan.id,
          unit_id: selectedUnitId || null,
          target_sec: TARGET_DRILL_SEC,
          elapsed_sec: elapsedSec,
          overtime_sec: overtimeSec,
          total_count: rosterStats.total,
          accounted_count: rosterStats.accounted,
          missing_count: rosterStats.missing,
          absent_count: rosterStats.absent,
          client_record_id: entry.id,
        }, String((err as { message?: unknown })?.message || err || 'offline'));
        saveEvacuationItemLocally({
          id: String(entry?.id ?? ''),
          title: String(((activePlan as unknown as Record<string, unknown>)?.title ?? (activePlan as unknown as Record<string, unknown>)?.name ?? activePlan?.id ?? 'Evacuation Drill')),
          zone_name: String(selectedUnitId || 'General'),
          drill_type: 'Evacuation Drill',
          status: 'Offline Sync Pending',
          updated_at: new Date().toISOString(),
        });
      } catch {}
    });

    setDrillActive(false);
  };

  return (
    <div className="msp-page-shell space-y-5" dir="rtl">
      <style>{`
        @media print {
          .no-print { display: none !important; }
          .print-sheet { border: 1px solid #0f172a !important; box-shadow: none !important; }
        }
      `}</style>

      {/* شريط التشغيل الميداني السريع */}
      <div className="rounded-xl border-2 border-red-600 bg-white p-4 shadow-sm print-sheet">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">
              خطة الإخلاء والطوارئ — وضع التشغيل الميداني
            </h2>
            <p className="text-[16px] text-slate-600">
              طوارئ: الدفاع المدني 911 — الشرطة 911 — تحقق فوري من التفقد والطباعة المعتمدة.
            </p>
          </div>
          <div className="no-print flex flex-wrap items-center gap-3">
            {!drillActive ? (
              <button
                type="button"
                onClick={triggerEmergencyMode}
                className="rounded-lg bg-red-700 px-4 py-2 text-[16px] font-extrabold text-white shadow hover:bg-red-800"
              >
                إعلان إخلاء نشط
              </button>
            ) : (
              <button
                type="button"
                onClick={finishEmergencyDrill}
                className="rounded-lg bg-emerald-700 px-4 py-2 text-[16px] font-extrabold text-white shadow hover:bg-emerald-800"
              >
                إنهاء وحفظ التمرين (
                {overtimeSec > 0 ? formatDuration(overtimeSec) : formatDuration(remainingSec)})
              </button>
            )}
            <button
              type="button"
              onClick={() => window.print()}
              className="rounded-lg bg-[#0c4a6e] px-4 py-2 text-[16px] font-bold text-white hover:bg-[#075985]"
            >
              طباعة الخطة والتفقد
            </button>
          </div>
        </div>

        {drillActive && activePlan && (
          <div className="mt-4 rounded-xl border border-red-500 bg-red-50 p-4 text-red-950">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-[16px] font-bold uppercase text-red-700">
                  حالة طوارئ مفعّلة الآن
                </div>
                <div className="text-xl font-black">{activePlan.zone}</div>
                <div className="text-[16px] font-semibold">
                  نقطة التجمع: {activePlan.assemblyPoint}
                </div>
                <div className="text-[16px]">
                  المسؤول: {activePlan.coordinator} — الإنذار: {activePlan.alarmType}
                </div>
              </div>
              <div className="rounded-lg bg-red-700 px-5 py-3 text-center text-white">
                <div className="text-[11px] opacity-90">العد التنازلي (هدف 5 دقائق)</div>
                <div className="font-mono text-3xl font-black">
                  {overtimeSec > 0 ? formatDuration(overtimeSec) : formatDuration(remainingSec)}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* قائمة التفقد (Headcount) للخطة المختارة */}
      {activePlan && (
        <div className="rounded-xl border border-slate-300 bg-white p-4 shadow-sm print-sheet">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-[16px] font-bold text-[#0c4a6e]">قائمة التفقد:</span>
              <select
                value={activePlan.id}
                onChange={(e) => setSelectedPlanId(e.target.value)}
                className="no-print rounded-lg border border-slate-300 px-4 py-2.5 text-[16px] font-semibold"
              >
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.id} — {p.zone}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap gap-3 text-[16px] font-bold">
              <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-800">
                الإجمالي: {rosterStats.total}
              </span>
              <span className="rounded-full bg-emerald-100 px-3 py-1 text-emerald-800">
                تم التفقد: {rosterStats.accounted}
              </span>
              <span className="rounded-full bg-amber-100 px-3 py-1 text-amber-900">
                مفقود/بانتظار: {rosterStats.missing}
              </span>
              <span className="rounded-full bg-slate-200 px-3 py-1 text-slate-700">
                غياب: {rosterStats.absent}
              </span>
            </div>
          </div>

          <form onSubmit={handleAddMember} className="no-print mt-3 flex flex-wrap gap-3">
            <input
              value={memberName}
              onChange={(e) => setMemberName(e.target.value)}
              placeholder="اسم الموظف أو العامل *"
              className="min-w-[180px] flex-1 rounded-lg border border-slate-300 px-4 py-2.5 text-[16px]"
            />
            <input
              value={memberRole}
              onChange={(e) => setMemberRole(e.target.value)}
              placeholder="القسم / الدور"
              className="min-w-[140px] rounded-lg border border-slate-300 px-4 py-2.5 text-[16px]"
            />
            <button
              type="submit"
              className="rounded-lg bg-[#15803d] px-4 py-1.5 text-[16px] font-bold text-white hover:bg-[#166534]"
            >
              إضافة للقائمة
            </button>
          </form>

          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-right text-[16px]">
              <thead>
                <tr>
                  <th className="px-3 py-2">الاسم</th>
                  <th className="px-3 py-2">الدور / القسم</th>
                  <th className="px-3 py-2">الحالة</th>
                  <th className="no-print px-3 py-2">إجراء سريع</th>
                </tr>
              </thead>
              <tbody>
                {activePlan.roster.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-3 py-4 text-center text-slate-500">
                      أضف أسماء العاملين في هذا القسم لبدء التفقد الميداني.
                    </td>
                  </tr>
                ) : (
                  activePlan.roster.map((m) => (
                    <tr key={m.id} className="border-t border-slate-100">
                      <td className="px-3 py-2 font-semibold">{m.name}</td>
                      <td className="px-3 py-2 text-slate-600">{m.role}</td>
                      <td className="px-3 py-2">
                        {m.status === 'accounted' && (
                          <span className="rounded bg-emerald-100 px-3 py-1 text-[16px] font-bold text-emerald-800">
                            تم التفقد
                          </span>
                        )}
                        {m.status === 'missing' && (
                          <span className="rounded bg-red-100 px-3 py-1 text-[16px] font-bold text-red-800">
                            مفقود / بانتظار
                          </span>
                        )}
                        {m.status === 'absent' && (
                          <span className="rounded bg-slate-200 px-3 py-1 text-[16px] font-bold text-slate-700">
                            غياب
                          </span>
                        )}
                      </td>
                      <td className="no-print px-3 py-2 whitespace-nowrap">
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleMemberStatus(m.id, 'accounted')}
                            className="rounded bg-emerald-600 px-2.5 py-1 text-[16px] font-bold text-white hover:bg-emerald-700"
                          >
                            حاضر
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMemberStatus(m.id, 'missing')}
                            className="rounded bg-amber-500 px-2.5 py-1 text-[16px] font-bold text-white hover:bg-amber-600"
                          >
                            مفقود
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMemberStatus(m.id, 'absent')}
                            className="rounded bg-slate-500 px-2.5 py-1 text-[16px] font-bold text-white hover:bg-slate-600"
                          >
                            غياب
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveMember(m.id)}
                            className="rounded bg-red-600 px-2 py-1 text-[16px] font-bold text-white hover:bg-red-700"
                          >
                            حذف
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
      )}

      {/* إضافة خطة إخلاء جديدة */}
      <div className="no-print rounded-xl border border-[#0284c7] bg-white p-4 shadow-sm">
        <h3 className="text-base font-bold text-[#0c4a6e]">إضافة خطة إخلاء جديدة</h3>
        <form onSubmit={handleAddPlan} className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-5">
          <input
            value={zone}
            onChange={(e) => setZone(e.target.value)}
            placeholder="المنطقة / القسم *"
            className="rounded-lg border border-slate-300 px-3 py-2 text-[16px]"
          />
          <input
            value={assemblyPoint}
            onChange={(e) => setAssemblyPoint(e.target.value)}
            placeholder="نقطة التجمع *"
            className="rounded-lg border border-slate-300 px-3 py-2 text-[16px]"
          />
          <input
            value={coordinator}
            onChange={(e) => setCoordinator(e.target.value)}
            placeholder="مسؤول الإخلاء"
            className="rounded-lg border border-slate-300 px-3 py-2 text-[16px]"
          />
          <input
            value={alarmType}
            onChange={(e) => setAlarmType(e.target.value)}
            placeholder="وسيلة الإنذار"
            className="rounded-lg border border-slate-300 px-3 py-2 text-[16px]"
          />
          <div className="flex gap-3">
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as EvacuationItem['status'])}
              className="rounded-lg border border-slate-300 px-2 py-2 text-[16px]"
            >
              <option value="Active">{isAr ? "نشط" : "Active"}</option>
              <option value="Review">{isAr ? "قيد المراجعة" : "Review"}</option>
              <option value="Drill Pending">{isAr ? "بانتظار التمرين" : "Drill Pending"}</option>
            </select>
            <button
              type="submit"
              className="rounded-lg bg-[#15803d] px-4 py-2 text-[16px] font-bold text-white hover:bg-[#166534]"
            >
              حفظ
            </button>
          </div>
        </form>
      </div>

      {/* جدول خطط الإخلاء */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm print-sheet">
        <table className="w-full text-right text-[16px]">
          <thead>
            <tr>
              <th className="px-3 py-2.5">الرمز</th>
              <th className="px-3 py-2.5">المنطقة</th>
              <th className="px-3 py-2.5">نقطة التجمع</th>
              <th className="px-3 py-2.5">المسؤول</th>
              <th className="px-3 py-2.5">الإنذار</th>
              <th className="px-3 py-2.5">التاريخ</th>
              <th className="no-print px-3 py-2.5">إجراءات</th>
            </tr>
          </thead>
          <tbody>
            {plans.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-center text-slate-500">
                  لا توجد خطط إخلاء مسجلة حالياً.
                </td>
              </tr>
            ) : (
              plans.map((item) => (
                <tr
                  key={item.id}
                  onClick={() => setSelectedPlanId(item.id)}
                  className={`cursor-pointer border-t border-slate-100 ${
                    activePlan?.id === item.id ? 'bg-sky-50/70' : ''
                  }`}
                >
                  <td className="px-3 py-2.5 font-mono text-[16px]">{item.id}</td>
                  <td className="px-3 py-2.5 font-semibold">{item.zone}</td>
                  <td className="px-3 py-2.5">{item.assemblyPoint}</td>
                  <td className="px-3 py-2.5">{item.coordinator}</td>
                  <td className="px-3 py-2.5">{item.alarmType}</td>
                  <td className="px-3 py-2.5">{item.updatedAt}</td>
                  <td
                    className="no-print px-3 py-2.5 whitespace-nowrap"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center gap-3">
                      <select
                        value={item.status}
                        onChange={(e) =>
                          handleStatusChange(item.id, e.target.value as EvacuationItem['status'])
                        }
                        className="rounded-lg border border-amber-500 bg-amber-50 px-2 py-1 text-[16px] font-semibold text-amber-900"
                      >
                        <option value="Active">{isAr ? "نشط" : "Active"}</option>
                        <option value="Review">{isAr ? "قيد المراجعة" : "Review"}</option>
                        <option value="Drill Pending">{isAr ? "بانتظار التمرين" : "Drill Pending"}</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => handleDeletePlan(item.id)}
                        className="rounded-lg bg-red-600 px-2.5 py-1 text-[16px] font-bold text-white hover:bg-red-700"
                      >
                        حذف
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* سجل التمارين المنفذة */}
      {drillLogs.length > 0 && (
        <div className="no-print rounded-2xl border-2 border-slate-200/90 bg-white p-5 shadow-sm">
          <h3 className="text-[16px] font-bold text-slate-800">
            سجل التمارين وحالات الإخلاء الأخيرة
          </h3>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full text-right text-[16px]">
              <thead>
                <tr>
                  <th className="px-2.5 py-2">الرمز</th>
                  <th className="px-2.5 py-2">المنطقة</th>
                  <th className="px-2.5 py-2">المدة</th>
                  <th className="px-2.5 py-2">التفقد</th>
                  <th className="px-2.5 py-2">التاريخ والوقت</th>
                </tr>
              </thead>
              <tbody>
                {drillLogs.map((log) => (
                  <tr key={log.id} className="border-t border-slate-100">
                    <td className="px-2.5 py-2 font-mono">{log.id}</td>
                    <td className="px-2.5 py-2 font-semibold">{log.zone}</td>
                    <td className="px-2.5 py-2 font-mono">{formatDuration(log.durationSec)}</td>
                    <td className="px-2.5 py-2">
                      {log.accounted} / {log.total}
                    </td>
                    <td className="px-2.5 py-2 text-slate-600">{log.recordedAt}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
