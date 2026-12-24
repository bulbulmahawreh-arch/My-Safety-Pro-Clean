import { useId } from 'react';
'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  QrCode,
  Plus,
  CheckCircle2,
  AlertTriangle,
  ArrowRightCircle,
  Trash2,
  Printer,
  ClipboardCheck,
} from 'lucide-react';
import type { SafetyTask, TaskPriority } from './TasksBoardModal';
import { getTasksStorageKey, readLocalWorkspaceTasks } from './TasksBoardModal';

export type QrAssetKind = 'Zone' | 'Equipment';
export type QrInspectionResult = 'Pass' | 'Observation' | 'Fail';

export interface QrAssetTarget {
  id: string;
  code: string;
  name: string;
  kind: QrAssetKind;
  location: string;
  checklist: string[];
}

export interface QrInspectionRecord {
  id: string;
  workspaceId: string;
  assetId: string;
  assetCode: string;
  assetName: string;
  kind: QrAssetKind;
  result: QrInspectionResult;
  notes: string;
  inspector: string;
  inspectedAt: string;
}

interface QrFieldInspectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  workspaceId?: string | null;
  workspaceName?: string;
  defaultAssignee?: string;
  defaultAssigneeEmail?: string;
  activeRole?: string;
  onPermissionDenied?: (message?: string) => void;
}

const DEFAULT_QR_ASSETS: QrAssetTarget[] = [
  {
    id: 'qr-zone-1',
    code: 'MSP-ZN-01',
    name: 'Zone 01 Inspection Point',
    kind: 'Zone',
    location: 'Zone - 01',
    checklist: ['Visual check', 'Safety status', 'Tag intact'],
  },
  {
    id: 'qr-eq-1',
    code: 'MSP-EQ-101',
    name: 'Fire Extinguisher #101',
    kind: 'Equipment',
    location: 'Zone - 01',
    checklist: ['Pressure gauge', 'Pin & seal', 'Clear access'],
  },
  {
    id: 'qr-zone-2',
    code: 'MSP-ZN-02',
    name: 'Emergency Exit Gate',
    kind: 'Zone',
    location: 'Zone - 02',
    checklist: ['Door latch', 'Exit signage', 'Unobstructed path'],
  },
];

function getQrAssetsKey(workspaceId?: string | null): string {
  return workspaceId ? `mysafety_qr_assets_${workspaceId}` : 'mysafety_qr_assets_default';
}

function getQrLogsKey(workspaceId?: string | null): string {
  return workspaceId ? `mysafety_qr_logs_${workspaceId}` : 'mysafety_qr_logs_default';
}

function safeReadArray<T>(key: string): T[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function safeWriteArray<T>(key: string, value: T[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota issues
  }
}

function buildQrMatrix(seedText: string): boolean[][] {
  const size = 17;
  const grid: boolean[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => false)
  );

  const placeFinderPattern = (r0: number, c0: number) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = r0 + r;
        const cc = c0 + c;
        if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
        const inOuter = r === 0 || r === 6 || c === 0 || c === 6;
        const inInner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        grid[rr][cc] = inOuter || inInner;
      }
    }
  };

  placeFinderPattern(0, 0);
  placeFinderPattern(0, size - 7);
  placeFinderPattern(size - 7, 0);

  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i++) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inTopLeft = r < 8 && c < 8;
      const inTopRight = r < 8 && c >= size - 8;
      const inBottomLeft = r >= size - 8 && c < 8;
      if (inTopLeft || inTopRight || inBottomLeft) continue;

      const mix = ((hash >>> ((r + c) % 24)) ^ (r * 31 + c * 17)) & 1;
      grid[r][c] = mix === 1;
    }
  }

  return grid;
}

