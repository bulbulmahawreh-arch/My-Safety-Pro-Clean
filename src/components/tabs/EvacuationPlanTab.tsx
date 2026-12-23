'use client';

import React, { useEffect, useMemo, useState } from 'react';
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
    zone: '?????????? ????????',
    assemblyPoint: '?????? ???????? ???????? - ???? A',
    coordinator: '????? ??????? ???????',
    alarmType: '????? ????? + ???? ????? ????',
    status: 'Active',
    updatedAt: new Date().toLocaleDateString('ar-JO'),
    roster: [
      { id: 'M-1', name: '???? ????????', role: '??????', status: 'accounted' },
      { id: 'M-2', name: '???? ????? 1', role: '?????', status: 'missing' },
      { id: 'M-3', name: '??? ???????', role: '??????', status: 'accounted' },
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
  const [alarmType, setAlarmType] = useState('????? ????? + ???? ????? ????');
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

    // ?????? ????? ?? Supabase ?? ?????? ??? ????? ?????? ?????? ??????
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
            // ?????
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
      // ????? ????? ???????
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
      coordinator: coordinator.trim() || '??? ????',
      alarmType: alarmType.trim() || '????? ???',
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

    // ?????? ?? Supabase ?? ???????
    upsertEvacuationPlan({ code: item.id, area_name: item.zone, assembly_point: item.assemblyPoint, warden_name: item.coordinator, unit_id: selectedUnitId || null,
      alarm_type: item.alarmType,
      status: mapStatusToDb(item.status),
      client_record_id: item.id,
    }).catch((err) => {
      console.warn('Supabase plan sync failed:', err?.message || err);
    });
  };

  const handleDeletePlan = (id: string) => {
    if (!window.confirm('?? ??? ????? ?? ??? ??? ??????? ????')) return;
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
      role: memberRole.trim() || '????',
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
      // ?????
    }

    // ?????? ??? ??????? ?? Supabase ??????? ?? audit_logs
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
    });

    setDrillActive(false);
  };

  return (
    <div className="space-y-5" dir="rtl">
      <style>{`
        @media print {
          .no-print { display: none !important; }
          .print-sheet { border: 1px solid #0f172a !important; box-shadow: none !important; }
        }
      `}</style>

      {/* ???? ??????? ???????? ?????? */}
      <div className="rounded-xl border-2 border-red-600 bg-white p-4 shadow-sm print-sheet">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">
              ??? ??????? ???????? — ??? ??????? ????????
            </h2>
            <p className="text-xs text-slate-600">
              ?????: ?????? ?????? 911 — ?????? 911 — ???? ???? ?? ?????? ???????? ????????.
            </p>
          </div>
          <div className="no-print flex flex-wrap items-center gap-2">
            {!drillActive ? (
              <button
                type="button"
                onClick={triggerEmergencyMode}
                className="rounded-lg bg-red-700 px-4 py-2 text-sm font-extrabold text-white shadow hover:bg-red-800"
              >
                ????? ????? ???
              </button>
            ) : (
              <button
                type="button"
                onClick={finishEmergencyDrill}
                className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-extrabold text-white shadow hover:bg-emerald-800"
              >
                ????? ???? ??????? (
                {overtimeSec > 0 ? formatDuration(overtimeSec) : formatDuration(remainingSec)})
              </button>
            )}
            <button
              type="button"
              onClick={() => window.print()}
              className="rounded-lg bg-[#0c4a6e] px-4 py-2 text-sm font-bold text-white hover:bg-[#075985]"
            >
              ????? ????? ???????
            </button>
          </div>
        </div>

        {drillActive && activePlan && (
          <div className="mt-4 rounded-xl border border-red-500 bg-red-50 p-4 text-red-950">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-xs font-bold uppercase text-red-700">
                  ???? ????? ?????? ????
                </div>
                <div className="text-xl font-black">{activePlan.zone}</div>
                <div className="text-sm font-semibold">
                  ???? ??????: {activePlan.assemblyPoint}
                </div>
                <div className="text-xs">
                  ???????: {activePlan.coordinator} — ???????: {activePlan.alarmType}
                </div>
              </div>
              <div className="rounded-lg bg-red-700 px-5 py-3 text-center text-white">
                <div className="text-[11px] opacity-90">???? ???????? (??? 5 ?????)</div>
                <div className="font-mono text-3xl font-black">
                  {overtimeSec > 0 ? formatDuration(overtimeSec) : formatDuration(remainingSec)}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ????? ?????? (Headcount) ????? ???????? */}
      {activePlan && (
        <div className="rounded-xl border border-slate-300 bg-white p-4 shadow-sm print-sheet">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-bold text-[#0c4a6e]">????? ??????:</span>
              <select
                value={activePlan.id}
                onChange={(e) = id="field_13" name="field_13"> setSelectedPlanId(e.target.value)}
                className="no-print rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold"
              >
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.id} — {p.zone}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap gap-2 text-xs font-bold">
              <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-800">
                ????????: {rosterStats.total}
              </span>
              <span className="rounded-full bg-emerald-100 px-3 py-1 text-emerald-800">
                ?? ??????: {rosterStats.accounted}
              </span>
              <span className="rounded-full bg-amber-100 px-3 py-1 text-amber-900">
                ?????/???????: {rosterStats.missing}
              </span>
              <span className="rounded-full bg-slate-200 px-3 py-1 text-slate-700">
                ????: {rosterStats.absent}
              </span>
            </div>
          </div>

          <form onSubmit={handleAddMember} className="no-print mt-3 flex flex-wrap gap-2">
            <input
              value={memberName}
              onChange={(e) = id="field_14" name="field_14"> setMemberName(e.target.value)}
              placeholder="??? ?????? ?? ?????? *"
              className="min-w-[180px] flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            />
            <input
              value={memberRole}
              onChange={(e) = id="field_15" name="field_15"> setMemberRole(e.target.value)}
              placeholder="????? / ?????"
              className="min-w-[140px] rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            />
            <button
              type="submit"
              className="rounded-lg bg-[#15803d] px-4 py-1.5 text-sm font-bold text-white hover:bg-[#166534]"
            >
              ????? ???????
            </button>
          </form>

          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead>
                <tr>
                  <th className="px-3 py-2">?????</th>
                  <th className="px-3 py-2">????? / ?????</th>
                  <th className="px-3 py-2">??????</th>
                  <th className="no-print px-3 py-2">????? ????</th>
                </tr>
              </thead>
              <tbody>
                {activePlan.roster.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-3 py-4 text-center text-slate-500">
                      ??? ????? ???????? ?? ??? ????? ???? ?????? ????????.
                    </td>
                  </tr>
                ) : (
                  activePlan.roster.map((m) => (
                    <tr key={m.id} className="border-t border-slate-100">
                      <td className="px-3 py-2 font-semibold">{m.name}</td>
                      <td className="px-3 py-2 text-slate-600">{m.role}</td>
                      <td className="px-3 py-2">
                        {m.status === 'accounted' && (
                          <span className="rounded bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-800">
                            ?? ??????
                          </span>
                        )}
                        {m.status === 'missing' && (
                          <span className="rounded bg-red-100 px-2 py-0.5 text-xs font-bold text-red-800">
                            ????? / ???????
                          </span>
                        )}
                        {m.status === 'absent' && (
                          <span className="rounded bg-slate-200 px-2 py-0.5 text-xs font-bold text-slate-700">
                            ????
                          </span>
                        )}
                      </td>
                      <td className="no-print px-3 py-2 whitespace-nowrap">
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleMemberStatus(m.id, 'accounted')}
                            className="rounded bg-emerald-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-emerald-700"
                          >
                            ????
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMemberStatus(m.id, 'missing')}
                            className="rounded bg-amber-500 px-2.5 py-1 text-xs font-bold text-white hover:bg-amber-600"
                          >
                            ?????
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMemberStatus(m.id, 'absent')}
                            className="rounded bg-slate-500 px-2.5 py-1 text-xs font-bold text-white hover:bg-slate-600"
                          >
                            ????
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveMember(m.id)}
                            className="rounded bg-red-600 px-2 py-1 text-xs font-bold text-white hover:bg-red-700"
                          >
                            ???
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

      {/* ????? ??? ????? ????? */}
      <div className="no-print rounded-xl border border-[#0284c7] bg-white p-4 shadow-sm">
        <h3 className="text-base font-bold text-[#0c4a6e]">????? ??? ????? ?????</h3>
        <form onSubmit={handleAddPlan} className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-5">
          <input
            value={zone}
            onChange={(e) = id="field_16" name="field_16"> setZone(e.target.value)}
            placeholder="??????? / ????? *"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            value={assemblyPoint}
            onChange={(e) = id="field_17" name="field_17"> setAssemblyPoint(e.target.value)}
            placeholder="???? ?????? *"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            value={coordinator}
            onChange={(e) = id="field_18" name="field_18"> setCoordinator(e.target.value)}
            placeholder="????? ???????"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            value={alarmType}
            onChange={(e) = id="field_19" name="field_19"> setAlarmType(e.target.value)}
            placeholder="????? ???????"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <div className="flex gap-2">
            <select
              value={status}
              onChange={(e) = id="field_20" name="field_20"> setStatus(e.target.value as EvacuationItem['status'])}
              className="rounded-lg border border-slate-300 px-2 py-2 text-sm"
            >
              <option value="Active">{isAr ? "???" : "Active"}</option>
              <option value="Review">{isAr ? "??? ????????" : "Review"}</option>
              <option value="Drill Pending">{isAr ? "??????? ???????" : "Drill Pending"}</option>
            </select>
            <button
              type="submit"
              className="rounded-lg bg-[#15803d] px-4 py-2 text-sm font-bold text-white hover:bg-[#166534]"
            >
              ???
            </button>
          </div>
        </form>
      </div>

      {/* ???? ??? ??????? */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm print-sheet">
        <table className="w-full text-right text-sm">
          <thead>
            <tr>
              <th className="px-3 py-2.5">?????</th>
              <th className="px-3 py-2.5">???????</th>
              <th className="px-3 py-2.5">???? ??????</th>
              <th className="px-3 py-2.5">???????</th>
              <th className="px-3 py-2.5">???????</th>
              <th className="px-3 py-2.5">???????</th>
              <th className="no-print px-3 py-2.5">???????</th>
            </tr>
          </thead>
          <tbody>
            {plans.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-center text-slate-500">
                  ?? ???? ??? ????? ????? ??????.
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
                  <td className="px-3 py-2.5 font-mono text-xs">{item.id}</td>
                  <td className="px-3 py-2.5 font-semibold">{item.zone}</td>
                  <td className="px-3 py-2.5">{item.assemblyPoint}</td>
                  <td className="px-3 py-2.5">{item.coordinator}</td>
                  <td className="px-3 py-2.5">{item.alarmType}</td>
                  <td className="px-3 py-2.5">{item.updatedAt}</td>
                  <td
                    className="no-print px-3 py-2.5 whitespace-nowrap"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center gap-2">
                      <select
                        value={item.status}
                        onChange={(e) = id="field_21" name="field_21">
                          handleStatusChange(item.id, e.target.value as EvacuationItem['status'])
                        }
                        className="rounded-lg border border-amber-500 bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-900"
                      >
                        <option value="Active">{isAr ? "???" : "Active"}</option>
                        <option value="Review">{isAr ? "??? ????????" : "Review"}</option>
                        <option value="Drill Pending">{isAr ? "??????? ???????" : "Drill Pending"}</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => handleDeletePlan(item.id)}
                        className="rounded-lg bg-red-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-red-700"
                      >
                        ???
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* ??? ???????? ??????? */}
      {drillLogs.length > 0 && (
        <div className="no-print rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <h3 className="text-sm font-bold text-slate-800">
            ??? ???????? ?????? ??????? ???????
          </h3>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead>
                <tr>
                  <th className="px-2.5 py-2">?????</th>
                  <th className="px-2.5 py-2">???????</th>
                  <th className="px-2.5 py-2">?????</th>
                  <th className="px-2.5 py-2">??????</th>
                  <th className="px-2.5 py-2">??????? ??????</th>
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
