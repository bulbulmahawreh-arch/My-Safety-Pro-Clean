'use client';

import React, { useMemo, useState } from "react";
import { AuditAction, readAuditLog } from "../lib/auditLog";

interface AuditLogModalProps {
  open: boolean;
  onClose: () => void;
}

export function AuditLogModal({ open, onClose }: AuditLogModalProps) {
  const [filter, setFilter] = useState<"ALL" | AuditAction>("ALL");
  const [query, setQuery] = useState("");

  const entries = useMemo(() => {
    if (!open) return [];
    const list = readAuditLog();
    return list.filter((item) => {
      const matchesAction = filter === "ALL" || item.action === filter;
      const q = query.trim().toLowerCase();
      if (!q) return matchesAction;
      const hay = [item.action, item.actor, item.role, item.targetType, item.targetId || '', item.summary || ''].join(' ').toLowerCase();
      return matchesAction && hay.includes(q);
    });
  }, [open, filter, query]);

  if (!open) return null;

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(entries, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "audit-log-" + new Date().toISOString().slice(0, 10) + ".json";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4" dir="rtl">
      <div className="w-full max-w-3xl rounded-2xl bg-white shadow-xl border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-slate-50">
          <div>
            <h2 className="text-base font-bold text-slate-900">??? ??????? ??????? (Audit Log)</h2>
            <p className="text-xs text-slate-500">??? 500 ????? ????? ?????? (????? SWA? ?????? ???)</p>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={handleDownloadJson} className="px-3 py-1.5 rounded-lg text-xs font-bold border border-slate-300 bg-white text-slate-700 hover:bg-slate-100">????? JSON</button>
            <button type="button" onClick={onClose} className="px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-900 text-white hover:bg-slate-800">?????</button>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3 px-5 py-3 border-b border-slate-100">
          <select value={filter} onChange={(e) = id="field_97" name="field_97"> setFilter(e.target.value as "ALL" | AuditAction)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700">
            <option value="ALL">?? ????????</option>
            <option value="SWA_ESCALATE">????? SWA</option>
            <option value="EXPORT_CSV">????? CSV</option>
            <option value="DELETE">???</option>
            <option value="CREATE">?????</option>
            <option value="UPDATE">?????</option>
          </select>
          <input type="text" value={query} onChange={(e) = id="field_98" name="field_98"> setQuery(e.target.value)} placeholder="??? ???????? ?? ??????? ?? ??????..." className="flex-1 min-w-[200px] rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-800" />
        </div>
        <div className="max-h-[60vh] overflow-y-auto divide-y divide-slate-100">
          {entries.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">?? ???? ???? ?????? ?????? ??????.</div>
          ) : (
            entries.map((entry) => (
              <div key={entry.id} className="px-5 py-3 flex flex-col gap-1 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-900">{entry.action} ? <span className="text-slate-600">{entry.targetType}</span>{entry.targetId ? <span className="text-slate-400"> #{entry.targetId}</span> : null}</span>
                  <span className="text-[11px] text-slate-400" dir="ltr">{new Date(entry.timestamp).toLocaleString()}</span>
                </div>
                <div className="text-slate-600">???????: <span className="font-semibold">{entry.actor}</span> ({entry.role}){entry.summary ? " ? " + entry.summary : ""}</div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