export default function QrFieldInspectionModal({
  isOpen,
  onClose,
  workspaceId,
  workspaceName,
  defaultAssignee,
  defaultAssigneeEmail,
  activeRole = 'Admin',
  onPermissionDenied,
}: QrFieldInspectionModalProps) {
  const a11yId = useId();
  const effectiveWsId = (workspaceId || 'default').trim() || 'default';
  const fallbackInspector = defaultAssigneeEmail || defaultAssignee || 'Inspector';

  const [assets, setAssets] = useState<QrAssetTarget[]>([]);
  const [logs, setLogs] = useState<QrInspectionRecord[]>([]);
  const [selectedAssetId, setSelectedAssetId] = useState<string>('');
  const [scanCodeInput, setScanCodeInput] = useState<string>('');
  const [inspectionResult, setInspectionResult] = useState<QrInspectionResult>('Pass');
  const [notes, setNotes] = useState<string>('');
  const [inspector, setInspector] = useState<string>('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const [newName, setNewName] = useState<string>('');
  const [newKind, setNewKind] = useState<QrAssetKind>('Equipment');
  const [newLocation, setNewLocation] = useState<string>('');
  const [newChecklistRaw, setNewChecklistRaw] = useState<string>('');

  useEffect(() => {
    if (!isOpen) return;
    setFeedback(null);

    const storedAssets = safeReadArray<QrAssetTarget>(getQrAssetsKey(effectiveWsId));
    const effectiveAssets = storedAssets.length > 0 ? storedAssets : DEFAULT_QR_ASSETS;
    setAssets(effectiveAssets);
    setSelectedAssetId((prev) => prev || effectiveAssets[0]?.id || '');

    const storedLogs = safeReadArray<QrInspectionRecord>(getQrLogsKey(effectiveWsId));
    setLogs(storedLogs);
    setInspector((prev) => prev || fallbackInspector);
  }, [isOpen, effectiveWsId, fallbackInspector]);

  const activeAsset = useMemo(
    () => assets.find((a) => a.id === selectedAssetId) || assets[0] || null,
    [assets, selectedAssetId]
  );

  const qrMatrix = useMemo(
    () => (activeAsset ? buildQrMatrix(activeAsset.code) : []),
    [activeAsset]
  );

  if (!isOpen) return null;

  const canWrite = (): boolean => {
    if (activeRole === 'Viewer') {
      const msg = 'Viewer role is read-only.';
      setFeedback(msg);
      onPermissionDenied?.(msg);
      return false;
    }
    return true;
  };

  const handleSelectAsset = (asset: QrAssetTarget) => {
    setSelectedAssetId(asset.id);
    setScanCodeInput(asset.code);
    setFeedback(`Selected ${asset.code}.`);
  };

  const handleMatchScannedCode = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = scanCodeInput.trim().toLowerCase();
    if (!cleanCode) {
      setFeedback('Enter a QR asset code to search.');
      return;
    }
    const matched = assets.find(
      (a) => a.code.toLowerCase() === cleanCode || a.id.toLowerCase() === cleanCode
    );
    if (matched) {
      setSelectedAssetId(matched.id);
      setScanCodeInput(matched.code);
      setFeedback(`Matched asset: ${matched.name}.`);
    } else {
      setFeedback('Scanned code not found.');
    }
  };

  const handleAddQrAsset = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWrite()) return;
    const cleanName = newName.trim();
    if (!cleanName) {
      setFeedback('Please enter an asset name.');
      return;
    }
    const prefix = newKind === 'Zone' ? 'ZN' : 'EQ';
    const seq = Math.floor(100 + Math.random() * 900);
    const checklistItems = newChecklistRaw
      .split(/[,\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    const created: QrAssetTarget = {
      id: `qr-${Date.now()}`,
      code: `MSP-${prefix}-${seq}`,
      name: cleanName,
      location: newLocation.trim() || 'General Zone',
      kind: newKind,
      checklist: checklistItems.length > 0 ? checklistItems : ['Visual check', 'Tag intact'],
    };

    const nextAssets = [created, ...assets];
    setAssets(nextAssets);
    safeWriteArray(getQrAssetsKey(effectiveWsId), nextAssets);
    setSelectedAssetId(created.id);
    setScanCodeInput(created.code);
    setNewName('');
    setNewLocation('');
    setNewChecklistRaw('');
    setFeedback(`Added ${created.code}.`);
  };

  const handleRecordInspection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWrite() || !activeAsset) return;

    const entry: QrInspectionRecord = {
      id: `qrlog-${Date.now()}`,
      workspaceId: effectiveWsId,
      assetId: activeAsset.id,
      assetCode: activeAsset.code,
      assetName: activeAsset.name,
      kind: activeAsset.kind,
      result: inspectionResult,
      inspector: inspector.trim() || fallbackInspector,
      notes: notes.trim() || 'Routine QR inspection completed.',
      inspectedAt: new Date().toISOString(),
    };

    const nextLogs = [entry, ...logs];
    setLogs(nextLogs);
    safeWriteArray(getQrLogsKey(effectiveWsId), nextLogs);
    setNotes('');
    setFeedback(`Recorded ${entry.result} for ${activeAsset.code}.`);
  };

  const handleConvertLogToTask = (entry: QrInspectionRecord) => {
    if (!canWrite()) return;
    const priority: TaskPriority = entry.result === 'Fail' ? 'Critical' : 'Medium';
    const tasksKey = getTasksStorageKey(effectiveWsId);
    const existing = readLocalWorkspaceTasks(effectiveWsId);

    const newTask: SafetyTask = {
      id: `task-from-qr-${Date.now()}`,
      workspaceId: effectiveWsId,
      title: `QR Follow-up: ${entry.assetName} (${entry.assetCode})`,
      description: entry.notes || `Result: ${entry.result}`,
      priority,
      status: 'Pending',
      assigneeEmail: entry.inspector || fallbackInspector,
      createdAt: new Date().toISOString(),
    };

    safeWriteArray(tasksKey, [newTask, ...existing]);
    setFeedback(`Created task from ${entry.assetCode}.`);
  };

  const handleDeleteLog = (logId: string) => {
    if (!canWrite()) return;
    const nextLogs = logs.filter((item) => item.id !== logId);
    setLogs(nextLogs);
    safeWriteArray(getQrLogsKey(effectiveWsId), nextLogs);
    setFeedback('Inspection log removed.');
  };

  const handlePrintQrTag = () => {
    if (!activeAsset) return;
    try {
      const win = window.open('', '_blank', 'width=640,height=780');
      if (!win) return;
      const printHtml = `<html lang="en">
<head>
<meta charset="utf-8" />
<title>QR Tag</title>
<style>
  body { font-family: Arial, sans-serif; text-align: center; padding: 28px; color: #0f172a; }
  .tag { border: 2px solid #0f172a; border-radius: 16px; padding: 20px; display: inline-block; max-width: 320px; }
  .code { font-size: 20px; font-weight: 800; color: #047857; margin: 10px 0 4px; }
  .name { font-size: 15px; font-weight: 700; margin-bottom: 6px; }
  .loc { font-size: 12px; color: #475569; margin-bottom: 14px; }
  .box { font-family: monospace; font-size: 12px; background: #f1f5f9; padding: 10px; border-radius: 8px; }
</style>
</head>
<body>
  <div class="tag">
    <div style="font-size:12px;font-weight:700;">QR Asset Tag</div>
    <div class="code">${activeAsset.code}</div>
    <div class="name">${activeAsset.name}</div>
    <div class="loc">${activeAsset.location} (${activeAsset.kind})</div>
    <div class="box">QR Payload: MSP:${activeAsset.code}</div>
  </div>
  <script>window.onload = function() { window.print(); };</script>
</body>
</html>`;
      win.document.write(printHtml);
      win.document.close();
    } catch {
      // Ignore print popup errors
    }
  };

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
    >
      <div className="flex max-h-[92vh] w-full max-w-6xl flex-col rounded-2xl border border-slate-700 bg-slate-900 p-5 text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
              <QrCode className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">فحص QR الميداني</h2>
              <p className="text-xs text-slate-400">
                {workspaceName || effectiveWsId}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            aria-label="إغلاق نافذة QR"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {feedback && (
          <div className="mt-3 rounded-xl border border-emerald-800/60 bg-emerald-950/30 px-3 py-2 text-xs text-emerald-200">
            {feedback}
          </div>
        )}

        <div className="mt-4 grid flex-1 grid-cols-1 gap-4 overflow-y-auto pr-1 lg:grid-cols-12">
          <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-950/60 p-3.5 lg:col-span-4">
            <div className="text-xs font-bold text-white">الأصول المسجلة</div>

            <div className="max-h-40 space-y-1.5 overflow-y-auto pr-0.5">
              {assets.map((asset) => {
                const selected = activeAsset?.id === asset.id;
                return (
                  <button
                    key={asset.id}
                    type="button"
                    onClick={() => handleSelectAsset(asset)}
                    className={`w-full rounded-xl border p-2.5 text-right text-xs transition ${
                      selected
                        ? 'border-emerald-500 bg-emerald-950/30 text-white'
                        : 'border-slate-800 bg-slate-900/80 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-white">{asset.name}</span>
                      <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300">
                        {asset.code}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-400">
                      {asset.location} • {asset.kind}
                    </div>
                  </button>
                );
              })}
            </div>

            <form onSubmit={handleAddQrAsset} className="space-y-2 border-t border-slate-800 pt-3 text-xs">
              <div className="font-semibold text-slate-200">إضافة أصل QR</div>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="اسم الأصل"
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-white" name="qrfieldinspectionmodal-input-1" id={`${a11yId}-qrfieldinspectionmodal-input-1`} />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={newKind}
                  onChange={(e) => setNewKind(e.target.value as QrAssetKind)}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-white" name="qrfieldinspectionmodal-select-2" id={`${a11yId}-qrfieldinspectionmodal-select-2`}>
                  <option value="Equipment">Equipment</option>
                  <option value="Zone">Zone</option>
                </select>
                <input
                  type="text"
                  value={newLocation}
                  onChange={(e) => setNewLocation(e.target.value)}
                  placeholder="الموقع"
                  className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-white" name="qrfieldinspectionmodal-input-3" id={`${a11yId}-qrfieldinspectionmodal-input-3`} />
              </div>
              <input
                type="text"
                value={newChecklistRaw}
                onChange={(e) => setNewChecklistRaw(e.target.value)}
                placeholder="بنود الفحص (مفصولة بفاصلة)"
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-white" name="qrfieldinspectionmodal-input-4" id={`${a11yId}-qrfieldinspectionmodal-input-4`} />
              <button
                type="submit"
                className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>إضافة الأصل</span>
              </button>
            </form>
          </div>

          <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-950/60 p-3.5 lg:col-span-4">
            <form onSubmit={handleMatchScannedCode} className="flex gap-1.5">
              <input
                type="text"
                value={scanCodeInput}
                onChange={(e) => setScanCodeInput(e.target.value)}
                placeholder="MSP-ZN-01"
                className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-white focus:border-emerald-500 focus:outline-none" name="qrfieldinspectionmodal-input-5" id={`${a11yId}-qrfieldinspectionmodal-input-5`} />
              <button
                type="submit"
                className="rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-500"
              >
                بحث
              </button>
            </form>

            {activeAsset && (
              <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-mono text-xs font-bold text-emerald-300">
                      {activeAsset.code}
                    </div>
                    <div className="text-sm font-bold text-white">{activeAsset.name}</div>
                    <div className="text-[11px] text-slate-400">{activeAsset.location}</div>
                  </div>

                  <div className="flex flex-col items-center gap-1">
                    <div className="grid grid-cols-17 gap-[1px] rounded-lg border border-slate-700 bg-white p-1.5">
                      {qrMatrix.map((row, rIdx) =>
                        row.map((cell, cIdx) => (
                          <span
                            key={`${rIdx}-${cIdx}`}
                            className={`h-1.5 w-1.5 ${cell ? 'bg-slate-950' : 'bg-white'}`}
                          />
                        ))
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={handlePrintQrTag}
                      className="inline-flex items-center gap-1 rounded bg-slate-800 px-2 py-0.5 text-[10px] text-slate-200 hover:bg-slate-700"
                    >
                      <Printer className="h-3 w-3" />
                      <span>طباعة</span>
                    </button>
                  </div>
                </div>

                <div className="mt-2.5 border-t border-slate-800 pt-2">
                  <div className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-sky-300">
                    <ClipboardCheck className="h-3.5 w-3.5" />
                    <span>قائمة التحقق</span>
                  </div>
                  <ul className="space-y-1 text-[11px] text-slate-300">
                    {activeAsset.checklist.map((chk, idx) => (
                      <li key={idx}>• {chk}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            <form onSubmit={handleRecordInspection} className="space-y-2 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] text-slate-400">النتيجة</label>
                  <select
                    value={inspectionResult}
                    onChange={(e) => setInspectionResult(e.target.value as QrInspectionResult)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-white focus:border-emerald-500 focus:outline-none" name="qrfieldinspectionmodal-select-6" id={`${a11yId}-qrfieldinspectionmodal-select-6`}>
                    <option value="Pass">Pass</option>
                    <option value="Observation">Observation</option>
                    <option value="Fail">Fail</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] text-slate-400">المفتش</label>
                  <input
                    type="text"
                    value={inspector}
                    onChange={(e) => setInspector(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white focus:border-emerald-500 focus:outline-none" name="qrfieldinspectionmodal-input-7" id={`${a11yId}-qrfieldinspectionmodal-input-7`} />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] text-slate-400">ملاحظات</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white focus:border-emerald-500 focus:outline-none" name="qrfieldinspectionmodal-input-8" id={`${a11yId}-qrfieldinspectionmodal-input-8`} />
              </div>

              <button
                type="submit"
                className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-500"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>حفظ الفحص</span>
              </button>
            </form>
          </div>

          <div className="space-y-2.5 rounded-2xl border border-slate-800 bg-slate-950/60 p-3.5 lg:col-span-4">
            <div className="text-xs font-bold text-white">سجل الفحوصات</div>

            {logs.length === 0 ? (
              <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-6 text-center text-xs text-slate-400">
                لا توجد سجلات بعد
              </div>
            ) : (
              <div className="max-h-[460px] space-y-2 overflow-y-auto pr-0.5">
                {logs.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-800 bg-slate-900/90 p-2.5 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-300">
                            {item.assetCode}
                          </span>
                          <span className="font-bold text-white">{item.assetName}</span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-400">{item.inspector}</div>
                      </div>

                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                          item.result === 'Pass'
                            ? 'border-emerald-500/40 bg-emerald-500/20 text-emerald-300'
                            : item.result === 'Fail'
                            ? 'border-rose-500/40 bg-rose-500/20 text-rose-300'
                            : 'border-amber-500/40 bg-amber-500/20 text-amber-300'
                        }`}
                      >
                        {item.result}
                      </span>
                    </div>

                    <div className="mt-1.5 flex items-start gap-1.5 text-[11px] text-slate-200">
                      {item.result !== 'Pass' && (
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                      )}
                      <span>{item.notes}</span>
                    </div>

                    <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-800/80 pt-1.5">
                      <button
                        type="button"
                        onClick={() => handleConvertLogToTask(item)}
                        className="inline-flex items-center gap-1 rounded-lg bg-sky-600/20 px-2 py-1 text-[11px] font-semibold text-sky-300 hover:bg-sky-600/30"
                      >
                        <ArrowRightCircle className="h-3.5 w-3.5" />
                        <span>تحويل لمهمة</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteLog(item.id)}
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-rose-300 hover:bg-rose-950/50"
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
