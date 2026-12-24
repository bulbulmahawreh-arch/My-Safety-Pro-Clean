'use client';

import React, { useState } from 'react';
import { Bell, User, Search, AlertTriangle, ShieldAlert, Plus } from 'lucide-react';

interface MobileFieldHomeProps {
  activePermitsCount?: number;
  openReportsCount?: number;
  openCount?: number;
  permitsCount?: number;
  onQuickHazard?: () => void;
  onQuickEmergency?: () => void;
  onSelectTab?: (tab: string) => void;
  siteStatus?: 'آمن' | 'تحذير' | 'طوارئ';
  onNewPermit?: () => void;
  onEmergency?: () => void;
  onSearch?: (query: string) => void;
}

export function MobileFieldHome({
  activePermitsCount = 0,
  openReportsCount = 1,
  openCount,
  permitsCount,
  onQuickHazard,
  onQuickEmergency,
  onSelectTab,
  siteStatus = 'آمن',
  onNewPermit,
  onEmergency,
  onSearch,
}: MobileFieldHomeProps) {
  const [query, setQuery] = useState('');

  return (
    <div className="space-y-3 px-3 pt-3 pb-24 md:hidden" dir="rtl">
      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white p-3.5 shadow-sm">
        <div className="flex min-w-0 items-center justify-between gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <span className="shrink-0 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
              متصل
            </span>
            <span className="truncate text-sm font-bold text-slate-800">
              الموقع الميداني • المنشأة
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button type="button" aria-label="الإشعارات" className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-700">
              <Bell className="h-4 w-4" />
              <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">1</span>
            </button>
            <button type="button" aria-label="الملف الشخصي" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-700">
              <User className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div className="relative mt-3">
          <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            id="field-home-search"
            name="fieldHomeSearch"
            aria-label="بحث في الموقع الميداني"
            type="text"
            value={query}
            onChange={(e) => { setQuery(e.target.value); onSearch?.(e.target.value); }}
            placeholder="ابحث عن تصريح، فني، بلاغ، أو مادة..."
            className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-2.5 pr-10 pl-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-slate-400 focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      <div className="rounded-3xl p-4 text-white shadow-md" style={{ background: 'linear-gradient(135deg, #b45309 0%, #9a3412 55%, #7c2d12 100%)' }}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-amber-100/90">لوحة السلامة والموقع</p>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-3xl font-extrabold leading-normal pb-1">{activePermitsCount}</span>
              <span className="text-sm font-semibold text-white/95">تصاريح نشطة</span>
            </div>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/15">
            <AlertTriangle className="h-5 w-5 text-amber-200" />
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-white/15 pt-3 text-xs">
          <span className="font-semibold">حالة الموقع: <span className="text-emerald-200">{siteStatus}</span></span>
          <span className="font-semibold text-amber-100">بلاغات مفتوحة: {openReportsCount}</span>
        </div>

        <div className="mt-3.5 grid grid-cols-2 gap-2.5">
          <button type="button" onClick={onEmergency} className="flex items-center justify-center gap-2 rounded-2xl bg-rose-600 px-3 py-3 text-sm font-bold text-white shadow-sm active:scale-[0.99]">
            <ShieldAlert className="h-4 w-4" />
            <span>إبلاغ طوارئ</span>
          </button>
          <button type="button" onClick={onNewPermit} className="flex items-center justify-center gap-2 rounded-2xl bg-amber-400 px-3 py-3 text-sm font-bold text-slate-950 shadow-sm active:scale-[0.99]">
            <Plus className="h-4 w-4" />
            <span>تصريح عمل جديد</span>
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-xs font-semibold leading-relaxed text-amber-950">
        تنبيه اليوم: فحص كواشف الغاز ونقاط العزل والإنذار المبكر قبل بدء العمل.
      </div>
    </div>
  );
}
export default MobileFieldHome;