'use client';

import React, { useState } from 'react';
import { LineChart, PlusCircle, Trash2 } from 'lucide-react';
import { DepartmentItem, RiskAssessmentEntry, ZoneItem } from '../../types/safety';
import { calculateRiskScore, generateReferenceCode, sanitizeText } from '../../lib/safety-engine';

interface RiskAnalysisTabProps {
  departments: DepartmentItem[];
  zones: ZoneItem[];
  assessments: RiskAssessmentEntry[];
  onSaveAssessments: (items: RiskAssessmentEntry[]) => void;
}

const SCOPE_LABELS: Record<RiskAssessmentEntry['assessmentScope'], string> = {
  general: 'عام',
  industrial: 'صناعي',
  construction: 'إنشاءات',
  office: 'مكاتب وإدارة',
  agriculture: 'زراعي وبيئي',
};


function getRiskBadgeStyle(level?: string) {
  const v = String(level || '').toLowerCase();
  if (v.includes('critical') || v.includes('high') || v.includes('severe')) {
    return 'bg-red-100 text-red-700 border border-red-300';
  }
  if (v.includes('medium') || v.includes('moderate')) {
    return 'bg-amber-100 text-amber-800 border border-amber-300';
  }
  return 'bg-emerald-100 text-emerald-700 border border-emerald-300';
}

function localizeRiskLevel(level?: string) {
  const v = String(level || '').toLowerCase();
  if (v.includes('critical')) return 'حرج';
  if (v.includes('high') || v.includes('severe')) return 'مرتفع';
  if (v.includes('medium') || v.includes('moderate')) return 'متوسط';
  if (v.includes('low')) return 'منخفض';
  return level || '';
}

