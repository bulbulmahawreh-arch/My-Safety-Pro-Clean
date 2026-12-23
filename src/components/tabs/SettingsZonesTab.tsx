'use client';

import React, { useState } from 'react';
import { Building2, MapPin, PlusCircle, Trash2 } from 'lucide-react';
import { DepartmentItem, ZoneItem } from '../../types/safety';
import { sanitizeText } from '../../lib/safety-engine';

interface SettingsZonesTabProps {
  departments: DepartmentItem[];
  onSaveDepartments: (items: DepartmentItem[]) => void;
  zones: ZoneItem[];
  onSaveZones: (items: ZoneItem[]) => void;
}

export default function SettingsZonesTab({
  departments,
  onSaveDepartments,
  zones,
  onSaveZones,
}: SettingsZonesTabProps) {
  const [deptName, setDeptName] = useState('');
  const [deptCode, setDeptCode] = useState('');
  const [zoneName, setZoneName] = useState('');
  const [selectedDeptId, setSelectedDeptId] = useState(departments[0]?.id || '');

  const handleAddDepartment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!deptName.trim()) return;
    const item: DepartmentItem = {
      id: `dept-${Date.now()}`,
      name: sanitizeText(deptName),
      code: sanitizeText(deptCode).toUpperCase(),
      isActive: true,
    };
    const updated = [...departments, item];
    onSaveDepartments(updated);
    if (!selectedDeptId) setSelectedDeptId(item.id);
    setDeptName('');
    setDeptCode('');
  };

  const handleAddZone = (e: React.FormEvent) => {
    e.preventDefault();
    if (!zoneName.trim() || !selectedDeptId) return;
    const item: ZoneItem = {
      id: `zone-${Date.now()}`,
      departmentId: selectedDeptId,
      name: sanitizeText(zoneName),
      tourOrder: zones.length + 1,
      isActive: true,
    };
    onSaveZones([...zones, item]);
    setZoneName('');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
          <Building2 className="w-5 h-5 text-slate-800" />
          إدارة الأقسام الرئيسية للمنشأة ({departments.length})
        </h3>
        <form onSubmit={handleAddDepartment} className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            required
            value={deptName}
            onChange={(e) = id="field_84" name="field_84"> setDeptName(e.target.value)}
            placeholder="اسم القسم (مثال: الجودة والمختبرات)"
            className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            value={deptCode}
            onChange={(e) = id="field_85" name="field_85"> setDeptCode(e.target.value)}
            placeholder="الرمز (QAL)"
            className="w-full sm:w-28 rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <button type="submit" className="inline-flex items-center justify-center gap-1 px-4 py-2 rounded-xl text-sm font-bold bg-slate-900 text-white">
            <PlusCircle className="w-4 h-4" />
            إضافة
          </button>
        </form>

        <ul className="divide-y divide-slate-100">
          {departments.map((d) => (
            <li key={d.id} className="py-2.5 flex items-center justify-between text-sm">
              <div>
                <span className="font-bold text-slate-900">{d.name}</span>
                {d.code && <span className="mr-2 text-xs font-mono text-slate-500">({d.code})</span>}
              </div>
              <button
                type="button"
                onClick={() => onSaveDepartments(departments.filter((x) => x.id !== d.id))}
                className="p-1 text-slate-400 hover:text-rose-600"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
          <MapPin className="w-5 h-5 text-blue-600" />
          مواقع العمل ونقاط التفتيش ({zones.length})
        </h3>
        <form onSubmit={handleAddZone} className="flex flex-col sm:flex-row gap-2">
          <select
            value={selectedDeptId}
            onChange={(e) = id="field_86" name="field_86"> setSelectedDeptId(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
          >
            {departments.map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
          <input
            type="text"
            required
            value={zoneName}
            onChange={(e) = id="field_87" name="field_87"> setZoneName(e.target.value)}
            placeholder="اسم الموقع / النقطة..."
            className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <button type="submit" className="inline-flex items-center justify-center gap-1 px-4 py-2 rounded-xl text-sm font-bold bg-blue-600 text-white">
            <PlusCircle className="w-4 h-4" />
            إضافة
          </button>
        </form>

        <ul className="divide-y divide-slate-100">
          {zones.map((z) => {
            const dept = departments.find((d) => d.id === z.departmentId);
            return (
              <li key={z.id} className="py-2.5 flex items-center justify-between text-sm">
                <div>
                  <span className="font-bold text-slate-900">{z.name}</span>
                  <span className="mr-2 text-xs text-slate-500">— {dept?.name || 'عام'}</span>
                </div>
                <button
                  type="button"
                  onClick={() => onSaveZones(zones.filter((x) => x.id !== z.id))}
                  className="p-1 text-slate-400 hover:text-rose-600"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
