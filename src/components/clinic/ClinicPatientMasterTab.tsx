'use client';
import React from 'react';
import { ClinicPatient } from '@/types/clinic';

export default function ClinicPatientMasterTab({ patients }: { patients: ClinicPatient[] }) {
  return (
    <div className="rounded-xl bg-white border border-slate-200 overflow-x-auto">
      <table className="w-full text-sm text-right">
        <thead className="bg-slate-800 text-white">
          <tr>
            <th className="p-3">الاسم</th>
            <th className="p-3">الرقم الوظيفي</th>
            <th className="p-3">القسم</th>
            <th className="p-3">الهاتف</th>
            <th className="p-3">الحساسية / ملاحظات طبية</th>
          </tr>
        </thead>
        <tbody>
          {patients.length === 0 ? (
            <tr><td colSpan={5} className="p-6 text-center text-slate-400">لا يوجد مراجعون مسجلون بعد</td></tr>
          ) : (
            patients.map((p) => (
              <tr key={p.id} className="border-b border-slate-100">
                <td className="p-3 font-medium">{p.fullName}</td>
                <td className="p-3 font-mono text-xs">{p.employeeCode ?? '-'}</td>
                <td className="p-3">{p.department ?? '-'}</td>
                <td className="p-3 font-mono text-xs">{p.phone ?? '-'}</td>
                <td className="p-3 text-rose-700">{p.allergies || p.chronicNotes || '-'}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
