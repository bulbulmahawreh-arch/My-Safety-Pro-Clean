'use client';

import React, { useRef,  useEffect, useState , useId} from 'react';
import {
  Droplets,
  Flame,
  PlusCircle,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { DepartmentItem, ZoneItem } from '../types/safety';
import { generateReferenceCode, sanitizeText } from '../lib/safety-engine';

export type SprinklerPresence = 'exists' | 'not_exists';

export interface SprinklerSystemConfig {
  presence: SprinklerPresence;
  pumpStatus: 'normal' | 'needs_maintenance' | 'faulty';
  jockeyPressureBar: string;
  mainValveStatus: 'open' | 'closed' | 'monitored';
  lastFlushDate: string;
  notes: string;
}

export interface HandheldExtinguisherItem {
  id: string;
  referenceCode: string;
  extNumber: string;
  locationZone: string;
  departmentName: string;
  extType: 'بودرة جافة (Dry Powder)' | 'ثاني أكسيد الكربون (CO2)' | 'رغوة (Foam)' | 'ماء (Water)';
  capacityKg: string;
  lastInspectionDate: string;
  nextInspectionDate: string;
  status: 'valid' | 'needs_refill' | 'expired';
  notes: string;
}

interface WaterAndHandheldFireModuleProps {
  departments: DepartmentItem[];
  zones: ZoneItem[];
}

const STORAGE_SPRINKLER_KEY = 'my_safety_pro_sprinkler_v1';
const STORAGE_EXT_KEY = 'my_safety_pro_extinguishers_v1';

const DEFAULT_SPRINKLER: SprinklerSystemConfig = {
  presence: 'exists',
  pumpStatus: 'normal',
  jockeyPressureBar: '8.0',
  mainValveStatus: 'open',
  lastFlushDate: new Date().toISOString().slice(0, 10),
  notes: 'فحص دوري للمضخات والمحبس الرئيسي والمرشات في المستودعات والممرات',
};


function printWaterFireSection(fallbackEl: HTMLElement | null) {
  const source = document.getElementById("water-fire-report") || fallbackEl;
  if (!source) {
    window.print();
    return;
  }

  const clone = source.cloneNode(true) as HTMLElement;
  clone.querySelectorAll("button, .print\\:hidden").forEach((el) => el.remove());

  const header = clone.querySelector(".print-only-header") as HTMLElement | null;
  if (header) {
    header.classList.remove("hidden");
    header.style.display = "block";
  } else {
    const h = document.createElement("div");
    h.style.cssText = "margin-bottom:12px;border-bottom:2px solid #0f172a;padding-bottom:8px;text-align:right;";
    h.innerHTML = '<h2 style="margin:0;font-size:16px;font-weight:700;">\u062a\u0642\u0631\u064a\u0631 \u0627\u0644\u0646\u0638\u0627\u0645 \u0627\u0644\u0645\u0627\u0626\u064a \u0648\u0627\u0644\u0645\u0631\u0634\u0627\u062a \u0648\u0627\u0644\u0637\u0641\u0627\u064a\u0627\u062a</h2><p style="margin:4px 0 0;font-size:12px;color:#475569;">' + new Date().toLocaleDateString("ar-JO") + '</p>';
    clone.prepend(h);
  }

  const win = window.open("", "_blank", "width=960,height=720");
  if (!win) {
    window.print();
    return;
  }

  win.document.open();
  win.document.write(`<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <title>\u062a\u0642\u0631\u064a\u0631 \u0627\u0644\u0646\u0638\u0627\u0645 \u0627\u0644\u0645\u0627\u0626\u064a \u0648\u0627\u0644\u0637\u0641\u0627\u064a\u0627\u062a</title>
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    body { font-family: system-ui, -apple-system, "Segoe UI", Tahoma, Arial, sans-serif; color: #0f172a; margin: 0; direction: rtl; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; }
    th, td { border: 1px solid #cbd5e1; padding: 6px 8px; font-size: 12px; text-align: right; }
    tr, table, .rounded-2xl { break-inside: avoid; page-break-inside: avoid; }
  </style>
</head>
<body>${clone.outerHTML}</body>
</html>`);
  win.document.close();
  win.focus();
  setTimeout(() => {
    win.print();
    win.close();
  }, 250);
}

export default function WaterAndHandheldFireModule({
  departments,
  zones,
}: WaterAndHandheldFireModuleProps) {
  const a11yId = useId();
  const [sprinkler, setSprinkler] = useState<SprinklerSystemConfig>(DEFAULT_SPRINKLER);
  const [extinguishers, setExtinguishers] = useState<HandheldExtinguisherItem[]>([]);
  const [savedNotice, setSavedNotice] = useState('');

  const [extNumber, setExtNumber] = useState('');
  const [departmentName, setDepartmentName] = useState(departments[0]?.name || 'السلامة والصحة المهنية');
  const [locationZone, setLocationZone] = useState(zones[0]?.name || 'المستودعات');
  const [extType, setExtType] = useState<HandheldExtinguisherItem['extType']>('بودرة جافة (Dry Powder)');
  const [capacityKg, setCapacityKg] = useState('6 كغم');
  const [lastInspectionDate, setLastInspectionDate] = useState(new Date().toISOString().slice(0, 10));
  const [nextInspectionDate, setNextInspectionDate] = useState('');
  const [extStatus, setExtStatus] = useState<HandheldExtinguisherItem['status']>('valid');
  const [extNotes, setExtNotes] = useState('');

  useEffect(() => {
    try {
      const rawSpr = localStorage.getItem(STORAGE_SPRINKLER_KEY);
      if (rawSpr) {
        setSprinkler(JSON.parse(rawSpr) as SprinklerSystemConfig);
      }
      const rawExt = localStorage.getItem(STORAGE_EXT_KEY);
      if (rawExt) {
        setExtinguishers(JSON.parse(rawExt) as HandheldExtinguisherItem[]);
      }
    } catch {
      // تجاهل أخطاء التخزين المحلي
    }
  }, []);

  const persistSprinkler = (next: SprinklerSystemConfig) => {
    setSprinkler(next);
    try {
      localStorage.setItem(STORAGE_SPRINKLER_KEY, JSON.stringify(next));
    } catch {
      // تجاهل
    }
    setSavedNotice('تم حفظ إعدادات وحالة النظام المائي والمرشات.');
  };

  const persistExtinguishers = (next: HandheldExtinguisherItem[]) => {
    setExtinguishers(next);
    try {
      localStorage.setItem(STORAGE_EXT_KEY, JSON.stringify(next));
    } catch {
      // تجاهل
    }
  };

  const handleAddExtinguisher = (e: React.FormEvent) => {
    e.preventDefault();
    if (!extNumber.trim()) return;

    const item: HandheldExtinguisherItem = {
      id: `ext-${Date.now()}`,
      referenceCode: generateReferenceCode('EXT'),
      extNumber: sanitizeText(extNumber),
      departmentName: sanitizeText(departmentName),
      locationZone: sanitizeText(locationZone),
      extType,
      capacityKg: sanitizeText(capacityKg) || '6 كغم',
      lastInspectionDate,
      nextInspectionDate: nextInspectionDate || lastInspectionDate,
      status: extStatus,
      notes: sanitizeText(extNotes),
    };

    persistExtinguishers([item, ...extinguishers]);
    setExtNumber('');
    setExtNotes('');
    setSavedNotice('تمت إضافة الطفاية اليدوية وسجل فحصها الدوري.');
  };

  const handleDeleteExtinguisher = (id: string) => {
    persistExtinguishers(extinguishers.filter((x) => x.id !== id));
    setSavedNotice('تم حذف سجل الطفاية.');
  };

  const validCount = extinguishers.filter((e) => e.status === 'valid').length;
  const alertCount = extinguishers.filter((e) => e.status !== 'valid').length;

    const sectionRef = useRef<HTMLDivElement | null>(null);
return (
    <div ref={sectionRef} className="space-y-6">
      {savedNotice && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-between">
          <span>{savedNotice}</span>
          <button type="button" onClick={() => setSavedNotice('')} className="text-emerald-700 hover:underline">
            إخفاء
          </button>
        </div>
      )}

      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200">
              <Droplets className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                النظام المائي وشبكة المرشات (Sprinklers)
              </h3>
              <p className="text-xs text-slate-500">
                تحديد توفر شبكة المرشات المائية في الموقع ومتابعة المضخات والضغط والصمامات
              </p>
            </div>
      <div className="mb-3 flex justify-end print:hidden">
        <button
          type="button"
          onClick={() => printWaterFireSection(sectionRef.current)}
          className="bg-slate-900 text-white hover:bg-slate-800 border border-slate-900 px-3 py-1.5 rounded-lg text-sm font-medium shadow-sm inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-800 shadow-sm hover:bg-slate-50"
        >
          طباعة التقرير
        </button>
      </div>
          </div>

          <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200 self-start">
            <button
              type="button"
              onClick={() => persistSprinkler({ ...sprinkler, presence: 'exists' })}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
                sprinkler.presence === 'exists'
                  ? 'bg-emerald-700 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              موجودة
            </button>
            <button
              type="button"
              onClick={() => persistSprinkler({ ...sprinkler, presence: 'not_exists' })}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
                sprinkler.presence === 'not_exists'
                  ? 'bg-slate-800 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              غير موجودة
            </button>
          </div>
        </div>

        {sprinkler.presence === 'not_exists' ? (
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
            <span>تم ضبط حالة شبكة المرشات المائية كـ (غير موجودة) لهذا الموقع؛ يعتمد الموقع على الطفايات اليدوية وأنظمة الإطفاء الأخرى.</span>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">حالة المضخات</label>
              <select
                value={sprinkler.pumpStatus}
                onChange={(e) =>
                  persistSprinkler({
                    ...sprinkler,
                    pumpStatus: e.target.value as SprinklerSystemConfig['pumpStatus'],
                  })
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white" name="waterandhandheldfiremodule-select-1" id={`${a11yId}-waterandhandheldfiremodule-select-1`}>
                <option value="normal">جاهزة وسليمة</option>
                <option value="needs_maintenance">تحتاج صيانة وقائية</option>
                <option value="faulty">عطل / تنبيه فني</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">قراءة الضغط (Bar)</label>
              <input
                type="text"
                value={sprinkler.jockeyPressureBar}
                onChange={(e) =>
                  persistSprinkler({ ...sprinkler, jockeyPressureBar: e.target.value })
                }
                placeholder="مثال: 8.0"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" name="waterandhandheldfiremodule-input-2" id={`${a11yId}-waterandhandheldfiremodule-input-2`} />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">حالة المحبس الرئيسي</label>
              <select
                value={sprinkler.mainValveStatus}
                onChange={(e) =>
                  persistSprinkler({
                    ...sprinkler,
                    mainValveStatus: e.target.value as SprinklerSystemConfig['mainValveStatus'],
                  })
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white" name="waterandhandheldfiremodule-select-3" id={`${a11yId}-waterandhandheldfiremodule-select-3`}>
                <option value="open">مفتوح ومراقب (Open)</option>
                <option value="monitored">مراقب إلكترونياً</option>
                <option value="closed">مغلق (يستوجب مراجعة)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">تاريخ آخر فحص / اختبار</label>
              <input dir="ltr"
                type="date"
                value={sprinkler.lastFlushDate}
                onChange={(e) =>
                  persistSprinkler({ ...sprinkler, lastFlushDate: e.target.value })
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white" name="waterandhandheldfiremodule-input-4" id={`${a11yId}-waterandhandheldfiremodule-input-4`} />
            </div>

            <div className="md:col-span-4">
              <label className="block text-xs font-bold text-slate-700 mb-1">ملاحظات الشبكة والمرشات</label>
              <input
                type="text"
                value={sprinkler.notes}
                onChange={(e) =>
                  persistSprinkler({ ...sprinkler, notes: sanitizeText(e.target.value) })
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" name="waterandhandheldfiremodule-input-5" id={`${a11yId}-waterandhandheldfiremodule-input-5`} />
            </div>
          </div>
        )}
      </div>

      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-xl bg-amber-50 text-amber-700 border border-amber-200">
              <Flame className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                سجل الطفايات اليدوية والفحص الدوري ({extinguishers.length})
              </h3>
              <p className="text-xs text-slate-500">
                متابعة أرقام الطفايات، المواقع، السعات، وتواريخ الفحص الدوري والصلاحية
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs font-bold">
            <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              صالحة: {validCount}
            </span>
            <span className="px-3 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
              تحتاج متابعة: {alertCount}
            </span>
          </div>
        </div>

        <form onSubmit={handleAddExtinguisher} className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">* رقم الطفاية</label>
            <input
              type="text"
              required
              value={extNumber}
              onChange={(e) => setExtNumber(e.target.value)}
              placeholder="مثال: EXT-101"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" name="waterandhandheldfiremodule-input-6" id={`${a11yId}-waterandhandheldfiremodule-input-6`} />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">النوع</label>
            <select
              value={extType}
              onChange={(e) => setExtType(e.target.value as HandheldExtinguisherItem['extType'])}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white" name="waterandhandheldfiremodule-select-7" id={`${a11yId}-waterandhandheldfiremodule-select-7`}>
              <option value="بودرة جافة (Dry Powder)">بودرة جافة (Dry Powder)</option>
              <option value="ثاني أكسيد الكربون (CO2)">ثاني أكسيد الكربون (CO2)</option>
              <option value="رغوة (Foam)">رغوة (Foam)</option>
              <option value="ماء (Water)">ماء (Water)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">السعة</label>
            <input
              type="text"
              value={capacityKg}
              onChange={(e) => setCapacityKg(e.target.value)}
              placeholder="6 كغم / 12 كغم"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" name="waterandhandheldfiremodule-input-8" id={`${a11yId}-waterandhandheldfiremodule-input-8`} />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">حالة الفحص</label>
            <select
              value={extStatus}
              onChange={(e) => setExtStatus(e.target.value as HandheldExtinguisherItem['status'])}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white" name="waterandhandheldfiremodule-select-9" id={`${a11yId}-waterandhandheldfiremodule-select-9`}>
              <option value="valid">صالحة وجاهزة</option>
              <option value="needs_refill">تحتاج إعادة تعبئة / صيانة</option>
              <option value="expired">منتهية الفحص / استبدال</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">القسم</label>
            <select
              value={departmentName}
              onChange={(e) => setDepartmentName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white" name="waterandhandheldfiremodule-select-10" id={`${a11yId}-waterandhandheldfiremodule-select-10`}>
              {departments.map((d) => (
                <option key={d.id} value={d.name}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">الموقع</label>
            <select
              value={locationZone}
              onChange={(e) => setLocationZone(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white" name="waterandhandheldfiremodule-select-11" id={`${a11yId}-waterandhandheldfiremodule-select-11`}>
              {zones.map((z) => (
                <option key={z.id} value={z.name}>
                  {z.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">تاريخ الفحص الدوري</label>
            <input dir="ltr"
              type="date"
              value={lastInspectionDate}
              onChange={(e) => setLastInspectionDate(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white" name="waterandhandheldfiremodule-input-12" id={`${a11yId}-waterandhandheldfiremodule-input-12`} />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">موعد الفحص القادم</label>
            <input dir="ltr"
              type="date"
              value={nextInspectionDate}
              onChange={(e) => setNextInspectionDate(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white" name="waterandhandheldfiremodule-input-13" id={`${a11yId}-waterandhandheldfiremodule-input-13`} />
          </div>

          <div className="md:col-span-3">
            <label className="block text-xs font-bold text-slate-700 mb-1">ملاحظات الفحص</label>
            <input
              type="text"
              value={extNotes}
              onChange={(e) => setExtNotes(e.target.value)}
              placeholder="مثال: مؤشر الضغط ضمن الأخضر، الأختام سليمة..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" name="waterandhandheldfiremodule-input-14" id={`${a11yId}-waterandhandheldfiremodule-input-14`} />
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[2.5rem] rounded-xl text-sm font-bold bg-emerald-700 text-white hover:bg-emerald-800 transition"
            >
              <PlusCircle className="w-4 h-4" />
              إضافة طفاية
            </button>
          </div>
        </form>

        <div className="overflow-x-auto border border-slate-200 rounded-xl">
          <table className="w-full text-sm text-right">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold">
              <tr>
                <th className="py-3 px-4">الرمز</th>
                <th className="py-3 px-4">رقم الطفاية</th>
                <th className="py-3 px-4">النوع / السعة</th>
                <th className="py-3 px-4">القسم / الموقع</th>
                <th className="py-3 px-4">آخر فحص / القادم</th>
                <th className="py-3 px-4">الحالة</th>
                <th className="py-3 px-4">حذف</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {extinguishers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-7 text-center text-slate-500">
                    لا توجد طفايات يدوية مسجلة بعد في هذا السجل.
                  </td>
                </tr>
              ) : (
                extinguishers.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-mono text-xs font-bold">{item.referenceCode}</td>
                    <td className="py-3 px-4 font-bold text-slate-900">{item.extNumber}</td>
                    <td className="py-3 px-4 text-xs">
                      {item.extType} — {item.capacityKg}
                    </td>
                    <td className="py-3 px-4 text-xs">
                      {item.departmentName} / {item.locationZone}
                    </td>
                    <td className="py-3 px-4 text-xs">
                      {item.lastInspectionDate} → {item.nextInspectionDate || '-'}
                    </td>
                    <td className="py-3 px-4 text-xs font-bold">
                      <span
                        className={`px-2.5 py-1 rounded-full border ${
                          item.status === 'valid'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        {item.status === 'valid'
                          ? 'صالحة'
                          : item.status === 'needs_refill'
                          ? 'تحتاج صيانة'
                          : 'منتهية الفحص'}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => handleDeleteExtinguisher(item.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