export default function RiskAnalysisTab({
  departments,
  zones,
  assessments,
  onSaveAssessments,
}: RiskAnalysisTabProps) {
  const [scope, setScope] = useState<RiskAssessmentEntry['assessmentScope']>('general');
  const [departmentName, setDepartmentName] = useState(departments[0]?.name || '');
  const [zoneName, setZoneName] = useState(zones[0]?.name || '');
  const [activityOrTask, setActivityOrTask] = useState('');
  const [hazardType, setHazardType] = useState('ميكانيكي / تشغيل آلات');
  const [likelihood, setLikelihood] = useState(3);
  const [severity, setSeverity] = useState(4);
  const [controlMeasures, setControlMeasures] = useState('');
  const [industrialDetails, setIndustrialDetails] = useState('');

  const matrix = calculateRiskScore(likelihood, severity);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activityOrTask.trim() || !controlMeasures.trim()) return;
    const entry: RiskAssessmentEntry = {
      id: `rsk-${Date.now()}`,
      referenceCode: generateReferenceCode(scope === 'industrial' ? 'IND' : 'RSK'),
      createdAt: new Date().toISOString().slice(0, 10),
      assessmentScope: scope,
      departmentName: sanitizeText(departmentName),
      zoneName: sanitizeText(zoneName),
      activityOrTask: sanitizeText(activityOrTask),
      hazardType: sanitizeText(hazardType),
      likelihood,
      severity,
      riskScore: matrix.score,
      riskLevel: matrix.rating,
      controlMeasures: sanitizeText(controlMeasures),
      industrialDetails: scope !== 'general' ? sanitizeText(industrialDetails) : undefined,
    };
    onSaveAssessments([entry, ...assessments]);
    setActivityOrTask('');
    setControlMeasures('');
    setIndustrialDetails('');
  };

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
            <LineChart className="w-5 h-5 text-indigo-700" />
            تحليل المخاطر حسب القطاعات (صناعي، إنشاءات، مكاتب، زراعي، عام)
          </h2>
          <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-indigo-50 text-indigo-700 border border-indigo-200">
            درجة الخطورة: {matrix.score}/25 <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${getRiskBadgeStyle(matrix.rating)}`}>{localizeRiskLevel(matrix.rating)}</span>
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">نطاق / قطاع التحليل</label>
            <select
              value={scope}
              onChange={(e) = id="field_65" name="field_65"> setScope(e.target.value as RiskAssessmentEntry['assessmentScope'])}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="general">تحليل المخاطر العام</option>
              <option value="industrial">قطاع المنشآت الصناعية</option>
              <option value="construction">قطاع الإنشاءات والمقاولات</option>
              <option value="office">قطاع المكاتب والعمل الإداري</option>
              <option value="agriculture">القطاع الزراعي والبيئي</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">القسم</label>
            <select
              value={departmentName}
              onChange={(e) = id="field_66" name="field_66"> setDepartmentName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              {departments.map((d) => (
                <option key={d.id} value={d.name}>{d.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">الموقع</label>
            <select
              value={zoneName}
              onChange={(e) = id="field_67" name="field_67"> setZoneName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              {zones.map((z) => (
                <option key={z.id} value={z.name}>{z.name}</option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-bold text-slate-700 mb-1">* النشاط أو المهمة أو خط التشغيل</label>
            <input
              type="text"
              required
              value={activityOrTask}
              onChange={(e) = id="field_68" name="field_68"> setActivityOrTask(e.target.value)}
              placeholder="مثال: تشغيل خط التعبئة الآلي / العمل على ارتفاع / أعمال مكتبية / رش زراعي"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">تصنيف الخطر</label>
            <input
              type="text"
              value={hazardType}
              onChange={(e) = id="field_69" name="field_69"> setHazardType(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">الاحتمالية (1 - 5)</label>
            <input
              type="number"
              min={1}
              max={5}
              value={likelihood}
              onChange={(e) = id="field_70" name="field_70"> setLikelihood(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">الشدة (1 - 5)</label>
            <input
              type="number"
              min={1}
              max={5}
              value={severity}
              onChange={(e) = id="field_71" name="field_71"> setSeverity(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">* الضوابط الوقائية</label>
            <input
              type="text"
              required
              value={controlMeasures}
              onChange={(e) = id="field_72" name="field_72"> setControlMeasures(e.target.value)}
              placeholder="حواجز حماية، قفل الطاقة LOTO، تدريب، معدات وقاية..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          {scope !== 'general' && (
            <div className="md:col-span-3">
              <label className="block text-xs font-bold text-slate-700 mb-1">تفاصيل إضافية للقطاع ({SCOPE_LABELS[scope]})</label>
              <input
                type="text"
                value={industrialDetails}
                onChange={(e) = id="field_73" name="field_73"> setIndustrialDetails(e.target.value)}
                placeholder="وصف فني لبيئة العمل أو المعدات أو الاشتراطات الخاصة بالقطاع (بدون ذكر أسماء أشخاص أو جهات)"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          )}
        </div>

        <div className="flex justify-end">
          <button type="submit" className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-sm font-bold bg-indigo-700 text-white hover:bg-indigo-800">
            <PlusCircle className="w-4 h-4" />
            حفظ تقييم المخاطر
          </button>
        </div>
      </form>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
        <table className="w-full text-sm text-right">
          <thead className="bg-slate-50 border-b border-slate-200 font-bold text-slate-700">
            <tr>
              <th className="py-3 px-4">الرمز</th>
              <th className="py-3 px-4">القطاع</th>
              <th className="py-3 px-4">النشاط / المهمة</th>
              <th className="py-3 px-4">القسم / الموقع</th>
              <th className="py-3 px-4">التقييم</th>
              <th className="py-3 px-4">الضوابط الوقائية</th>
              <th className="py-3 px-4">حذف</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {assessments.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-8 text-center text-slate-500">لا توجد تقييمات مخاطر مسجلة بعد.</td>
              </tr>
            ) : (
              assessments.map((r) => (
                <tr key={r.id}>
                  <td className="py-3 px-4 font-mono text-xs font-bold">{r.referenceCode}</td>
                  <td className="py-3 px-4 text-xs">{SCOPE_LABELS[r.assessmentScope] || 'عام'}</td>
                  <td className="py-3 px-4 font-bold">{r.activityOrTask}</td>
                  <td className="py-3 px-4 text-xs">{r.departmentName} - {r.zoneName}</td>
                  <td className="py-3 px-4 text-xs font-extrabold">{r.riskScore}/25 (<span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${getRiskBadgeStyle(r.riskLevel)}`}>{localizeRiskLevel(r.riskLevel)}</span>)</td>
                  <td className="py-3 px-4 text-xs text-slate-600">{r.controlMeasures}</td>
                  <td className="py-3 px-4">
                    <button type="button" onClick={() => onSaveAssessments(assessments.filter((x) => x.id !== r.id))} className="p-1.5 text-slate-400 hover:text-rose-600">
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
