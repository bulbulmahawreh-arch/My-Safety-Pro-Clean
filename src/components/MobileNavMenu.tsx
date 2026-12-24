'use client';

import React, { useState } from 'react';
import { useLanguage } from '../i18n/LanguageContext';

interface MobileNavMenuProps {
  workspaceLabel?: string;
  onClose?: () => void;
}

export default function MobileNavMenu({ workspaceLabel, onClose }: MobileNavMenuProps) {
  const { locale, dir, dict } = useLanguage();
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <div className="md:hidden" dir={dir}>
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end bg-slate-950/60 backdrop-blur-xs">
          <div className="max-h-[82vh] overflow-y-auto rounded-t-3xl border-t border-slate-200 bg-white p-4 shadow-2xl">
            <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <p className="text-sm font-bold text-slate-900">
                  {locale === 'ar' ? '\u0645\u0646\u0635\u0629 My Safety Pro' : 'My Safety Pro'}
                </p>
                {workspaceLabel && (
                  <p className="text-xs text-slate-500">
                    {locale === 'ar' ? '\u062d\u0633\u0627\u0628 \u0627\u0644\u0639\u0645\u0644: ' : 'Workspace: '}
                    {workspaceLabel}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                {locale === 'ar' ? '\u0625\u063a\u0644\u0627\u0642' : 'Close'}
              </button>
            </div>

            <nav className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  onClose?.();
                }}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-start text-sm font-medium text-slate-800 hover:bg-slate-50"
              >
                {locale === 'ar' ? '\u0641\u062d\u0635 QR \u0627\u0644\u0645\u064a\u062f\u0627\u0646\u064a' : 'Scan Field QR'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  onClose?.();
                }}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-start text-sm font-medium text-slate-800 hover:bg-slate-50"
              >
                {locale === 'ar' ? '\u062d\u0648\u0644 \u0627\u0644\u0645\u0647\u0627\u0645' : 'Shift Handover'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  onClose?.();
                }}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-start text-sm font-medium text-slate-800 hover:bg-slate-50"
              >
                {locale === 'ar' ? '\u062a\u0635\u0631\u064a\u062d \u0627\u0644\u0639\u0645\u0644' : 'Work Permit'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  onClose?.();
                }}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-start text-sm font-medium text-slate-800 hover:bg-slate-50"
              >
                {locale === 'ar' ? '\u0627\u0644\u062a\u0642\u0627\u0631\u064a\u0631 \u0648\u0627\u0644\u0645\u0624\u0634\u0631\u0627\u062a' : 'Reports & KPIs'}
              </button>

              <button
                type="button"
                onClick={() => setDrawerOpen((prev) => !prev)}
                className={`mt-2 w-full rounded-xl px-3 py-2 text-[11px] font-bold transition ${
                  drawerOpen ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                }`}
              >
                {dict?.mobileNav?.more ?? (locale === 'ar' ? '\u0627\u0644\u0645\u0632\u064a\u062f' : 'More')}
              </button>
            </nav>
          </div>
        </div>
      )}
    </div>
  );
}
