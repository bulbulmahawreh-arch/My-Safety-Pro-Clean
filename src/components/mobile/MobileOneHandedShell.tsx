'use client';

import React, { useMemo, useState } from 'react';

export interface MobileQuickAction {
  id: string;
  label: string;
  badge?: string;
  onClick: () => void;
}

export interface MobileTimelineItem {
  id: string;
  time: string;
  title: string;
  meta: string;
  tone?: 'ok' | 'alert' | 'info';
}

export interface MobileNavItem {
  id: 'home' | 'permits' | 'map' | 'reports' | 'more';
  label: string;
  onClick: () => void;
}

export interface MobileOneHandedShellProps {
  siteName?: string;
  isOnline?: boolean;
  activePermitsCount?: number;
  siteStatusLabel?: string;
  shiftLabel?: string;
  alertText?: string;
  searchValue: string;
  onSearchChange: (val: string) => void;
  onNewPermit: () => void;
  onEmergencyReport: () => void;
  topShortcuts: MobileQuickAction[];
  moduleTiles: MobileQuickAction[];
  myTasks: MobileTimelineItem[];
  orgLogs: MobileTimelineItem[];
  activeNav: 'home' | 'permits' | 'map' | 'reports' | 'more';
  navItems: MobileNavItem[];
  children?: React.ReactNode;
}

const TONE_DOT: Record<NonNullable<MobileTimelineItem['tone']>, string> = {
  ok: 'bg-emerald-500',
  alert: 'bg-rose-500',
  info: 'bg-sky-500',
};

