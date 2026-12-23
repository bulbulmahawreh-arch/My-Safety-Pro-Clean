'use client';

import React, { useState } from 'react';
import {
  Search,
  Bell,
  User,
  ShieldAlert,
  QrCode,
  ClipboardCheck,
  Siren,
  FileCheck2,
  AlarmSmoke,
  HardHat,
  FileSpreadsheet,
  Users,
  GraduationCap,
  WifiOff,
  FlaskConical,
  Settings,
  Plus,
  AlertTriangle,
} from 'lucide-react';

interface MobileFieldHomeProps {
  openCount: number;
  permitsCount: number;
  onSelectTab: (tab: string) => void;
  onQuickHazard: () => void;
  onQuickEmergency: () => void;
}

export function MobileFieldHome({
  openCount,
  permitsCount,
  onSelectTab,
  onQuickHazard,
  onQuickEmergency,
}: MobileFieldHomeProps) {
  const [query, setQuery] = useState('');
  const [feedMode, setFeedMode] = useState<'tasks' | 'org'>('tasks');

  const quickActions = [
    { label: 'تصاريح العمل', icon: FileCheck2, tab: 'permits_equipment' },
    { label: 'العيادة والطوارئ', icon: Siren, tab: 'clinic_emergency' },
    { label: 'فحص ميداني', icon: ClipboardCheck, tab: 'safety_risk' },
    { label: 'مسح QR / NFC', icon: QrCode, tab: 'ready_forms' },
    { label: 'بلاغ خطر', icon: ShieldAlert, tab: 'safety_risk', action: onQuickHazard },
  ];

  const servicesGrid = [
    { label: 'تتبع الفريق', icon: Users, tab: 'settings_zones' },
    { label: 'سجل التدقيق', icon: FileSpreadsheet, tab: 'risk_analysis' },
    { label: 'معدات الوقاية', icon: HardHat, tab: 'permits_equipment' },
    { label: 'لوحات الإنذار', icon: AlarmSmoke, tab: 'permits_equipment' },
    { label: 'المواد الكيميائية', icon: FlaskConical, tab: 'ready_forms' },
    { label: 'تدريب السلامة', icon: GraduationCap, tab: 'training_awareness' },
    { label: 'العمل دون اتصال', icon: WifiOff, tab: 'settings_zones' },
    { label: 'الإعدادات', icon: Settings, tab: 'settings_zones' },
  ];

  return (
    <div dir="rtl" className="space-y-3 pb-24 md:hidden">
      <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        <div className="flex items-center justify-between gap-2 overflow-hidden">
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
              متصل
            </span>
            <span className="truncate text-xs font-semibold text-slate-600">القسطل • مجموعة شعبان</span>
          </div>
          <div className="flex shrink-0 items-center gap-1.5 text-slate-700">
            <button
              type="button"
              onClick={() => onSelectTab('evacuation_plan')}
              className="relative flex h-9 w-9 items-center justify-center rounded-full bg-slate-100"
              aria-label="التنبيهات"
            >
              <Bell className="h-4 w-4" />
              {openCount > 0 && (
                <span className="absolute -top-0.5 -left-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                  {openCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => onSelectTab('settings_zones')}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100"
              aria-label="الحساب"
            >
              <User className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="relative mt-2.5">
          <Search className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث عن تصريح، فني، بلاغ، أو مادة..."
            className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 pr-9 pl-3 text-xs text-slate-900 focus:border-cyan-600 focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl bg-gradient-to-l from-slate-900 via-slate-800 to-amber-700 p-4 text-white shadow-sm">
        <div className="flex items-start justify-between">
          <div>
            <div className="text-xs text-amber-200">لوحة السلامة والموقع</div>
            <div className="mt-1 text-2xl font-extrabold">
              {permitsCount} <span className="text-sm font-semibold">تصاريح نشطة</span>
            </div>
          </div>
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300">
            <AlertTriangle className="h-5 w-5" />
          </span>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 border-t border-white/15 pt-3 text-xs">
          <div>
            <span className="text-slate-300">حالة الموقع: </span>
            <strong className="text-emerald-300">آمن</strong>
          </div>
          <div>
            <span className="text-slate-300">بلاغات مفتوحة: </span>
            <strong className="text-amber-200">{openCount}</strong>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onSelectTab('permits_equipment')}
            className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-3 text-xs font-bold text-slate-950"
          >
            <Plus className="h-4 w-4" />
            تصريح عمل جديد
          </button>
          <button
            type="button"
            onClick={onQuickEmergency}
            className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-3 text-xs font-bold text-white"
          >
            <Siren className="h-4 w-4" />
            إبلاغ طوارئ
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2.5 text-xs font-semibold text-amber-950">
        تنبيه اليوم: فحص كواشف الغاز ونقاط العزل والإنذار المبكر قبل بدء العمل.
      </div>

      <div className="grid grid-cols-5 gap-1.5 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-sm">
        {quickActions.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.label}
              type="button"
              onClick={() => {
                if (item.action) item.action();
                onSelectTab(item.tab);
              }}
              className="flex min-h-[64px] flex-col items-center justify-center gap-1 rounded-xl p-1 text-center hover:bg-slate-50"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-cyan-50 text-cyan-700">
                <Icon className="h-5 w-5" />
              </span>
              <span className="text-[10px] leading-tight font-bold text-slate-800">{item.label}</span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-4 gap-2 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-sm">
        {servicesGrid.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.label}
              type="button"
              onClick={() => onSelectTab(item.tab)}
              className="flex min-h-[68px] flex-col items-center justify-center gap-1.5 rounded-xl border border-slate-100 bg-slate-50/70 p-1.5 text-center hover:bg-cyan-50"
            >
              <Icon className="h-5 w-5 text-slate-700" />
              <span className="text-[10px] leading-tight font-semibold text-slate-800">{item.label}</span>
            </button>
          );
        })}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 text-xs font-bold">
          <button
            type="button"
            onClick={() => setFeedMode('tasks')}
            className={`min-h-[38px] rounded-lg ${
              feedMode === 'tasks' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            مهامي اليومية
          </button>
          <button
            type="button"
            onClick={() => setFeedMode('org')}
            className={`min-h-[38px] rounded-lg ${
              feedMode === 'org' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            سجل المؤسسة
          </button>
        </div>
        <div className="mt-2 space-y-1.5 px-1 pb-1 text-xs">
          <button
            type="button"
            onClick={() => onSelectTab('safety_risk')}
            className="flex w-full items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5 text-right"
          >
            <span className="font-semibold text-slate-800">
              {feedMode === 'tasks' ? 'مراجعة البلاغات المفتوحة والتفتيش' : 'سجل المخاطر المعتمد للمنشأة'}
            </span>
            <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
              {openCount}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}

