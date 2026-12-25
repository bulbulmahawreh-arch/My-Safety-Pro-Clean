"use client";

import React, { useRef, useState } from "react";
import {
  downloadJsonBackup,
  parseAndValidateBackup,
  restoreLocalStorageBackup,
  type BackupPayload,
} from "@/lib/backupStorage";

export default function BackupControls() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingPayload, setPendingPayload] = useState<BackupPayload | null>(null);
  const [statusMsg, setStatusMsg] = useState<string>("");

  const handleExport = () => {
    const res = downloadJsonBackup(true);
    setStatusMsg(`\u062a\u0645 \u062a\u0635\u062f\u064a\u0631 ${res.count} \u0645\u0641\u062a\u0627\u062d \u0625\u0644\u0649 ${res.filename}`);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const text = await file.text();
    const check = parseAndValidateBackup(text);
    if (!check.ok || !check.payload) {
      setStatusMsg(check.error || "\u0641\u0634\u0644 \u0627\u0644\u062a\u062d\u0642\u0642 \u0645\u0646 \u0627\u0644\u0645\u0644\u0641.");
      setPendingPayload(null);
      return;
    }

    setPendingPayload(check.payload);
    setStatusMsg(
      `\u062a\u0645 \u0641\u062d\u0635 \u0627\u0644\u0645\u0644\u0641 (${Object.keys(check.payload.keys).length} \u0645\u0641\u062a\u0627\u062d). \u0627\u062e\u062a\u0631 \u062f\u0645\u062c \u0623\u0648 \u0627\u0633\u062a\u0628\u062f\u0627\u0644.`
    );
  };

  const applyRestore = (mode: "merge" | "replace") => {
    if (!pendingPayload) return;
    if (mode === "replace") {
      const ok = window.confirm(
        "\u0633\u064a\u062a\u0645 \u0645\u0633\u062d \u0627\u0644\u0628\u064a\u0627\u0646\u0627\u062a \u0627\u0644\u062d\u0627\u0644\u064a\u0629 \u0648\u0627\u0633\u062a\u0628\u062f\u0627\u0644\u0647\u0627 \u0628\u0627\u0644\u0646\u0633\u062e\u0629 \u0627\u0644\u0627\u062d\u062a\u064a\u0627\u0637\u064a\u0629. \u0647\u0644 \u062a\u0631\u064a\u062f \u0627\u0644\u0645\u062a\u0627\u0628\u0639\u0629\u061f"
      );
      if (!ok) return;
    }
    const { restoredCount } = restoreLocalStorageBackup(pendingPayload, mode);
    setPendingPayload(null);
    setStatusMsg(`\u062a\u0645\u062a \u0627\u0633\u062a\u0639\u0627\u062f\u0629 ${restoredCount} \u0645\u0641\u062a\u0627\u062d.`);
  };

  return (
    <div className="flex flex-wrap items-center gap-2 text-right" dir="rtl">
      <button
        type="button"
        onClick={handleExport}
        className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-900 text-white hover:bg-slate-800 border border-slate-900 shadow-sm"
      >
        \u062a\u0635\u062f\u064a\u0631 JSON
      </button>

      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        className="px-3 py-1.5 rounded-lg text-xs font-medium bg-white text-slate-900 hover:bg-slate-50 border border-slate-300 shadow-sm"
      >
        \u0627\u0633\u062a\u064a\u0631\u0627\u062f JSON
      </button>

      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        onChange={handleFileChange}
        className="hidden"
      />

      {pendingPayload && (
        <div className="flex items-center gap-1.5 bg-amber-50 border border-amber-300 rounded-lg px-2.5 py-1 text-xs">
          <button
            type="button"
            onClick={() => applyRestore("merge")}
            className="px-2 py-0.5 rounded bg-emerald-700 text-white hover:bg-emerald-800"
          >
            \u062f\u0645\u062c \u0622\u0645\u0646
          </button>
          <button
            type="button"
            onClick={() => applyRestore("replace")}
            className="px-2 py-0.5 rounded bg-rose-700 text-white hover:bg-rose-800"
          >
            \u0627\u0633\u062a\u0628\u062f\u0627\u0644 \u0643\u0627\u0645\u0644
          </button>
          <button
            type="button"
            onClick={() => setPendingPayload(null)}
            className="px-2 py-0.5 rounded bg-slate-200 text-slate-800 hover:bg-slate-300"
          >
            \u0625\u0644\u063a\u0627\u0621
          </button>
        </div>
      )}

      {statusMsg && <span className="text-xs text-slate-600">{statusMsg}</span>}
    </div>
  );
}
