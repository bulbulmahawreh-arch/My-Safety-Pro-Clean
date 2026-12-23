'use client';

import React, { useState } from 'react';
import {
  BellRing,
  CheckCircle2,
  ClipboardCheck,
  FileDown,
  FileText,
  Flame,
  PlusCircle,
  Trash2,
  Truck,
} from 'lucide-react';
import {
  DepartmentItem,
  FireAlarmEntry,
  LoadStatus,
  RoadWorthiness,
  VehicleCategory,
  VehicleInspectionEntry,
  WorkPermitEntry,
  ZoneItem,
} from '../../types/safety';
import { generateReferenceCode, sanitizeText } from '../../lib/safety-engine';
import { downloadCsvFile, exportPrintablePdfReport } from '../../lib/export-reports';
import WaterAndHandheldFireModule from '../WaterAndHandheldFireModule';

interface PermitsEquipmentTabProps {
  departments: DepartmentItem[];
  zones: ZoneItem[];
  vehicles: VehicleInspectionEntry[];
  onSaveVehicles: (items: VehicleInspectionEntry[]) => void;
  permits: WorkPermitEntry[];
  onSavePermits: (items: WorkPermitEntry[]) => void;
  alarms: FireAlarmEntry[];
  onSaveAlarms: (items: FireAlarmEntry[]) => void;
}

type SubSection = 'vehicles' | 'permits' | 'alarms' | 'water_extinguishers';

const VEHICLE_CATEGORY_LABELS: Record<VehicleCategory, string> = {
  freight_distribution: 'نقل وتوزيع',
  service: 'خدمة',
  administrative: 'إدارية',
};

const WORTHINESS_LABELS: Record<RoadWorthiness, string> = {
  fit: 'صالحة للاستخدام (Fit)',
  conditional: 'صالحة بشروط (Conditional)',
  unfit: 'غير صالحة - متوقفة (Unfit)',
};

const WORTHINESS_BADGES: Record<RoadWorthiness, string> = {
  fit: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  conditional: 'bg-amber-50 text-amber-800 border-amber-200',
  unfit: 'bg-rose-50 text-rose-700 border-rose-200',
};

