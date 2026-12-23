'use client';

import React, { useEffect, useState } from 'react';
import {
  appendAuditLog,
  getAuditLogs,
  getLtiFreeDays,
  getStopWorkRecords,
  getWorkspaceSector,
  saveStopWorkRecords,
  SECTOR_PROFILES,
  setLtiFreeDays,
  setWorkspaceSector,
} from '../services/hseCoreService';
import {
  AuditLogEntry,
  SectorType,
  StopWorkAuthorityRecord,
} from '../types/hse-core';

interface Props {
  workspaceId: string;
  onOpenSuiteModal?: () => void;
  onCreateCapaTask?: (title: string, description: string, sourceModule: string) => void;
  isAr?: boolean;
}

export default function CommandStrip({ workspaceId,
  onOpenSuiteModal,
  onCreateCapaTask, isAr = true }: Props) {
  const [sector, setSector] = useState<SectorType>('universal');
  const [ltiDays, setLtiDays] = useState<number>(120);
  const [swaList, setSwaList] = useState<StopWorkAuthorityRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [swaFormOpen, setSwaFormOpen] = useState(false);
  const [auditOpen, setAuditOpen] = useState(false);
  const [swaZone, setSwaZone] = useState('');
  const [swaHazard, setSwaHazard] = useState('');

  useEffect(() => {
    setSector(getWorkspaceSector(workspaceId));
    setLtiDays(getLtiFreeDays(workspaceId));
    setSwaList(getStopWorkRecords(workspaceId));
    setAuditLogs(getAuditLogs(workspaceId));
  }, [workspaceId]);

  const refreshAudit = () => {
    setAuditLogs(getAuditLogs(workspaceId));
  };

  const handleSectorChange = (nextSector: SectorType) => {
    setSector(nextSector);
    setWorkspaceSector(workspaceId, nextSector);
    refreshAudit();
  };

  const handleUpdateLti = (nextValue: number) => {
    const safeVal = Math.max(0, nextValue);
    setLtiDays(safeVal);
    setLtiFreeDays(workspaceId, safeVal);
    appendAuditLog({
      workspaceId,
        moduleName: '???? ?????? ??????',
      action: 'UPDATE_LTI_DAYS',
      actorName: 'Safety Officer',
      actorRole: 'Safety Officer',
        details: `?? ??? ???? ?????? ?????? ??? ${safeVal}`,
    });
    refreshAudit();
  };

  const handleTriggerSwa = (e: React.FormEvent) => {
    e.preventDefault();
    if (!swaZone.trim() || !swaHazard.trim()) return;

    const record: StopWorkAuthorityRecord = {
      id: `swa_${Date.now()}`,
      workspaceId,
      locationOrZone: swaZone.trim(),
      hazardSummary: swaHazard.trim(),
      issuedBy: 'Field / Safety User',
      issuedAt: new Date().toISOString(),
      status: 'active',
      rootCauseClosed: false,
    };

    const updated = [record, ...swaList];
    setSwaList(updated);
    saveStopWorkRecords(workspaceId, updated);
    appendAuditLog({
      workspaceId,
      moduleName: 'Stop Work Authority',
      action: 'STOP_WORK_ISSUED',
      actorName: 'Field / Safety User',
      actorRole: 'Safety Officer',
      details: `${record.locationOrZone}: ${record.hazardSummary}`,
    });

    if (onCreateCapaTask) {
      onCreateCapaTask(
        `????? ??? ??? ??? (SWA)`,
        record.hazardSummary,
        'Stop Work Authority'
      );
    }

    setSwaZone('');
    setSwaHazard('');
    setSwaFormOpen(false);
    refreshAudit();
  };

  const handleResolveSwa = (id: string) => {
    const updated = swaList.map((item) =>
      item.id === id
        ? {
            ...item,
            status: 'resolved' as const,
            rootCauseClosed: true,
            approvedBySafetyManager: 'Safety Manager',
            resolvedAt: new Date().toISOString(),
          }
        : item
    );
    setSwaList(updated);
    saveStopWorkRecords(workspaceId, updated);
    appendAuditLog({
      workspaceId,
      moduleName: 'Stop Work Authority',
      action: 'STOP_WORK_RESOLVED',
      actorName: 'Safety Manager',
      actorRole: 'Admin',
        details: `?? ?????? ????? ????? ${id}`,
    });
    refreshAudit();
  };

  const activeSwaList = swaList.filter((s) => s.status === 'active');
  const currentProfile = SECTOR_PROFILES[sector];

  return (
    <section
      className="mb-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-slate-900 shadow-sm"
      dir="rtl"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="rounded-lg bg-emerald-700 px-3.5 py-2 text-white">
        <div className="text-xs opacity-90">{isAr ? '???? ???? ???????' : 'Consecutive Safe Days'} (LTI-Free)</div>
            <div className="mt-0.5 flex items-center gap-2 text-lg font-bold">
          <span>{ltiDays} {isAr ? '???' : 'days'}</span>
              <button
                type="button"
                onClick={() => handleUpdateLti(ltiDays + 1)}
                className="rounded bg-white/20 px-2 py-0.5 text-xs hover:bg-white/30"
                title={isAr ? '????? ???? ????' : 'Add safe days'}
              >
                +1
              </button>
              <button
                type="button"
                onClick={() => handleUpdateLti(0)}
                className="rounded bg-black/20 px-2 py-0.5 text-xs hover:bg-black/30"
                title={isAr ? '????? ??????' : 'Reset counter'}
              >
                0
              </button>
            </div>
          </div>

          <div className="rounded-lg border bg-white px-3.5 py-2">
            <label className="block text-xs text-slate-500">
              {isAr ? '??? ??????' : 'Sector Profile'}
            </label>
            <select
              value={sector}
              onChange={(e) = id="field_102" name="field_102"> handleSectorChange(e.target.value as SectorType)}
              className="mt-0.5 rounded border border-slate-300 px-2.5 py-1 text-sm font-semibold text-slate-800"
            >
              {Object.values(SECTOR_PROFILES).map((prof) => (
                <option key={prof.id} value={prof.id}>
                  {prof.labelAr}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSwaFormOpen((prev) => !prev)}
            className="rounded-lg bg-red-700 px-4 py-2 text-sm font-bold text-white hover:bg-red-800"
          >
              ????? ??? ??? ??? (SWA)
              {activeSwaList.length > 0 ? `[${activeSwaList.length}] ${isAr ? '???' : 'Active'}` : ''}
          </button>

          <button
            type="button"
            onClick={() => {
              refreshAudit();
              setAuditOpen((prev) => !prev);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
          >
              {isAr ? '??? ???????' : 'Audit Log'} ({auditLogs.length})
          </button>

          {onOpenSuiteModal && (
            <button
              type="button"
              onClick={onOpenSuiteModal}
              className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-bold text-white hover:bg-blue-800"
            >
            {isAr ? '??????? ???????? ????????' : 'Shared Units & Audit'}
            </button>
          )}
        </div>
      </div>

      <p className="mt-2 text-xs text-slate-600">{isAr ? '???? ??? ??????? ??????? ??????? ??????? ???????? ??????? ????????? ??? ??????? ? ??? ??????? 180' : 'Combines evacuation readiness, fire preparedness, live hazards, and cross-site compliance. Evacuation target: 180 seconds.'}</p>

      {swaFormOpen && (
        <form
          onSubmit={handleTriggerSwa}
          className="mt-3 flex flex-wrap gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm"
        >
          <input
            className="min-w-[180px] flex-1 rounded border bg-white px-2.5 py-1.5 field-control"
            placeholder={isAr ? '??? ????? ??? ?????' : 'New workspace name'}
            value={swaZone}
            onChange={(e) = id="field_103" name="field_103"> setSwaZone(e.target.value)}
          />
          <input
            className="min-w-[220px] flex-[2] rounded border bg-white px-2.5 py-1.5 field-control"
            placeholder={isAr ? '?????? ?? ??? ???????' : 'Update note or reason'}
            value={swaHazard}
            onChange={(e) = id="field_104" name="field_104"> setSwaHazard(e.target.value)}
          />
          <button
            type="submit"
            className="rounded bg-red-700 px-4 py-1.5 font-semibold text-white hover:bg-red-800"
          >
              {isAr ? '?????' : 'Add'}
          </button>
        </form>
      )}

      {activeSwaList.length > 0 && (
        <div className="mt-3 space-y-1.5 text-xs">
          {activeSwaList.map((s) => (
            <div
              key={s.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded border border-red-300 bg-white px-3 py-2"
            >
              <span>
                <strong className="text-red-700">?????: {s.locationOrZone}</strong> —{' '}
                {s.hazardSummary}
              </span>
              <button
                type="button"
                onClick={() => handleResolveSwa(s.id)}
                className="rounded bg-emerald-700 px-2.5 py-1 font-semibold text-white hover:bg-emerald-800"
              >
              {isAr ? '????? ??????' : 'Update Status'}
              </button>
            </div>
          ))}
        </div>
      )}

      {auditOpen && (
        <div className="mt-3 max-h-48 overflow-y-auto rounded-lg border bg-white p-3 text-xs">
          <div className="mb-2 font-bold text-slate-800">
            {isAr ? '??? ???????' : 'Audit Trail'}
          </div>
          {auditLogs.length === 0 ? (
            <div className="text-slate-500">?? ???? ????? ????? ???.</div>
          ) : (
            <div className="space-y-1.5">
              {auditLogs.slice(0, 15).map((log) => (
                <div
                  key={log.id}
                  className="flex flex-wrap items-center justify-between gap-2 border-b pb-1 last:border-b-0"
                >
                  <span>
                    <strong>[{log.moduleName}]</strong> {log.action} — {log.details || ''}
                  </span>
                  <span className="text-slate-500">
                    {log.actorName} ({log.actorRole}) •{' '}
                    {new Date(log.timestampIso).toLocaleString('ar-JO')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
