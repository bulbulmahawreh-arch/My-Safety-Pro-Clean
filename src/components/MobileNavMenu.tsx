'use client';
import { useLanguage } from '../i18n/LanguageContext';

import React, { useState } from 'react';

export interface MobileNavItem {
  key: string;
  label: string;
}

interface MobileNavMenuProps {
  items: MobileNavItem[];
  activeKey: string;
  onSelect: (key: string) => void;
  workspaceLabel?: string;
  onOpenQr?: () => void;
  onOpenTasks?: () => void;
  onOpenPermits?: () => void;
  onOpenReports?: () => void;
}

export default function MobileNavMenu({
  items,
  activeKey,
  onSelect,
  workspaceLabel,
  onOpenQr,
  onOpenTasks,
  onOpenPermits,
  onOpenReports,
}: MobileNavMenuProps) {
  const { dir, dict } = useLanguage();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const primaryItems = items.slice(0, 4);

  const handleSelect = (key: string) => {
    onSelect(key);
    setDrawerOpen(false);
  };

  return (
    <div className="md:hidden" dir={dir}>
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end bg-slate-950/60 backdrop-blur-xs">
          <div className="max-h-[82vh] overflow-y-auto rounded-t-3xl border-t border-slate-200 bg-white p-4 shadow-2xl">
            <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <p className="text-sm font-bold text-slate-900">قائمة My Safety Pro</p>
                {workspaceLabel && (
                  <p className="text-xs text-slate-500">مساحة العمل: {workspaceLabel}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700"
              >{dict.mobileNav?.more ?? (dir === 'rtl' ? '\u0627\u0644\u0645\u0632\u064a\u062f' : 'More')}</button>
            </div>

            {(onOpenQr || onOpenTasks || onOpenPermits || onOpenReports) && (
              <div className="mb-4 grid grid-cols-2 gap-2">
                {onOpenQr && (
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      onOpenQr();
                    }}
                    className="popout-btn rounded-2xl px-3.5 py-2.5 text-right text-xs sm:text-sm font-bold flex items-center justify-between gap-2"
                  >
                    فحص QR الميداني
                  </button>
                )}
                {onOpenTasks && (
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      onOpenTasks();
                    }}
                    className="rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-right text-xs font-bold text-slate-800"
                  >
                    لوحة المهام
                  </button>
                )}
                {onOpenPermits && (
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      onOpenPermits();
                    }}
                    className="rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-right text-xs font-bold text-slate-800"
                  >
                    تصاريح العمل
                  </button>
                )}
                {onOpenReports && (
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      onOpenReports();
                    }}
                    className="rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-right text-xs font-bold text-slate-800"
                  >
                    التقارير والمؤشرات
                  </button>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5 pb-4">
              {items.map((item) => {
                const isActive = item.key === activeKey;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => handleSelect(item.key)}
                    className={`rounded-2xl border px-3.5 py-3 text-right text-xs font-bold transition ${
                      isActive
                        ? 'popout-btn text-slate-900'
                        : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <nav
        aria-label="Mobile Safety Navigation"
        className="fixed right-0 bottom-0 left-0 z-40 flex items-center justify-between gap-1 border-t border-slate-200 bg-white/95 px-2 py-1.5 shadow-lg backdrop-blur-sm"
      >
        {primaryItems.map((item) => {
          const isActive = item.key === activeKey;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => handleSelect(item.key)}
              className={`flex-1 truncate rounded-xl px-2 py-2 text-[11px] font-bold transition ${
                isActive
                  ? 'popout-btn text-slate-900'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              {item.label}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setDrawerOpen((prev) => !prev)}
          className={`rounded-xl px-3 py-2 text-[11px] font-bold transition ${
            drawerOpen
              ? 'bg-slate-900 text-white'
              : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
          }`}
        >القائمة</button>
      </nav>
    </div>
  );
}