export default function PermitsEquipmentTab({
  departments,
  zones,
  vehicles,
  onSaveVehicles,
  permits,
  onSavePermits,
  alarms,
  onSaveAlarms,
}: PermitsEquipmentTabProps) {
  const [sub, setSub] = useState<SubSection>('vehicles');

  const [vehId, setVehId] = useState('');
  const [vehCat, setVehCat] = useState<VehicleCategory>('freight_distribution');
  const [vehDept, setVehDept] = useState(departments[0]?.name || 'الحركة والنقل والآليات');
  const [vehZone, setVehZone] = useState(zones[0]?.name || 'ساحة اصطفاف الشاحنات والآليات');
  const [inspectorCode, setInspectorCode] = useState('INSP-01');
  const [odometerKm, setOdometerKm] = useState('');

  const [exteriorBodyOk, setExteriorBodyOk] = useState(true);
  const [lightingIndicatorsOk, setLightingIndicatorsOk] = useState(true);
  const [glassMirrorsOk, setGlassMirrorsOk] = useState(true);
  const [wipersWasherOk, setWipersWasherOk] = useState(true);
  const [newDamageNotes, setNewDamageNotes] = useState('');

  const [hornOk, setHornOk] = useState(true);
  const [serviceHandBrakeOk, setServiceHandBrakeOk] = useState(true);
  const [seatbeltsAirbagsOk, setSeatbeltsAirbagsOk] = useState(true);
  const [reverseAlarmOk, setReverseAlarmOk] = useState(true);

  const [tiresPressureOk, setTiresPressureOk] = useState(true);
  const [spareTireOk, setSpareTireOk] = useState(true);
  const [tireRepairKitOk, setTireRepairKitOk] = useState(true);
  const [loadStatus, setLoadStatus] = useState<LoadStatus>('normal');
  const [loadNotes, setLoadNotes] = useState('');

  const [fireExtinguisherOk, setFireExtinguisherOk] = useState(true);
  const [firstAidKitOk, setFirstAidKitOk] = useState(true);
  const [warningTriangleOk, setWarningTriangleOk] = useState(true);
  const [noFluidLeaksOk, setNoFluidLeaksOk] = useState(true);
  const [exhaustEmissionsOk, setExhaustEmissionsOk] = useState(true);

  const [roadWorthiness, setRoadWorthiness] = useState<RoadWorthiness>('fit');
  const [correctiveNotes, setCorrectiveNotes] = useState('');

  const [permitType, setPermitType] = useState('عمل ساخن (لحام / قص)');
  const [permitDept, setPermitDept] = useState(departments[0]?.name || '');
  const [permitZone, setPermitZone] = useState(zones[0]?.name || '');
  const [executorType, setExecutorType] = useState<'internal' | 'external'>('internal');
  const [executorName, setExecutorName] = useState('');
  const [hazardsIdentified, setHazardsIdentified] = useState('');
  const [safetyPrecautions, setSafetyPrecautions] = useState('');

  const [panelName, setPanelName] = useState('اللوحة الرئيسية');
  const [isMainPanel, setIsMainPanel] = useState(true);
  const [pointAddress, setPointAddress] = useState('');
  const [loopNumber, setLoopNumber] = useState('');
  const [programmedLocation, setProgrammedLocation] = useState('');
  const [issueDisplayed, setIssueDisplayed] = useState('');
  const [alarmStatus, setAlarmStatus] = useState<FireAlarmEntry['status']>('ok');

  const handleAddVehicle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vehId.trim()) return;
    const entry: VehicleInspectionEntry = {
      id: `veh-${Date.now()}`,
      referenceCode: generateReferenceCode('VEH'),
      inspectedAt: new Date().toISOString().slice(0, 10),
      departmentName: sanitizeText(vehDept),
      zoneName: sanitizeText(vehZone),
      inspectorCode: sanitizeText(inspectorCode) || 'INSP-01',
      odometerKm: sanitizeText(odometerKm),
      vehicleCategory: vehCat,
      vehicleIdentifier: sanitizeText(vehId),
      exteriorBodyOk,
      lightingIndicatorsOk,
      glassMirrorsOk,
      wipersWasherOk,
      newDamageNotes: sanitizeText(newDamageNotes),
      hornOk,
      serviceHandBrakeOk,
      seatbeltsAirbagsOk,
      reverseAlarmOk,
      tiresPressureOk,
      spareTireOk,
      tireRepairKitOk,
      loadStatus,
      loadNotes: sanitizeText(loadNotes),
      fireExtinguisherOk,
      firstAidKitOk,
      warningTriangleOk,
      noFluidLeaksOk,
      exhaustEmissionsOk,
      roadWorthiness,
      correctiveNotes: sanitizeText(correctiveNotes),
    };
    onSaveVehicles([entry, ...vehicles]);
    setVehId('');
    setOdometerKm('');
    setNewDamageNotes('');
    setLoadNotes('');
    setCorrectiveNotes('');
  };

  const handleAddPermit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!executorName.trim()) return;
    const entry: WorkPermitEntry = {
      id: `prm-${Date.now()}`,
      referenceCode: generateReferenceCode('PRM'),
      createdAt: new Date().toISOString().slice(0, 10),
      departmentName: sanitizeText(permitDept),
      zoneName: sanitizeText(permitZone),
      permitType: sanitizeText(permitType),
      executorType,
      executorName: sanitizeText(executorName),
      hazardsIdentified: sanitizeText(hazardsIdentified),
      safetyPrecautions: sanitizeText(safetyPrecautions),
      startAt: new Date().toISOString(),
      status: 'approved',
    };
    onSavePermits([entry, ...permits]);
    setExecutorName('');
    setHazardsIdentified('');
    setSafetyPrecautions('');
  };

  const handleAddAlarm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!panelName.trim()) return;
    const entry: FireAlarmEntry = {
      id: `alm-${Date.now()}`,
      referenceCode: generateReferenceCode('ALM'),
      createdAt: new Date().toISOString().slice(0, 10),
      panelName: sanitizeText(panelName),
      isMainPanel,
      isAddressable: true,
      pointAddress: sanitizeText(pointAddress),
      loopNumber: sanitizeText(loopNumber),
      programmedLocation: sanitizeText(programmedLocation),
      panelReadTime: new Date().toLocaleTimeString('ar-JO', { hour: '2-digit', minute: '2-digit' }),
      issueDisplayed: sanitizeText(issueDisplayed),
      status: alarmStatus,
    };
    onSaveAlarms([entry, ...alarms]);
    setPointAddress('');
    setLoopNumber('');
    setProgrammedLocation('');
    setIssueDisplayed('');
  };

  const exportVehiclesCsv = () => {
    downloadCsvFile(
      `vehicle-inspections-${new Date().toISOString().slice(0, 10)}.csv`,
      ['الرمز', 'التاريخ', 'رقم المركبة', 'الفئة', 'القسم', 'العداد', 'الحمولة', 'القرار الفني', 'الملاحظات'],
      vehicles.map((v) => [
        v.referenceCode,
        v.inspectedAt,
        v.vehicleIdentifier,
        VEHICLE_CATEGORY_LABELS[v.vehicleCategory],
        v.departmentName,
        v.odometerKm || '-',
        v.loadStatus,
        WORTHINESS_LABELS[v.roadWorthiness],
        v.correctiveNotes || v.newDamageNotes || '-',
      ])
    );
  };

  const exportVehiclesPdf = () => {
    exportPrintablePdfReport(
      'نموذج وسجل فحص وتفتيش سلامة المركبات والآليات',
      `إجمالي المركبات المفحوصة: ${vehicles.length}`,
      ['الرمز', 'التاريخ', 'رقم المركبة', 'الفئة', 'القسم / الموقع', 'القرار الفني', 'ملاحظات وإجراءات تصحيحية'],
      vehicles.map((v) => [
        v.referenceCode,
        v.inspectedAt,
        v.vehicleIdentifier,
        VEHICLE_CATEGORY_LABELS[v.vehicleCategory],
        `${v.departmentName} - ${v.zoneName}`,
        WORTHINESS_LABELS[v.roadWorthiness],
        v.correctiveNotes || v.newDamageNotes || '-',
      ])
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2 bg-white p-2 rounded-2xl border border-slate-200 shadow-sm">
        <button
          type="button"
          onClick={() => setSub('vehicles')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition ${
            sub === 'vehicles' ? 'bg-amber-600 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Truck className="w-4 h-4" />
          فحص وتفتيش المركبات والآليات ({vehicles.length})
        </button>

        <button
          type="button"
          onClick={() => setSub('permits')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition ${
            sub === 'permits' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <ClipboardCheck className="w-4 h-4" />
          تصاريح العمل ({permits.length})
        </button>

        <button
          type="button"
          onClick={() => setSub('alarms')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition ${
            sub === 'alarms' ? 'bg-rose-600 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <BellRing className="w-4 h-4" />
          أجهزة الإنذار والإطفاء ({alarms.length})
        </button>

        <button
          type="button"
          onClick={() => setSub('water_extinguishers')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition ${
            sub === 'water_extinguishers'
              ? 'bg-emerald-700 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Flame className="w-4 h-4" />
          النظام المائي والمرشات والطفايات
        </button>
      </div>

      {sub === 'vehicles' && (
        <div className="space-y-6">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">
                نموذج فحص وتفتيش سلامة المركبات والآليات
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                فحص شامل للهيكل، السلامة المرورية، الإطارات والحمولة، تجهيزات الطوارئ، والقرار الفني
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={exportVehiclesCsv}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700"
              >
                <FileDown className="w-4 h-4" />
                تصدير CSV
              </button>
              <button
                type="button"
                onClick={exportVehiclesPdf}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-800 text-white hover:bg-slate-900"
              >
                <FileText className="w-4 h-4" />
                طباعة النموذج / PDF
              </button>
            </div>
          </div>

          <form onSubmit={handleAddVehicle} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">* رقم المركبة / اللوحة</label>
                <input
                  type="text"
                  required
                  value={vehId}
                  onChange={(e) = id="field_22" name="field_22"> setVehId(e.target.value)}
                  placeholder="مثال: 60-12345"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">فئة المركبة</label>
                <select
                  value={vehCat}
                  onChange={(e) = id="field_23" name="field_23"> setVehCat(e.target.value as VehicleCategory)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="freight_distribution">نقل وتوزيع</option>
                  <option value="service">خدمة</option>
                  <option value="administrative">إدارية</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">قراءة العداد (كم)</label>
                <input
                  type="text"
                  value={odometerKm}
                  onChange={(e) = id="field_24" name="field_24"> setOdometerKm(e.target.value)}
                  placeholder="مثال: 142500"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">القسم</label>
                <select
                  value={vehDept}
                  onChange={(e) = id="field_25" name="field_25"> setVehDept(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  {departments.map((d) => (
                    <option key={d.id} value={d.name}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">موقع الفحص</label>
                <select
                  value={vehZone}
                  onChange={(e) = id="field_26" name="field_26"> setVehZone(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  {zones.map((z) => (
                    <option key={z.id} value={z.name}>
                      {z.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">رمز المفتش (بدون أسماء)</label>
                <input
                  type="text"
                  value={inspectorCode}
                  onChange={(e) = id="field_27" name="field_27"> setInspectorCode(e.target.value)}
                  placeholder="INSP-01"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <h3 className="text-xs font-extrabold text-slate-900">أولاً: الهيكل الخارجي والسلامة العامة</h3>
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <input type="checkbox" checked={exteriorBodyOk} onChange={(e) = id="field_28" name="field_28"> setExteriorBodyOk(e.target.checked)} />
                  سلامة الهيكل الخارجي وخلوه من الضربات الجديدة
                </label>
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <input type="checkbox" checked={lightingIndicatorsOk} onChange={(e) = id="field_29" name="field_29"> setLightingIndicatorsOk(e.target.checked)} />
                  الإنارة والمؤشرات (الغمازات والفرامل)
                </label>
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <input type="checkbox" checked={glassMirrorsOk} onChange={(e) = id="field_30" name="field_30"> setGlassMirrorsOk(e.target.checked)} />
                  الزجاج الأمامي والمرايا الجانبية
                </label>
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <input type="checkbox" checked={wipersWasherOk} onChange={(e) = id="field_31" name="field_31"> setWipersWasherOk(e.target.checked)} />
                  المساحات ورشاش الماء
                </label>
                <input
                  type="text"
                  value={newDamageNotes}
                  onChange={(e) = id="field_32" name="field_32"> setNewDamageNotes(e.target.value)}
                  placeholder="توثيق أي أضرار أو ضربات جديدة في الهيكل..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs bg-white"
                />
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <h3 className="text-xs font-extrabold text-slate-900">ثانياً: السلامة المرورية وأجهزة التنبيه</h3>
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <input type="checkbox" checked={hornOk} onChange={(e) = id="field_33" name="field_33"> setHornOk(e.target.checked)} />
                  منبه الصوت (بوق المركبة)
                </label>
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <input type="checkbox" checked={serviceHandBrakeOk} onChange={(e) = id="field_34" name="field_34"> setServiceHandBrakeOk(e.target.checked)} />
                  فرامل الخدمة وفرامل اليد
                </label>
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <input type="checkbox" checked={seatbeltsAirbagsOk} onChange={(e) = id="field_35" name="field_35"> setSeatbeltsAirbagsOk(e.target.checked)} />
                  أحزمة الأمان والوسائد الهوائية
                </label>
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <input type="checkbox" checked={reverseAlarmOk} onChange={(e) = id="field_36" name="field_36"> setReverseAlarmOk(e.target.checked)} />
                  منبه التراجع الخلفي
                </label>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <h3 className="text-xs font-extrabold text-slate-900">ثالثاً: الإطارات والحمولة</h3>
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <input type="checkbox" checked={tiresPressureOk} onChange={(e) = id="field_37" name="field_37"> setTiresPressureOk(e.target.checked)} />
                  حالة وضغط الإطارات
                </label>
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <input type="checkbox" checked={spareTireOk} onChange={(e) = id="field_38" name="field_38"> setSpareTireOk(e.target.checked)} />
                  الإطار الاحتياطي (سبير)
                </label>
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <input type="checkbox" checked={tireRepairKitOk} onChange={(e) = id="field_39" name="field_39"> setTireRepairKitOk(e.target.checked)} />
                  عُدّة تغيير الإطارات والبنشر
                </label>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">حالة الحمولة</label>
                  <select
                    value={loadStatus}
                    onChange={(e) = id="field_40" name="field_40"> setLoadStatus(e.target.value as LoadStatus)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
                  >
                    <option value="normal">حمولة نظامية وآمنة</option>
                    <option value="overweight">حمولة زائدة</option>
                    <option value="erroneous_load">خلل في ترتيب/تثبيت الحمولة</option>
                    <option value="both">حمولة زائدة + خلل في التثبيت</option>
                  </select>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <h3 className="text-xs font-extrabold text-slate-900">رابعاً: تجهيزات الطوارئ والسلامة البيئية</h3>
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <input type="checkbox" checked={fireExtinguisherOk} onChange={(e) = id="field_41" name="field_41"> setFireExtinguisherOk(e.target.checked)} />
                  طفاية الحريق (صالحة ومثبتة)
                </label>
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <input type="checkbox" checked={firstAidKitOk} onChange={(e) = id="field_42" name="field_42"> setFirstAidKitOk(e.target.checked)} />
                  حقيبة الإسعافات الأولية
                </label>
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <input type="checkbox" checked={warningTriangleOk} onChange={(e) = id="field_43" name="field_43"> setWarningTriangleOk(e.target.checked)} />
                  مثلث الطوارئ العاكس
                </label>
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <input type="checkbox" checked={noFluidLeaksOk} onChange={(e) = id="field_44" name="field_44"> setNoFluidLeaksOk(e.target.checked)} />
                  عدم وجود تسريب سوائل / زيوت
                </label>
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <input type="checkbox" checked={exhaustEmissionsOk} onChange={(e) = id="field_45" name="field_45"> setExhaustEmissionsOk(e.target.checked)} />
                  سلامة انبعاثات العادم والبيئة
                </label>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-200 grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
              <div>
                <label className="block text-xs font-extrabold text-slate-900 mb-1">خامساً: النتيجة والقرار الفني</label>
                <select
                  value={roadWorthiness}
                  onChange={(e) = id="field_46" name="field_46"> setRoadWorthiness(e.target.value as RoadWorthiness)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold bg-white"
                >
                  <option value="fit">صالحة للاستخدام (Fit)</option>
                  <option value="conditional">صالحة بشروط (Conditional)</option>
                  <option value="unfit">غير صالحة - متوقفة (Unfit - Grounded)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">ملاحظات وإجراءات تصحيحية</label>
                <input
                  type="text"
                  value={correctiveNotes}
                  onChange={(e) = id="field_47" name="field_47"> setCorrectiveNotes(e.target.value)}
                  placeholder="أدخل الملاحظات أو الإجراء المطلوب..."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                />
              </div>

              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold bg-amber-600 text-white hover:bg-amber-700 transition"
              >
                <CheckCircle2 className="w-4 h-4" />
                حفظ بطاقة فحص المركبة
              </button>
            </div>
          </form>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold">
                <tr>
                  <th className="py-3 px-4">الرمز</th>
                  <th className="py-3 px-4">التاريخ</th>
                  <th className="py-3 px-4">رقم المركبة</th>
                  <th className="py-3 px-4">الفئة</th>
                  <th className="py-3 px-4">القسم / الموقع</th>
                  <th className="py-3 px-4">القرار الفني</th>
                  <th className="py-3 px-4">الملاحظات</th>
                  <th className="py-3 px-4">حذف</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {vehicles.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-500">
                      لا توجد بطاقات فحص مركبات مسجلة بعد.
                    </td>
                  </tr>
                ) : (
                  vehicles.map((v) => (
                    <tr key={v.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-mono text-xs font-bold">{v.referenceCode}</td>
                      <td className="py-3 px-4 text-xs">{v.inspectedAt}</td>
                      <td className="py-3 px-4 font-bold">{v.vehicleIdentifier}</td>
                      <td className="py-3 px-4 text-xs">{VEHICLE_CATEGORY_LABELS[v.vehicleCategory]}</td>
                      <td className="py-3 px-4 text-xs">{v.departmentName} - {v.zoneName}</td>
                      <td className="py-3 px-4">
                        <span className={`px-2.5 py-1 rounded-full text-xs font-bold border ${WORTHINESS_BADGES[v.roadWorthiness]}`}>
                          {WORTHINESS_LABELS[v.roadWorthiness]}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">{v.correctiveNotes || v.newDamageNotes || '-'}</td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => onSaveVehicles(vehicles.filter((item) => item.id !== v.id))}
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
      )}

      {sub === 'permits' && (
        <div className="space-y-6">
          <form onSubmit={handleAddPermit} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <PlusCircle className="w-5 h-5 text-slate-800" />
              إصدار تصريح عمل جديد (داخلي / خارجي)
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">نوع التصريح</label>
                <input
                  type="text"
                  value={permitType}
                  onChange={(e) = id="field_48" name="field_48"> setPermitType(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">الجهة المنفذة</label>
                <select
                  value={executorType}
                  onChange={(e) = id="field_49" name="field_49"> setExecutorType(e.target.value as 'internal' | 'external')}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="internal">فريق داخلي</option>
                  <option value="external">مقاول / جهة خارجية</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">* وصف الجهة المنفذة</label>
                <input
                  type="text"
                  required
                  value={executorName}
                  onChange={(e) = id="field_50" name="field_50"> setExecutorName(e.target.value)}
                  placeholder="مثال: فريق الصيانة الكهربائية / مقاول التكييف"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">القسم</label>
                <select
                  value={permitDept}
                  onChange={(e) = id="field_51" name="field_51"> setPermitDept(e.target.value)}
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
                  value={permitZone}
                  onChange={(e) = id="field_52" name="field_52"> setPermitZone(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  {zones.map((z) => (
                    <option key={z.id} value={z.name}>{z.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">شروط السلامة والوقاية</label>
                <input
                  type="text"
                  value={safetyPrecautions}
                  onChange={(e) = id="field_53" name="field_53"> setSafetyPrecautions(e.target.value)}
                  placeholder="طفاية حريق، عزل الطاقة، معدات وقاية..."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end">
              <button type="submit" className="px-5 py-2 rounded-xl text-sm font-bold bg-slate-900 text-white hover:bg-slate-800">
                حفظ تصريح العمل
              </button>
            </div>
          </form>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead className="bg-slate-50 border-b border-slate-200 font-bold text-slate-700">
                <tr>
                  <th className="py-3 px-4">الرمز</th>
                  <th className="py-3 px-4">التاريخ</th>
                  <th className="py-3 px-4">نوع التصريح</th>
                  <th className="py-3 px-4">الجهة المنفذة</th>
                  <th className="py-3 px-4">القسم / الموقع</th>
                  <th className="py-3 px-4">شروط السلامة</th>
                  <th className="py-3 px-4">حذف</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {permits.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-500">لا توجد تصاريح عمل مسجلة.</td>
                  </tr>
                ) : (
                  permits.map((p) => (
                    <tr key={p.id}>
                      <td className="py-3 px-4 font-mono text-xs font-bold">{p.referenceCode}</td>
                      <td className="py-3 px-4 text-xs">{p.createdAt}</td>
                      <td className="py-3 px-4 font-bold">{p.permitType}</td>
                      <td className="py-3 px-4 text-xs">{p.executorType === 'internal' ? 'داخلي: ' : 'خارجي: '}{p.executorName}</td>
                      <td className="py-3 px-4 text-xs">{p.departmentName} - {p.zoneName}</td>
                      <td className="py-3 px-4 text-xs text-slate-600">{p.safetyPrecautions || '-'}</td>
                      <td className="py-3 px-4">
                        <button type="button" onClick={() => onSavePermits(permits.filter((x) => x.id !== p.id))} className="p-1.5 text-slate-400 hover:text-rose-600">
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
      )}

      {sub === 'alarms' && (
        <div className="space-y-6">
          <form onSubmit={handleAddAlarm} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <BellRing className="w-5 h-5 text-rose-600" />
              سجل فحص لوحات الإنذار المبكر والنقاط المعنونة
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">* اسم اللوحة</label>
                <input
                  type="text"
                  required
                  value={panelName}
                  onChange={(e) = id="field_54" name="field_54"> setPanelName(e.target.value)}
                  placeholder="اللوحة الرئيسية / اللوحة الفرعية"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">تصنيف اللوحة</label>
                <select
                  value={isMainPanel ? 'main' : 'sub'}
                  onChange={(e) = id="field_55" name="field_55"> setIsMainPanel(e.target.value === 'main')}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="main">لوحة رئيسية</option>
                  <option value="sub">لوحة فرعية</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">رقم النقطة المعنونة (Point)</label>
                <input
                  type="text"
                  value={pointAddress}
                  onChange={(e) = id="field_56" name="field_56"> setPointAddress(e.target.value)}
                  placeholder="مثال: Z01-D014"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">رقم اللوب (Loop)</label>
                <input
                  type="text"
                  value={loopNumber}
                  onChange={(e) = id="field_57" name="field_57"> setLoopNumber(e.target.value)}
                  placeholder="Loop 1"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">التسمية / المنطقة المبرمجة على اللوحة</label>
                <input
                  type="text"
                  value={programmedLocation}
                  onChange={(e) = id="field_58" name="field_58"> setProgrammedLocation(e.target.value)}
                  placeholder="مثال: مستودع رقم 2 - المدخل الشرقي"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">حالة القراءة</label>
                <select
                  value={alarmStatus}
                  onChange={(e) = id="field_59" name="field_59"> setAlarmStatus(e.target.value as FireAlarmEntry['status'])}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="ok">سليمة (Normal / OK)</option>
                  <option value="needs_maintenance">تحتاج صيانة</option>
                  <option value="faulty">عطل / قراءة خطأ (Fault)</option>
                  <option value="out_of_service">خارج الخدمة</option>
                </select>
              </div>
              <div className="md:col-span-3">
                <label className="block text-xs font-bold text-slate-700 mb-1">نص القراءة / العطل الظاهر على شاشة اللوحة</label>
                <input
                  type="text"
                  value={issueDisplayed}
                  onChange={(e) = id="field_60" name="field_60"> setIssueDisplayed(e.target.value)}
                  placeholder="مثال: SYSTEM NORMAL أو TROUBLE LOOP 1 DETECTOR 14"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end">
              <button type="submit" className="px-5 py-2 rounded-xl text-sm font-bold bg-rose-600 text-white hover:bg-rose-700">
                حفظ قراءة لوحة الإنذار
              </button>
            </div>
          </form>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead className="bg-slate-50 border-b border-slate-200 font-bold text-slate-700">
                <tr>
                  <th className="py-3 px-4">الرمز</th>
                  <th className="py-3 px-4">التاريخ والوقت</th>
                  <th className="py-3 px-4">اللوحة</th>
                  <th className="py-3 px-4">النقطة / اللوب</th>
                  <th className="py-3 px-4">الموقع المبرمج</th>
                  <th className="py-3 px-4">القراءة الظاهرة</th>
                  <th className="py-3 px-4">حذف</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {alarms.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-500">لا توجد قراءات مسجلة للوحات الإنذار.</td>
                  </tr>
                ) : (
                  alarms.map((a) => (
                    <tr key={a.id}>
                      <td className="py-3 px-4 font-mono text-xs font-bold">{a.referenceCode}</td>
                      <td className="py-3 px-4 text-xs">{a.createdAt} ({a.panelReadTime})</td>
                      <td className="py-3 px-4 font-bold">{a.panelName}</td>
                      <td className="py-3 px-4 text-xs">{a.pointAddress || '-'} / {a.loopNumber || '-'}</td>
                      <td className="py-3 px-4 text-xs">{a.programmedLocation || '-'}</td>
                      <td className="py-3 px-4 text-xs text-slate-700">{a.issueDisplayed || 'System Normal'}</td>
                      <td className="py-3 px-4">
                        <button type="button" onClick={() => onSaveAlarms(alarms.filter((x) => x.id !== a.id))} className="p-1.5 text-slate-400 hover:text-rose-600">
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
      )}

      {sub === 'water_extinguishers' && (
        <WaterAndHandheldFireModule departments={departments} zones={zones} />
      )}
    </div>
  );
}
