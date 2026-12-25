'use client';

import React, { useState } from 'react';
import { useLanguage } from '../i18n/LanguageContext';

interface MobileNavMenuProps {
  workspaceLabel?: string;
  onClose?: () => void;
  onOpenPermit?: () => void;
  onOpenReports?: () => void;
  onOpenShiftHandover?: () => void;
  onOpenQr?: () => void;
}

export default function MobileNavMenu({
  workspaceLabel,
  onClose,
  onOpenPermit,
  onOpenReports,
  onOpenShiftHandover,
  onOpenQr,
}: MobileNavMenuProps) {
  const { locale, dict } = useLanguage();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const closeMenu = () => {
    setDrawerOpen(false);
    onClose?.();
  };

  const handleQrClick = () => {
    if (onOpenQr) {
      onOpenQr();
    } else if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('safety-quick-qr'));
    }
    closeMenu();
  };

  return (
    <div className="relative">
      {workspaceLabel && (
        <div className="mb-2 text-xs text-slate-600">
          {locale === 'ar' ? 'مساحة العمل: ' : 'Workspace: '}
          {workspaceLabel}
        </div>
      )}

      {drawerOpen && (
        <nav className="space-y-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
          <button
            type="button"
            onClick={() => {
              onOpenShiftHandover?.();
              closeMenu();
            }}
            className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-start text-sm font-medium text-slate-800 hover:bg-slate-50"
          >
            {locale === 'ar' ? 'تسليم الوردية' : 'Shift Handover'}
          </button>

          <button
            type="button"
            onClick={() => {
              onOpenPermit?.();
              closeMenu();
            }}
            className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-start text-sm font-medium text-slate-800 hover:bg-slate-50"
          >
            {locale === 'ar' ? 'تصريح عمل' : 'Work Permit'}
          </button>

          <button
            type="button"
            onClick={() => {
              onOpenReports?.();
              closeMenu();
            }}
            className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-start text-sm font-medium text-slate-800 hover:bg-slate-50"
          >
            {locale === 'ar' ? 'التقارير والمؤشرات' : 'Reports & KPIs'}
          </button>

          <button
            type="button"
            onClick={handleQrClick}
            className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-start text-sm font-medium text-slate-800 hover:bg-slate-50"
          >
            {locale === 'ar' ? 'مسح QR' : 'Scan QR'}
          </button>
        </nav>
      )}

      <button
        type="button"
        onClick={() => setDrawerOpen((prev) => !prev)}
        className={`mt-2 w-full rounded-xl px-3 py-2 text-[11px] font-bold transition ${
          drawerOpen
            ? 'bg-slate-900 text-white'
            : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
        }`}
      >
        {dict?.mobileNav?.more ?? (locale === 'ar' ? 'المزيد' : 'More')}
      </button>
    </div>
  );
}