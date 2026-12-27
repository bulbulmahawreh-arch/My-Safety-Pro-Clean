'use client';
import React from 'react';
import { StockLedgerEntry, ClinicItem } from '@/types/clinic';

interface Props {
  entries: StockLedgerEntry[];
  items: ClinicItem[];
}

export default function ClinicStockLedgerTab({ entries, items }: Props) {
  const nameOf = (id: string) => items.find((i) => i.id === id)?.nameAr ?? id;
  return (
    <div className="rounded-xl bg-white border border-slate-200 overflow-x-auto">
      <table className="w-full text-sm text-right">
        <thead className="bg-slate-800 text-white">
          <tr>
            <th className="p-3">التاريخ</th>
            <th className="p-3">الصنف</th>
            <th className="p-3">نوع الحركة</th>
            <th className="p-3">التغير</th>
            <th className="p-3">المرجع</th>
            <th className="p-3">ملاحظة</th>
          </tr>
        </thead>
        <tbody>
          {entries.length === 0 ? (
            <tr><td colSpan={6} className="p-6 text-center text-slate-400">لا توجد حركات مسجلة بعد</td></tr>
          ) : (
            entries.map((e) => (
              <tr key={e.id} className="border-b border-slate-100">
                <td className="p-3 text-xs font-mono">{e.createdAt}</td>
                <td className="p-3 font-medium">{nameOf(e.itemId)}</td>
                <td className="p-3">{e.type}</td>
                <td className={`p-3 font-bold ${e.qtyDelta < 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                  {e.qtyDelta > 0 ? `+${e.qtyDelta}` : e.qtyDelta}
                </td>
                <td className="p-3 font-mono text-xs">{e.referenceId ?? '-'}</td>
                <td className="p-3 text-slate-600">{e.note ?? '-'}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
