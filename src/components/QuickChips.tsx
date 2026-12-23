"use client";

import React from "react";

interface QuickChipsProps {
  severity: string;
  onChangeSeverity: (val: string) => void;
  status: string;
  onChangeStatus: (val: string) => void;
}

const SEVERITIES = ["\u0645\u0646\u062e\u0641\u0636", "\u0645\u062a\u0648\u0633\u0637", "\u0639\u0627\u0644\u064a"];
const STATUSES = ["\u0645\u0641\u062a\u0648\u062d", "\u0642\u064a\u062f \u0627\u0644\u0645\u0639\u0627\u0644\u062c\u0629", "\u0645\u063a\u0644\u0642"];

export function QuickChips({
  severity,
  onChangeSeverity,
  status,
  onChangeStatus,
}: QuickChipsProps) {
  return (
    <div dir="rtl" className="space-y-3">
      <div>
        <p className="mb-1.5 text-xs font-semibold text-slate-600">{"\u0627\u0644\u062e\u0637\u0648\u0631\u0629"}</p>
        <div className="grid grid-cols-3 gap-2">
          {SEVERITIES.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => onChangeSeverity(s)}
              className={`min-h-[44px] rounded-xl border text-sm font-semibold transition ${
                severity === s
                  ? "border-teal-700 bg-teal-700 text-white"
                  : "border-slate-300 bg-white text-slate-800"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className="mb-1.5 text-xs font-semibold text-slate-600">{"\u0627\u0644\u062d\u0627\u0644\u0629"}</p>
        <div className="grid grid-cols-3 gap-2">
          {STATUSES.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => onChangeStatus(st)}
              className={`min-h-[44px] rounded-xl border text-sm font-semibold transition ${
                status === st
                  ? "border-amber-600 bg-amber-600 text-white"
                  : "border-slate-300 bg-white text-slate-800"
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
