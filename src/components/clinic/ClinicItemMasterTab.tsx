'use client';
import React, { useState } from 'react';
import { ClinicItem } from '@/types/clinic';

interface Props {
  items: ClinicItem[];
  onAddItem?: (item: ClinicItem) => void;
}

export default function ClinicItemMasterTab({ items, onAddItem }: Props) {
  const [search, setSearch] = useState('');
  const filtered = items.filter((i) =>
    `${i.nameAr} ${i.nameEn} ${i.sku} ${i.barcode ?? ''}`.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 items-center justify-between">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="ابحث بالاسم، SKU، أو الباركود..."
          className="px-3 py-2 rounded-lg border border-slate-300 text-sm w-full md:w-80"
        />
        {onAddItem && (
          <button
            type="button"
            onClick={() =>
              onAddItem({
                id: crypto.randomUUID(),
                sku: `MED-${Date.now().toString().slice(-4)}`,
                nameAr: 'صنف جديد',
                nameEn: 'New Item',
                category: 'General',
                unit: 'قطعة',
                minQty: 5,
                trackBatches: true,
                isActive: true,
              })
            }
            className="px-4 py-2 rounded-lg bg-teal-700 text-white text-sm font-medium hover:bg-teal-800"
          >
            + إضافة صنف
          </button>
        )}
      </div>

      <div className="rounded-xl bg-white border border-slate-200 overflow-x-auto">
        <table className="w-full text-sm text-right">
          <thead className="bg-slate-800 text-white">
            <tr>
              <th className="p-3">SKU</th>
              <th className="p-3">الاسم بالعربية</th>
              <th className="p-3">الاسم بالإنجليزية</th>
              <th className="p-3">الوحدة</th>
              <th className="p-3">الحد الأدنى</th>
              <th className="p-3">تتبع FEFO</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((item) => (
              <tr key={item.id} className="border-b border-slate-100">
                <td className="p-3 font-mono text-xs">{item.sku}</td>
                <td className="p-3 font-medium">{item.nameAr}</td>
                <td className="p-3">{item.nameEn}</td>
                <td className="p-3">{item.unit}</td>
                <td className="p-3">{item.minQty}</td>
                <td className="p-3">{item.trackBatches ? 'مفعّل' : 'معطّل'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
