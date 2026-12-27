'use client';
import React from 'react';
import { ClinicVisit } from '@/types/clinic';

interface Props {
  visits: ClinicVisit[];
  onSelectVisitForDispense?: (visitId: string) => void;
}

export default function ClinicPatientVisitsTab({ visits, onSelectVisitForDispense }: Props) {
  return (
    <div className="rounded-xl bg-white border border-slate-200 overflow-x-auto">
      <table className="w-full text-sm text-right">
        <thead className="bg-slate-800 text-white">
          <tr>
            <th className="p-3">المراجع</th>
            <th className="p-3">التاريخ</th>
            <th className="p-3">الشكوى</th>
            <th className="p-3">الإجراء</th>
            <th className="p-3">الحالة</th>
            <th className="p-3">صرف FEFO</th>
          </tr>
        </thead>
        <tbody>
          {visits.length === 0 ? (
            <tr><td colSpan={6} className="p-6 text-center text-slate-400">لا توجد زيارات مسجلة بعد</td></tr>
          ) : (
            visits.map((v) => (
              <tr key={v.id} className="border-b border-slate-100">
                <td className="p-3 font-medium">{v.patientName}</td>
                <td className="p-3 font-mono text-xs">{v.visitDate}</td>
                <td className="p-3">{v.complaint}</td>
                <td className="p-3">{v.actionTaken}</td>
                <td className="p-3">{v.status}</td>
                <td className="p-3">
                  {onSelectVisitForDispense && (
                    <button
                      type="button"
                      onClick={() => onSelectVisitForDispense(v.id)}
                      className="px-3 py-1 rounded bg-teal-700 text-white text-xs hover:bg-teal-800"
                    >
                      صرف للزيارة
                    </button>
                  )}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
