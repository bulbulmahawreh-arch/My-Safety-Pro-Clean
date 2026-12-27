'use client';
import React from 'react';
import { ClinicItem, ClinicBatch } from '@/types/clinic';

interface Props {
  items: ClinicItem[];
  batches: ClinicBatch[];
}

export default function ClinicRequisitionTab({ items, batches }: Props) {
  const needs = items
    .map((item) => {
      const currentQty = batches
        .filter((b) => b.itemId === item.id)
        .reduce((s, b) => s + b.qtyOnHand, 0);
      const target = item.maxQty ?? item.minQty * 2;
      const suggestedQty = Math.max(0, target - currentQty);
      const reason =
        currentQty < 0 ? 'سالب (تسوية + توريد)' : currentQty === 0 ? 'نفد المخزون' : 'تحت الحد الأدنى';
      return { item, currentQty, suggestedQty, reason };
    })
    .filter((r) => r.currentQty <= r.item.minQty);

  const exportCsv = () => {
    const header = 'SKU,Name_AR,Name_EN,Current_Qty,Min_Qty,Suggested_Order_Qty,Reason\n';
    const rows = needs
      .map((r) => `${r.item.sku},"${r.item.nameAr}","${r.item.nameEn}",${r.currentQty},${r.item.minQty},${r.suggestedQty},"${r.reason}"`)
      .join('\n');
    const blob = new Blob(['\uFEFF' + header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `clinic-requisition-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="text-sm text-slate-600">
          الأصناف المطلوب توريدها تلقائياً: <strong>{needs.length}</strong>
        </div>
        <button
          type="button"
          onClick={exportCsv}
          className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-sm font-medium hover:bg-emerald-800"
        >
          تصدير طلب الشراء (Excel / CSV)
        </button>
      </div>

      <div className="rounded-xl bg-white border border-slate-200 overflow-x-auto">
        <table className="w-full text-sm text-right">
          <thead className="bg-slate-800 text-white">
            <tr>
              <th className="p-3">الصنف</th>
              <th className="p-3">الرصيد الحالي</th>
              <th className="p-3">الحد الأدنى</th>
              <th className="p-3">الكمية المقترحة</th>
              <th className="p-3">السبب</th>
            </tr>
          </thead>
          <tbody>
            {needs.map((r) => (
              <tr key={r.item.id} className="border-b border-slate-100">
                <td className="p-3 font-medium">{r.item.nameAr} — {r.item.nameEn}</td>
                <td className="p-3 font-bold text-rose-700">{r.currentQty}</td>
                <td className="p-3">{r.item.minQty}</td>
                <td className="p-3 font-bold text-emerald-700">{r.suggestedQty} {r.item.unit}</td>
                <td className="p-3">{r.reason}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
