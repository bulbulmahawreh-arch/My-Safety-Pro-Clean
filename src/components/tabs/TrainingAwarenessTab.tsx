'use client';

import React, { useState } from 'react';
import { GraduationCap, PlusCircle, Trash2 } from 'lucide-react';
import { DepartmentItem, TrainingSessionEntry, ZoneItem } from '../../types/safety';
import { generateReferenceCode, sanitizeText } from '../../lib/safety-engine';

interface TrainingAwarenessTabProps {
  departments: DepartmentItem[];
  zones: ZoneItem[];
  sessions: TrainingSessionEntry[];
  onSaveSessions: (items: TrainingSessionEntry[]) => void;
}

export default function TrainingAwarenessTab({
  departments,
  zones,
  sessions,
  onSaveSessions,
}: TrainingAwarenessTabProps) {
  const [sessionType, setSessionType] = useState<TrainingSessionEntry['sessionType']>('awareness');
  const [topicTitle, setTopicTitle] = useState('');
  const [departmentName, setDepartmentName] = useState(departments[0]?.name || '');
  const [zoneName, setZoneName] = useState(zones[0]?.name || '');
  const [providerType, setProviderType] = useState<'internal' | 'external'>('internal');
  const [providerDescription, setProviderDescription] = useState('قسم السلامة والصحة المهنية');
  const [targetGroup, setTargetGroup] = useState('فنيو التشغيل والمستودعات');
  const [attendeesCount, setAttendeesCount] = useState(12);
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [notes, setNotes] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!topicTitle.trim()) return;
    const entry: TrainingSessionEntry = {
      id: `trn-${Date.now()}`,
      referenceCode: generateReferenceCode('TRN'),
      sessionDate: new Date().toISOString().slice(0, 10),
      departmentName: sanitizeText(departmentName),
      zoneName: sanitizeText(zoneName),
      sessionType,
      topicTitle: sanitizeText(topicTitle),
      providerType,
      providerDescription: sanitizeText(providerDescription),
      targetGroup: sanitizeText(targetGroup),
      attendeesCount: Math.max(1, Number(attendeesCount) || 1),
      durationMinutes: Math.max(5, Number(durationMinutes) || 30),
      notes: sanitizeText(notes),
    };
    onSaveSessions([entry, ...sessions]);
    setTopicTitle('');
    setNotes('');
  };

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
          <GraduationCap className="w-5 h-5 text-emerald-700" />
          تسجيل جلسة توعية أو تدريب عملي
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">نوع النشاط</label>
            <select
              value={sessionType}
              onChange={(e) = id="field_88" name="field_88"> setSessionType(e.target.value as TrainingSessionEntry['sessionType'])}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="awareness">محاضرة توعوية</option>
              <option value="practical_training">تدريب عملي</option>
              <option value="briefing">إيجاز سلامة ميداني (Toolbox Talk)</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-bold text-slate-700 mb-1">* عنوان الموضوع التدريبي</label>
            <input
              type="text"
              required
              value={topicTitle}
              onChange={(e) = id="field_89" name="field_89"> setTopicTitle(e.target.value)}
              placeholder="مثال: الاستخدام الآمن لطفايات الحريق والإخلاء السريع"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">القسم المستهدف</label>
            <select
              value={departmentName}
              onChange={(e) = id="field_90" name="field_90"> setDepartmentName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              {departments.map((d) => (
                <option key={d.id} value={d.name}>{d.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">موقع التنفيذ</label>
            <select
              value={zoneName}
              onChange={(e) = id="field_91" name="field_91"> setZoneName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              {zones.map((z) => (
                <option key={z.id} value={z.name}>{z.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">الفئة المستهدفة (بدون أسماء)</label>
            <input
              type="text"
              value={targetGroup}
              onChange={(e) = id="field_92" name="field_92"> setTargetGroup(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">عدد المشاركين</label>
            <input
              type="number"
              min={1}
              value={attendeesCount}
              onChange={(e) = id="field_93" name="field_93"> setAttendeesCount(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">المدة (بالدقائق)</label>
            <input
              type="number"
              min={5}
              value={durationMinutes}
              onChange={(e) = id="field_94" name="field_94"> setDurationMinutes(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">الجهة المنفذة</label>
            <div className="flex gap-2">
              <select
                value={providerType}
                onChange={(e) = id="field_95" name="field_95"> setProviderType(e.target.value as 'internal' | 'external')}
                className="rounded-xl border border-slate-300 px-2.5 py-2 text-xs bg-white"
              >
                <option value="internal">داخلية</option>
                <option value="external">خارجية</option>
              </select>
              <input
                type="text"
                value={providerDescription}
                onChange={(e) = id="field_96" name="field_96"> setProviderDescription(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button type="submit" className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-sm font-bold bg-emerald-700 text-white hover:bg-emerald-800">
            <PlusCircle className="w-4 h-4" />
            حفظ سجل التدريب
          </button>
        </div>
      </form>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
        <table className="w-full text-sm text-right">
          <thead className="bg-slate-50 border-b border-slate-200 font-bold text-slate-700">
            <tr>
              <th className="py-3 px-4">الرمز</th>
              <th className="py-3 px-4">التاريخ</th>
              <th className="py-3 px-4">عنوان التدريب</th>
              <th className="py-3 px-4">القسم / الموقع</th>
              <th className="py-3 px-4">المشاركون</th>
              <th className="py-3 px-4">المدة</th>
              <th className="py-3 px-4">حذف</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {sessions.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-8 text-center text-slate-500">لا توجد جلسات تدريب مسجلة بعد.</td>
              </tr>
            ) : (
              sessions.map((s) => (
                <tr key={s.id}>
                  <td className="py-3 px-4 font-mono text-xs font-bold">{s.referenceCode}</td>
                  <td className="py-3 px-4 text-xs">{s.sessionDate}</td>
                  <td className="py-3 px-4 font-bold">{s.topicTitle}</td>
                  <td className="py-3 px-4 text-xs">{s.departmentName} - {s.zoneName}</td>
                  <td className="py-3 px-4 text-xs">{s.attendeesCount} ({s.targetGroup})</td>
                  <td className="py-3 px-4 text-xs">{s.durationMinutes} دقيقة</td>
                  <td className="py-3 px-4">
                    <button type="button" onClick={() => onSaveSessions(sessions.filter((x) => x.id !== s.id))} className="p-1.5 text-slate-400 hover:text-rose-600">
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
  );
}
