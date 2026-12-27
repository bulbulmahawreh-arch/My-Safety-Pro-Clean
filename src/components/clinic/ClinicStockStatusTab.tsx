'use client';
import React from 'react';
import { ClinicItem, ClinicBatch } from '@/types/clinic';

interface Props {
  items: ClinicItem[];
  batches: ClinicBatch[];
}

export default function ClinicStockStatusTab({ items, batches }: Props) {
  const getQty = (itemId: string) =>
    batches.filter((b) => b.itemId === itemId).reduce((s, b) => s + b.qtyOnHand, 0);

  const summary = items.reduce(
    (acc, item) => {
      const qty = getQty(item.id);
      acc.totalUnits += qty;
      if (qty < 0) acc.negative += 1;
      else if (qty === 0) acc.out += 1;
      else if (qty <= item.minQty) acc.belowMin += 1;
      return acc;
    },
    { totalUnits: 0, negative: 0, out: 0, belowMin: 0 }
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="p-4 rounded-xl bg-white border border-slate-200">
          <div className="text-xs text-slate-500">الأصناف المتابعة</div>
          <div className="text-2xl font-bold text-slate-900">{items.length}</div>
        </div>
        <div className="p-4 rounded-xl bg-white border border-rose-200">
          <div className="text-xs text-rose-600">أرصدة سالبة (تحتاج تسوية)</div>
          <div className="text-2xl font-bold text-rose-700">{summary.negative}</div>
        </div>
        <div className="p-4 rounded-xl bg-white border border-amber-200">
          <div className="text-xs text-amber-600">تحت أو عند الحد الأدنى</div>
          <div className="text-2xl font-bold text-amber-700">{summary.belowMin + summary.out}</div>
        </div>
        <div className="p-4 rounded-xl bg-white border border-emerald-200">
          <div className="text-xs text-emerald-600">إجمالي الوحدات</div>
          <div className="text-2xl font-bold text-emerald-700">{summary.totalUnits}</div>
        </div>
      </div>

      <div className="rounded-xl bg-white border border-slate-200 overflow-x-auto">
        <table className="w-full text-sm text-right">
          <thead className="bg-slate-800 text-white">
            <tr>
              <th className="p-3">الصنف</th>
              <th className="p-3">SKU</th>
              <th className="p-3">الرصيد الفعلي</th>
              <th className="p-3">الحد الأدنى</th>
              <th className="p-3">الحالة</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => {
              const qty = getQty(item.id);
              const badge =
                qty < 0
                  ? 'bg-rose-100 text-rose-700'
                  : qty === 0
                  ? 'bg-red-100 text-red-700'
                  : qty <= item.minQty
                  ? 'bg-amber-100 text-amber-700'
                  : 'bg-emerald-100 text-emerald-700';
              const label =
                qty < 0 ? 'سالب' : qty === 0 ? 'نفد' : qty <= item.minQty ? 'منخفض' : 'متوفر';
              return (
                <tr key={item.id} className="border-b border-slate-100">
                  <td className="p-3 font-medium">{item.nameAr} — {item.nameEn}</td>
                  <td className="p-3 font-mono text-xs">{item.sku}</td>
                  <td className="p-3 font-bold">{qty} {item.unit}</td>
                  <td className="p-3">{item.minQty}</td>
                  <td className="p-3"><span className={`px-2 py-1 rounded-full text-xs ${badge}`}>{label}</span></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