export function MobileOneHandedShell({
  siteName = 'موقع الإنشاء - المنطقة ب',
  isOnline = true,
  activePermitsCount = 6,
  siteStatusLabel = 'آمن',
  shiftLabel = 'صباحية',
  alertText = 'تنبيه اليوم: فحص كواشف الغاز ونقاط العزل قبل بدء صيانة المنطقة B',
  searchValue,
  onSearchChange,
  onNewPermit,
  onEmergencyReport,
  topShortcuts,
  moduleTiles,
  myTasks,
  orgLogs,
  activeNav,
  navItems,
  children,
}: MobileOneHandedShellProps) {
  const [feedMode, setFeedMode] = useState<'my' | 'org'>('my');
  const timelineItems = useMemo(
    () => (feedMode === 'my' ? myTasks : orgLogs),
    [feedMode, myTasks, orgLogs]
  );

  return (
    <div
      dir="rtl"
      className="min-h-screen bg-[#f6f7f9] pb-24 text-slate-900 md:hidden"
    >
      {/* الرأس وشريط البحث */}
      <header className="sticky top-0 z-20 space-y-2.5 border-b border-slate-200/80 bg-white/95 px-4 py-3 backdrop-blur">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                isOnline
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-amber-100 text-amber-800'
              }`}
            >
              {isOnline ? 'متصل' : 'غير متصل'}
            </span>
            <p className="mt-0.5 truncate text-xs text-slate-600">{siteName}</p>
          </div>

          <div className="flex shrink-0 items-center gap-2 font-bold text-slate-900">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-600 text-xs text-white">
              ✓
            </span>
            <span className="text-sm tracking-tight whitespace-nowrap">My Safety Pro</span>
          </div>
        </div>

        <label className="block">
          <span className="sr-only">بحث</span>
          <input
            type="search"
            value={searchValue}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="ابحث عن تصريح، فني، بلاغ، أو مادة..."
            className="min-h-[44px] w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-orange-500 focus:bg-white focus:outline-none"
          />
        </label>
      </header>

      <main className="space-y-4 px-4 pt-3">
        {/* بطاقة لوحة السلامة والموقع */}
        <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-[#1f2937] via-[#2b3440] to-[#9a3412] p-4 text-white shadow-sm">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-base font-bold">لوحة السلامة والموقع</h2>
            <div className="shrink-0 text-left">
              <span className="text-2xl font-extrabold text-amber-300">
                {activePermitsCount}
              </span>
              <span className="mr-1 text-xs text-slate-200">تصاريح نشطة</span>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2 rounded-2xl bg-black/25 px-3 py-2 text-xs">
            <div className="truncate">
              <span className="text-slate-300">حالة الموقع: </span>
              <strong className="text-emerald-300">{siteStatusLabel}</strong>
            </div>
            <div className="truncate text-left">
              <span className="text-slate-300">الوردية: </span>
              <strong className="text-white">{shiftLabel}</strong>
            </div>
          </div>

          <div className="mt-3.5 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onNewPermit}
              className="min-h-[46px] rounded-2xl bg-orange-500 px-3 text-sm font-bold text-white shadow-sm transition active:scale-[0.99] hover:bg-orange-600"
            >
              + تصريح عمل جديد
            </button>
            <button
              type="button"
              onClick={onEmergencyReport}
              className="min-h-[46px] rounded-2xl bg-rose-600 px-3 text-sm font-bold text-white shadow-sm transition active:scale-[0.99] hover:bg-rose-700"
            >
              إبلاغ طوارئ
            </button>
          </div>
        </section>

        {/* شريط تنبيه اليوم */}
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-950">
          {alertText}
        </div>

        {/* صف الاختصارات السريعة */}
        <section className="grid grid-cols-5 gap-1.5 text-center">
          {topShortcuts.slice(0, 5).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              className="flex min-h-[68px] min-w-0 flex-col items-center justify-center gap-1.5 overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-1.5 text-[11px] font-semibold text-slate-800 shadow-2xs active:bg-orange-50"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-orange-50 text-xs font-bold text-orange-600">
                {item.badge ?? '•'}
              </span>
              <span className="line-clamp-2 leading-tight">{item.label}</span>
            </button>
          ))}
        </section>

        {/* شبكة الوحدات (اليد الواحدة) */}
        <section className="grid grid-cols-4 gap-2">
          {moduleTiles.map((tile) => (
            <button
              key={tile.id}
              type="button"
              onClick={tile.onClick}
              className="flex min-h-[78px] min-w-0 flex-col items-center justify-center gap-1.5 overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-2 text-center text-[11px] font-semibold text-slate-800 shadow-2xs active:border-orange-300 active:bg-orange-50/50"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-xs font-bold text-slate-700">
                {tile.badge ?? '■'}
              </span>
              <span className="line-clamp-2 leading-tight">{tile.label}</span>
            </button>
          ))}
        </section>

        {/* تبديل المهام اليومية / سجل المؤسسة */}
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="grid grid-cols-2 border-b border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={() => setFeedMode('my')}
              className={`min-h-[40px] rounded-xl text-xs font-bold transition ${
                feedMode === 'my'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600'
              }`}
            >
              مهامي اليومية
            </button>
            <button
              type="button"
              onClick={() => setFeedMode('org')}
              className={`min-h-[40px] rounded-xl text-xs font-bold transition ${
                feedMode === 'org'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600'
              }`}
            >
              سجل المؤسسة
            </button>
          </div>

          <ul className="divide-y divide-slate-100">
            {timelineItems.length === 0 ? (
              <li className="px-4 py-5 text-center text-xs text-slate-500">
                لا توجد عناصر مسجلة حالياً.
              </li>
            ) : (
              timelineItems.map((row) => (
                <li
                  key={row.id}
                  className="flex items-center gap-3 px-4 py-3 text-xs"
                >
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${
                      TONE_DOT[row.tone ?? 'info']
                    }`}
                    aria-hidden="true"
                  />
                  <span className="shrink-0 font-mono font-semibold text-slate-500">
                    {row.time}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-slate-900">
                      {row.title}
                    </p>
                    <p className="truncate text-[11px] text-slate-500">
                      {row.meta}
                    </p>
                  </div>
                </li>
              ))
            )}
          </ul>
        </section>

        {children}
      </main>

      {/* شريط التنقل السفلي الثابت لليد الواحدة */}
      <nav
        aria-label="التنقل السفلي"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 px-1.5 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] backdrop-blur"
      >
        <div className="grid grid-cols-5 items-center gap-1">
          {navItems.slice(0, 5).map((item) => {
            const isActive = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={item.onClick}
                className={`flex h-12 w-full min-w-0 items-center justify-center overflow-hidden rounded-xl px-1 text-[10.5px] font-semibold leading-none tracking-tight whitespace-nowrap transition ${
                  isActive
                    ? 'bg-orange-50 text-orange-600 ring-1 ring-inset ring-orange-200'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span className="block w-full truncate text-center">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

export default MobileOneHandedShell;