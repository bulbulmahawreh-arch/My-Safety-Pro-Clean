"use client";

import React from "react";

type TabKey = "records" | "add" | "emergency" | "more";

interface OneHandSafetyBarProps {
  activeTab: TabKey;
  onSelectTab: (tab: TabKey) => void;
  openCount: number;
}

export function OneHandSafetyBar({
  activeTab,
  onSelectTab,
  openCount,
}: OneHandSafetyBarProps) {
  const items: { key: TabKey; label: string; badge?: number }[] = [
    { key: "records", label: "\u0627\u0644\u0633\u062c\u0644", badge: openCount },
    { key: "add", label: "\u0625\u0636\u0627\u0641\u0629" },
    { key: "emergency", label: "\u0627\u0644\u0637\u0648\u0627\u0631\u0626" },
    { key: "more", label: "\u0627\u0644\u0645\u0632\u064a\u062f" },
  ];

  return (
    <nav
      aria-label="\u062a\u0646\u0642\u0644 \u0627\u0644\u064a\u062f \u0627\u0644\u0648\u0627\u062d\u062f\u0629"
      dir="rtl"
      className="fixed bottom-0 inset-x-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur md:hidden"
    >
      <div className="mx-auto grid max-w-md grid-cols-4 gap-1 px-2 py-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))]">
        {items.map((item) => {
          const isActive = activeTab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => onSelectTab(item.key)}
              className={`relative flex min-h-[48px] flex-col items-center justify-center rounded-xl text-xs font-semibold transition ${
                isActive
                  ? "bg-teal-700 text-white shadow-sm"
                  : "text-slate-700 hover:bg-slate-100"
              }`}
            >
              <span>{item.label}</span>
              {typeof item.badge === "number" && item.badge > 0 && (
                <span
                  className={`mt-0.5 rounded-full px-1.5 text-[10px] ${
                    isActive
                      ? "bg-white/20 text-white"
                      : "bg-amber-100 text-amber-900"
                  }`}
                >
                  {item.badge} {"\u0645\u0641\u062a\u0648\u062d"}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
