'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BellRing,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  FileDown,
  FileText,
  Flame,
  PlusCircle,
  QrCode,
  Trash2,
  Truck,
  Upload,
  X,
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
  autoOpenQr?: boolean;
  qrOpenNonce?: number;
  onConsumeAutoOpenQr?: () => void;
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

const ALARM_STATUS_LABELS: Record<FireAlarmEntry['status'], string> = {
  ok: 'سليمة (Normal / OK)',
  needs_maintenance: 'تحتاج صيانة',
  faulty: 'عطل / قراءة خطأ (Fault)',
  out_of_service: 'خارج الخدمة',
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
  autoOpenQr = false,
  qrOpenNonce = 0,
  onConsumeAutoOpenQr,
}: PermitsEquipmentTabProps) {
  const [sub, setSub] = useState<SubSection>('vehicles');
  const [quickNotice, setQuickNotice] = useState<string>('');

  // QR Scanner state
  const [qrModalOpen, setQrModalOpen] = useState<boolean>(false);
  const [qrInput, setQrInput] = useState<string>('');
  const [qrFeedback, setQrFeedback] = useState<string>('');
  const [cameraActive, setCameraActive] = useState<boolean>(false);
  const [cameras, setCameras] = useState<Array<{ deviceId: string; label: string }>>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>('');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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

  const stopQrCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  const startQrCamera = useCallback(async (explicitDeviceId?: string) => {
    setQrFeedback('');
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setQrFeedback('الكاميرا غير مدعومة في هذا المتصفح؛ ارفع صورة QR أو استخدم الإدخال اليدوي.');
      return;
    }
    try {
      stopQrCamera();
      const virtualPattern = /(virtual|phone\s*link|link\s*to\s*windows|obs|snap|manycam|tecno)/i;
      const storageKey = 'msp_preferred_qr_camera_id';

      let stream = await navigator.mediaDevices.getUserMedia({
        video: explicitDeviceId
          ? { deviceId: { exact: explicitDeviceId } }
          : { facingMode: { ideal: 'environment' } },
        audio: false,
      });

      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoDevices = devices
        .filter((d) => d.kind === 'videoinput')
        .map((d, idx) => ({
          deviceId: d.deviceId,
          label: d.label || `كاميرا ${idx + 1}`,
        }));
      setCameras(videoDevices);

      const savedId = typeof window !== 'undefined' ? window.localStorage.getItem(storageKey) : null;
      const preferredPhysical = videoDevices.find((d) => !virtualPattern.test(d.label));
      const chosenId =
        explicitDeviceId ||
        (savedId && videoDevices.some((d) => d.deviceId === savedId) ? savedId : '') ||
        preferredPhysical?.deviceId ||
        videoDevices[0]?.deviceId ||
        '';

      if (chosenId && !explicitDeviceId) {
        const activeTrackId = stream.getVideoTracks()[0]?.getSettings()?.deviceId;
        if (activeTrackId && activeTrackId !== chosenId) {
          stream.getTracks().forEach((t) => t.stop());
          stream = await navigator.mediaDevices.getUserMedia({
            video: { deviceId: { exact: chosenId } },
            audio: false,
          });
        }
      }

      streamRef.current = stream;
      if (chosenId) {
        setSelectedCameraId(chosenId);
        if (typeof window !== 'undefined') {
          window.localStorage.setItem(storageKey, chosenId);
        }
      }

      setCameraActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
    } catch {
      setCameraActive(false);
      setQrFeedback(
        'تعذر تشغيل الكاميرا (قد تكون كاميرا الهاتف الافتراضية غير متصلة). بدّل الكاميرا أو ارفع صورة QR أو أدخل الرمز يدوياً.'
      );
    }
  }, [stopQrCamera]);

  useEffect(() => {
    if (!qrModalOpen) {
      stopQrCamera();
    }
    return () => stopQrCamera();
  }, [qrModalOpen, stopQrCamera]);

  const openQrScanner = useCallback(() => {
    setSub('vehicles');
    setQrFeedback('');
    setQrModalOpen(true);
    setQuickNotice('وضع مسح QR نشط: أدخل الرمز أو شغّل الكاميرا.');
  }, []);

  const lastQrNonceRef = useRef<number>(qrOpenNonce ?? 0);
  useEffect(() => {
    const currentNonce = qrOpenNonce ?? 0;
    if (currentNonce > 0 && currentNonce !== lastQrNonceRef.current) {
      lastQrNonceRef.current = currentNonce;
      openQrScanner();
    }
  }, [qrOpenNonce, openQrScanner]);

  useEffect(() => {
    if (!autoOpenQr) return;
    openQrScanner();
    onConsumeAutoOpenQr?.();
  }, [autoOpenQr, onConsumeAutoOpenQr, openQrScanner]);

  const applyQrCodeRef = useRef<(code: string) => void>(() => {});

  const handleQrImageUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setQrFeedback('');
    const Detector = (
      window as unknown as {
        BarcodeDetector?: new (opts: { formats: string[] }) => {
          detect: (src: ImageBitmap) => Promise<Array<{ rawValue?: string }>>;
        };
      }
    ).BarcodeDetector;
    if (typeof Detector === 'function') {
      try {
        const bitmap = await createImageBitmap(file);
        const detector = new Detector({ formats: ['qr_code'] });
        const results = await detector.detect(bitmap);
        const code = results?.[0]?.rawValue?.trim();
        if (code) {
          setQrInput(code);
          applyQrCodeRef.current(code);
          return;
        }
        setQrFeedback('لم يتم العثور على رمز QR واضح في الصورة؛ أدخل الرمز يدوياً.');
        return;
      } catch {
        // Fallback below
      }
    }
    setQrFeedback('قراءة الصور تلقائياً غير مدعومة في هذا المتصفح؛ يرجى إدخال الرمز يدوياً.');
  }, []);

  const handleApplyQrCode = useCallback(
    (rawCode: string) => {
      const code = rawCode.trim();
      if (!code) return;

      const matchedVehicle = vehicles.find(
        (v) =>
          v.vehicleIdentifier.toLowerCase() === code.toLowerCase() ||
          v.referenceCode.toLowerCase() === code.toLowerCase()
      );

      if (matchedVehicle) {
        setSub('vehicles');
        setVehId(matchedVehicle.vehicleIdentifier);
        setQuickNotice(`تم تحديد المركبة عبر QR: ${matchedVehicle.vehicleIdentifier}`);
        setQrModalOpen(false);
        return;
      }

      const matchedPermit = permits.find(
        (p) => p.referenceCode.toLowerCase() === code.toLowerCase()
      );

      if (matchedPermit) {
        setSub('permits');
        setQuickNotice(`تم فتح تصريح العمل عبر QR: ${matchedPermit.referenceCode}`);
        setQrModalOpen(false);
        return;
      }

      const matchedAlarm = alarms.find(
        (a) =>
          a.referenceCode.toLowerCase() === code.toLowerCase() ||
          (a.pointAddress && a.pointAddress.toLowerCase() === code.toLowerCase())
      );
      if (matchedAlarm) {
        setSub('alarms');
        setQuickNotice(`تم فتح نقطة الإنذار عبر QR: ${matchedAlarm.referenceCode}`);
        setQrModalOpen(false);
        return;
      }

      setSub('vehicles');
      setVehId(sanitizeText(code));
      setQuickNotice(`تم تعبئة رمز QR (${code}) في نموذج فحص المركبة.`);
      setQrModalOpen(false);
    },
    [alarms, permits, vehicles]
  );

  useEffect(() => {
    applyQrCodeRef.current = handleApplyQrCode;
  }, [handleApplyQrCode]);

  useEffect(() => {
    const onSectionEvent = (event: Event) => {
      const section = (event as CustomEvent<{ section?: string }>).detail?.section;
      if (section === 'alarms') {
        setSub('alarms');
        setQuickNotice('تم الانتقال إلى سجل لوحات الإنذار المبكر.');
      } else if (section === 'vehicles') {
        setSub('vehicles');
        setQuickNotice('تم الانتقال إلى فحص المركبات والمعدات.');
      } else if (section === 'permits') {
        setSub('permits');
        setQuickNotice('تم الانتقال إلى تصاريح العمل.');
      } else if (section === 'water_extinguishers') {
        setSub('water_extinguishers');
        setQuickNotice('تم الانتقال إلى النظام المائي والمرشات والطفايات.');
      }
    };

    const onQrEvent = () => {
      openQrScanner();
    };

    const onQuickAddEvent = (event: Event) => {
      const type = (event as CustomEvent<{ type?: string }>).detail?.type;
      if (type === 'permit') {
        setSub('permits');
        setQuickNotice('جاهز لإصدار تصريح عمل جديد.');
      }
    };

    window.addEventListener('safety-quick-section', onSectionEvent as EventListener);
    window.addEventListener('safety-quick-qr', onQrEvent as EventListener);
    window.addEventListener('safety-quick-add', onQuickAddEvent as EventListener);

    return () => {
      window.removeEventListener('safety-quick-section', onSectionEvent as EventListener);
      window.removeEventListener('safety-quick-qr', onQrEvent as EventListener);
      window.removeEventListener('safety-quick-add', onQuickAddEvent as EventListener);
    };
  }, [openQrScanner]);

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
      [
        'الرمز',
        'التاريخ',
        'رقم المركبة',
        'الفئة',
        'القسم / الموقع',
        'القرار الفني',
        'ملاحظات وإجراءات تصحيحية',
      ],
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
    <div className="msp-page-shell space-y-6">
      {quickNotice && (
        <div className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-[16px] font-bold text-amber-900">
          <span>{quickNotice}</span>
          <button
            type="button"
            onClick={() => setQuickNotice('')}
            className="text-amber-700 hover:text-amber-950"
          >
            ✕
          </button>
        </div>
      )}

      {qrModalOpen && (
        <div className="space-y-5 rounded-2xl border border-amber-300 bg-white p-4 shadow-md">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3 text-[16px] font-extrabold text-slate-900">
              <QrCode className="h-4 w-4 text-amber-600" />
              <span>مسح رمز QR (مركبة / تصريح / إنذار)</span>
            </div>
            <button
              type="button"
              onClick={() => setQrModalOpen(false)}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[16px] font-bold text-slate-600 hover:bg-slate-100"
            >
              <X className="h-4 w-4" />
              إغلاق
            </button>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              type="text"
              value={qrInput}
              onChange={(e) => setQrInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleApplyQrCode(qrInput);
                }
              }}
              placeholder="أدخل رمز QR أو رقم اللوحة (مثال: VEH-101 أو 60-12345)"
              className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-[16px]"
            />
            <button
              type="button"
              onClick={() => handleApplyQrCode(qrInput)}
              className="rounded-xl bg-amber-600 px-4 py-2 text-[16px] font-bold text-white hover:bg-amber-700"
            >
              تطبيق الرمز
            </button>
            <button
              type="button"
              onClick={() =>
                cameraActive ? stopQrCamera() : void startQrCamera(selectedCameraId || undefined)
              }
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-[16px] font-bold text-white hover:bg-slate-800"
            >
              <Camera className="h-4 w-4" />
              {cameraActive ? 'إيقاف الكاميرا' : 'تشغيل الكاميرا'}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => void handleQrImageUpload(e)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-[16px] font-bold text-slate-700 hover:bg-slate-50"
            >
              <Upload className="h-4 w-4" />
              رفع صورة QR
            </button>
          </div>

          {cameras.length > 0 && (
            <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center">
              <label className="text-[16px] font-bold text-slate-700">الكاميرا المختارة:</label>
              <select
                value={selectedCameraId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedCameraId(id);
                  if (cameraActive) {
                    void startQrCamera(id);
                  }
                }}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-[16px] font-medium text-slate-800"
              >
                {cameras.map((cam) => (
                  <option key={cam.deviceId} value={cam.deviceId}>
                    {cam.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          <video
            ref={videoRef}
            playsInline
            muted
            className={`max-h-56 w-full rounded-xl bg-slate-950 object-cover ${
              cameraActive ? 'block' : 'hidden'
            }`}
          />

          {qrFeedback && <p className="text-[16px] font-semibold text-amber-800">{qrFeedback}</p>}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
        <button
          type="button"
          onClick={() => setSub('vehicles')}
          className={`inline-flex items-center gap-3 rounded-xl px-4 py-2 text-[16px] font-bold transition sm:text-[16px] ${
            sub === 'vehicles' ? 'bg-amber-600 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Truck className="h-4 w-4" />
          فحص وتفتيش المركبات والآليات ({vehicles.length})
        </button>

        <button
          type="button"
          onClick={() => setSub('permits')}
          className={`inline-flex items-center gap-3 rounded-xl px-4 py-2 text-[16px] font-bold transition sm:text-[16px] ${
            sub === 'permits' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <ClipboardCheck className="h-4 w-4" />
          تصاريح العمل ({permits.length})
        </button>

        <button
          type="button"
          onClick={() => setSub('alarms')}
          className={`inline-flex items-center gap-3 rounded-xl px-4 py-2 text-[16px] font-bold transition sm:text-[16px] ${
            sub === 'alarms' ? 'bg-rose-600 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <BellRing className="h-4 w-4" />
          أجهزة الإنذار والإطفاء ({alarms.length})
        </button>

        <button
          type="button"
          onClick={() => setSub('water_extinguishers')}
          className={`inline-flex items-center gap-3 rounded-xl px-4 py-2 text-[16px] font-bold transition sm:text-[16px] ${
            sub === 'water_extinguishers'
              ? 'bg-emerald-700 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Flame className="h-4 w-4" />
          النظام المائي والمرشات والطفايات
        </button>

        <button
          type="button"
          onClick={openQrScanner}
          className="ms-auto inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-[16px] font-bold text-amber-900 hover:bg-amber-100"
        >
          <QrCode className="h-4 w-4" />
          مسح QR
        </button>
      </div>

      {sub === 'vehicles' && (
        <div className="space-y-6">
          <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">
                نموذج فحص وتفتيش سلامة المركبات والآليات
              </h2>
              <p className="mt-0.5 text-[16px] text-slate-500">
                فحص شامل للهيكل، السلامة المرورية، الإطارات والحمولة، تجهيزات الطوارئ، والقرار الفني
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={exportVehiclesCsv}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-[16px] font-bold text-white hover:bg-emerald-700"
              >
                <FileDown className="h-4 w-4" />
                تصدير CSV
              </button>
              <button
                type="button"
                onClick={exportVehiclesPdf}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 px-3.5 py-2 text-[16px] font-bold text-white hover:bg-slate-900"
              >
                <FileText className="h-4 w-4" />
                طباعة النموذج / PDF
              </button>
            </div>
          </div>

          <form
            onSubmit={handleAddVehicle}
            className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <label className="mb-1 block text-[16px] font-bold text-slate-700">* رقم المركبة / اللوحة</label>
                <input
                  type="text"
                  required
                  value={vehId}
                  onChange={(e) => setVehId(e.target.value)}
                  placeholder="مثال: 60-12345"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-[16px]"
                />
              </div>

              <div>
                <label className="mb-1 block text-[16px] font-bold text-slate-700">فئة المركبة</label>
                <select
                  value={vehCat}
                  onChange={(e) => setVehCat(e.target.value as VehicleCategory)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-[16px]"
                >
                  <option value="freight_distribution">نقل وتوزيع</option>
                  <option value="service">خدمة</option>
                  <option value="administrative">إدارية</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[16px] font-bold text-slate-700">قراءة العداد (كم)</label>
                <input
                  type="text"
                  value={odometerKm}
                  onChange={(e) => setOdometerKm(e.target.value)}
                  placeholder="مثال: 142500"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-[16px]"
                />
              </div>

              <div>
                <label className="mb-1 block text-[16px] font-bold text-slate-700">القسم</label>
                <select
                  value={vehDept}
                  onChange={(e) => setVehDept(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-[16px]"
                >
                  {departments.map((d) => (
                    <option key={d.id} value={d.name}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[16px] font-bold text-slate-700">موقع الفحص</label>
                <select
                  value={vehZone}
                  onChange={(e) => setVehZone(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-[16px]"
                >
                  {zones.map((z) => (
                    <option key={z.id} value={z.name}>
                      {z.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[16px] font-bold text-slate-700">رمز المفتش (بدون أسماء)</label>
                <input
                  type="text"
                  value={inspectorCode}
                  onChange={(e) => setInspectorCode(e.target.value)}
                  placeholder="INSP-01"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-[16px]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-2 md:grid-cols-2">
              <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <h3 className="text-[16px] font-extrabold text-slate-900">أولاً: الهيكل الخارجي والسلامة العامة</h3>
                <label className="flex items-center gap-3 text-[16px] font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={exteriorBodyOk}
                    onChange={(e) => setExteriorBodyOk(e.target.checked)}
                  />
                  سلامة الهيكل الخارجي وخلوه من الضربات الجديدة
                </label>
                <label className="flex items-center gap-3 text-[16px] font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={lightingIndicatorsOk}
                    onChange={(e) => setLightingIndicatorsOk(e.target.checked)}
                  />
                  الإنارة والمؤشرات (الغمازات والفرامل)
                </label>
                <label className="flex items-center gap-3 text-[16px] font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={glassMirrorsOk}
                    onChange={(e) => setGlassMirrorsOk(e.target.checked)}
                  />
                  الزجاج الأمامي والمرايا الجانبية
                </label>
                <label className="flex items-center gap-3 text-[16px] font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={wipersWasherOk}
                    onChange={(e) => setWipersWasherOk(e.target.checked)}
                  />
                  المساحات ورشاش الماء
                </label>
                <input
                  type="text"
                  value={newDamageNotes}
                  onChange={(e) => setNewDamageNotes(e.target.value)}
                  placeholder="توثيق أي أضرار أو ضربات جديدة في الهيكل..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-[16px]"
                />
              </div>

              <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <h3 className="text-[16px] font-extrabold text-slate-900">ثانياً: السلامة المرورية وأجهزة التنبيه</h3>
                <label className="flex items-center gap-3 text-[16px] font-semibold text-slate-700">
                  <input type="checkbox" checked={hornOk} onChange={(e) => setHornOk(e.target.checked)} />
                  منبه الصوت (بوق المركبة)
                </label>
                <label className="flex items-center gap-3 text-[16px] font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={serviceHandBrakeOk}
                    onChange={(e) => setServiceHandBrakeOk(e.target.checked)}
                  />
                  فرامل الخدمة وفرامل اليد
                </label>
                <label className="flex items-center gap-3 text-[16px] font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={seatbeltsAirbagsOk}
                    onChange={(e) => setSeatbeltsAirbagsOk(e.target.checked)}
                  />
                  أحزمة الأمان والوسائد الهوائية
                </label>
                <label className="flex items-center gap-3 text-[16px] font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={reverseAlarmOk}
                    onChange={(e) => setReverseAlarmOk(e.target.checked)}
                  />
                  منبه التراجع الخلفي
                </label>
              </div>

              <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <h3 className="text-[16px] font-extrabold text-slate-900">ثالثاً: الإطارات والحمولة</h3>
                <label className="flex items-center gap-3 text-[16px] font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={tiresPressureOk}
                    onChange={(e) => setTiresPressureOk(e.target.checked)}
                  />
                  حالة وضغط الإطارات
                </label>
                <label className="flex items-center gap-3 text-[16px] font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={spareTireOk}
                    onChange={(e) => setSpareTireOk(e.target.checked)}
                  />
                  الإطار الاحتياطي (سبير)
                </label>
                <label className="flex items-center gap-3 text-[16px] font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={tireRepairKitOk}
                    onChange={(e) => setTireRepairKitOk(e.target.checked)}
                  />
                  عُدّة تغيير الإطارات والبنشر
                </label>
                <div>
                  <label className="mb-1 block text-[16px] font-bold text-slate-700">حالة الحمولة</label>
                  <select
                    value={loadStatus}
                    onChange={(e) => setLoadStatus(e.target.value as LoadStatus)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[16px]"
                  >
                    <option value="normal">حمولة نظامية وآمنة</option>
                    <option value="overweight">حمولة زائدة</option>
                    <option value="erroneous_load">خلل في ترتيب/تثبيت الحمولة</option>
                    <option value="both">حمولة زائدة + خلل في التثبيت</option>
                  </select>
                </div>
                <input
                  type="text"
                  value={loadNotes}
                  onChange={(e) => setLoadNotes(e.target.value)}
                  placeholder="ملاحظات إضافية حول الحمولة أو التثبيت..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-[16px]"
                />
              </div>

              <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <h3 className="text-[16px] font-extrabold text-slate-900">رابعاً: تجهيزات الطوارئ والسلامة البيئية</h3>
                <label className="flex items-center gap-3 text-[16px] font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={fireExtinguisherOk}
                    onChange={(e) => setFireExtinguisherOk(e.target.checked)}
                  />
                  طفاية الحريق (صالحة ومثبتة)
                </label>
                <label className="flex items-center gap-3 text-[16px] font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={firstAidKitOk}
                    onChange={(e) => setFirstAidKitOk(e.target.checked)}
                  />
                  حقيبة الإسعافات الأولية
                </label>
                <label className="flex items-center gap-3 text-[16px] font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={warningTriangleOk}
                    onChange={(e) => setWarningTriangleOk(e.target.checked)}
                  />
                  مثلث الطوارئ العاكس
                </label>
                <label className="flex items-center gap-3 text-[16px] font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={noFluidLeaksOk}
                    onChange={(e) => setNoFluidLeaksOk(e.target.checked)}
                  />
                  عدم وجود تسريب سوائل / زيوت
                </label>
                <label className="flex items-center gap-3 text-[16px] font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={exhaustEmissionsOk}
                    onChange={(e) => setExhaustEmissionsOk(e.target.checked)}
                  />
                  سلامة انبعاثات العادم والبيئة
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 items-end gap-4 rounded-xl border border-amber-200 bg-amber-50/60 p-4 md:grid-cols-3">
              <div>
                <label className="mb-1 block text-[16px] font-extrabold text-slate-900">
                  خامساً: النتيجة والقرار الفني
                </label>
                <select
                  value={roadWorthiness}
                  onChange={(e) => setRoadWorthiness(e.target.value as RoadWorthiness)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-[16px] font-bold"
                >
                  <option value="fit">صالحة للاستخدام (Fit)</option>
                  <option value="conditional">صالحة بشروط (Conditional)</option>
                  <option value="unfit">غير صالحة - متوقفة (Unfit - Grounded)</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[16px] font-bold text-slate-700">ملاحظات وإجراءات تصحيحية</label>
                <input
                  type="text"
                  value={correctiveNotes}
                  onChange={(e) => setCorrectiveNotes(e.target.value)}
                  placeholder="أدخل الملاحظات أو الإجراء المطلوب..."
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-[16px]"
                />
              </div>

              <button
                type="submit"
                className="inline-flex items-center justify-center gap-3 rounded-xl bg-amber-600 px-5 py-2.5 text-[16px] font-bold text-white transition hover:bg-amber-700"
              >
                <CheckCircle2 className="h-4 w-4" />
                حفظ بطاقة فحص المركبة
              </button>
            </div>
          </form>

          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full text-right text-[16px]">
              <thead className="border-b border-slate-200 bg-slate-50 font-bold text-slate-700">
                <tr>
                  <th className="px-4 py-3">الرمز</th>
                  <th className="px-4 py-3">التاريخ</th>
                  <th className="px-4 py-3">رقم المركبة</th>
                  <th className="px-4 py-3">الفئة</th>
                  <th className="px-4 py-3">القسم / الموقع</th>
                  <th className="px-4 py-3">القرار الفني</th>
                  <th className="px-4 py-3">الملاحظات</th>
                  <th className="px-4 py-3">حذف</th>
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
                      <td className="px-4 py-3 font-mono text-[16px] font-bold">{v.referenceCode}</td>
                      <td className="px-4 py-3 text-[16px]">{v.inspectedAt}</td>
                      <td className="px-4 py-3 font-bold">{v.vehicleIdentifier}</td>
                      <td className="px-4 py-3 text-[16px]">{VEHICLE_CATEGORY_LABELS[v.vehicleCategory]}</td>
                      <td className="px-4 py-3 text-[16px]">
                        {v.departmentName} - {v.zoneName}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full border px-2.5 py-1 text-[16px] font-bold ${WORTHINESS_BADGES[v.roadWorthiness]}`}
                        >
                          {WORTHINESS_LABELS[v.roadWorthiness]}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-[16px] text-slate-600">
                        {v.correctiveNotes || v.newDamageNotes || '-'}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => onSaveVehicles(vehicles.filter((item) => item.id !== v.id))}
                          className="p-1.5 text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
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
          <form
            onSubmit={handleAddPermit}
            className="space-y-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <h3 className="flex items-center gap-3 text-base font-extrabold text-slate-900">
              <PlusCircle className="h-5 w-5 text-slate-800" />
              إصدار تصريح عمل جديد (داخلي / خارجي)
            </h3>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <label className="mb-1 block text-[16px] font-bold text-slate-700">نوع التصريح</label>
                <input
                  type="text"
                  value={permitType}
                  onChange={(e) => setPermitType(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-[16px]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[16px] font-bold text-slate-700">الجهة المنفذة</label>
                <select
                  value={executorType}
                  onChange={(e) => setExecutorType(e.target.value as 'internal' | 'external')}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-[16px]"
                >
                  <option value="internal">فريق داخلي</option>
                  <option value="external">مقاول / جهة خارجية</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[16px] font-bold text-slate-700">* وصف الجهة المنفذة</label>
                <input
                  type="text"
                  required
                  value={executorName}
                  onChange={(e) => setExecutorName(e.target.value)}
                  placeholder="مثال: فريق الصيانة الكهربائية / مقاول التكييف"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-[16px]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[16px] font-bold text-slate-700">القسم</label>
                <select
                  value={permitDept}
                  onChange={(e) => setPermitDept(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-[16px]"
                >
                  {departments.map((d) => (
                    <option key={d.id} value={d.name}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[16px] font-bold text-slate-700">الموقع</label>
                <select
                  value={permitZone}
                  onChange={(e) => setPermitZone(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-[16px]"
                >
                  {zones.map((z) => (
                    <option key={z.id} value={z.name}>
                      {z.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[16px] font-bold text-slate-700">المخاطر المحددة</label>
                <input
                  type="text"
                  value={hazardsIdentified}
                  onChange={(e) => setHazardsIdentified(e.target.value)}
                  placeholder="شرر لحام، ارتفاع، كهرباء..."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-[16px]"
                />
              </div>
              <div className="md:col-span-3">
                <label className="mb-1 block text-[16px] font-bold text-slate-700">شروط السلامة والوقاية</label>
                <input
                  type="text"
                  value={safetyPrecautions}
                  onChange={(e) => setSafetyPrecautions(e.target.value)}
                  placeholder="طفاية حريق، عزل الطاقة، معدات وقاية..."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-[16px]"
                />
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                className="rounded-xl bg-slate-900 px-5 py-2 text-[16px] font-bold text-white hover:bg-slate-800"
              >
                حفظ تصريح العمل
              </button>
            </div>
          </form>

          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full text-right text-[16px]">
              <thead className="border-b border-slate-200 bg-slate-50 font-bold text-slate-700">
                <tr>
                  <th className="px-4 py-3">الرمز</th>
                  <th className="px-4 py-3">التاريخ</th>
                  <th className="px-4 py-3">نوع التصريح</th>
                  <th className="px-4 py-3">الجهة المنفذة</th>
                  <th className="px-4 py-3">القسم / الموقع</th>
                  <th className="px-4 py-3">شروط السلامة</th>
                  <th className="px-4 py-3">حذف</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {permits.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-500">
                      لا توجد تصاريح عمل مسجلة.
                    </td>
                  </tr>
                ) : (
                  permits.map((p) => (
                    <tr key={p.id}>
                      <td className="px-4 py-3 font-mono text-[16px] font-bold">{p.referenceCode}</td>
                      <td className="px-4 py-3 text-[16px]">{p.createdAt}</td>
                      <td className="px-4 py-3 font-bold">{p.permitType}</td>
                      <td className="px-4 py-3 text-[16px]">
                        {p.executorType === 'internal' ? 'داخلي: ' : 'خارجي: '}
                        {p.executorName}
                      </td>
                      <td className="px-4 py-3 text-[16px]">
                        {p.departmentName} - {p.zoneName}
                      </td>
                      <td className="px-4 py-3 text-[16px] text-slate-600">{p.safetyPrecautions || '-'}</td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => onSavePermits(permits.filter((x) => x.id !== p.id))}
                          className="p-1.5 text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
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
          <form
            onSubmit={handleAddAlarm}
            className="space-y-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <h3 className="flex items-center gap-3 text-base font-extrabold text-slate-900">
              <BellRing className="h-5 w-5 text-rose-600" />
              سجل فحص لوحات الإنذار والطفايات
            </h3>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <label className="mb-1 block text-[16px] font-bold text-slate-700">* اسم اللوحة</label>
                <input
                  type="text"
                  required
                  value={panelName}
                  onChange={(e) => setPanelName(e.target.value)}
                  placeholder="اللوحة الرئيسية / اللوحة الفرعية"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-[16px]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[16px] font-bold text-slate-700">تصنيف اللوحة</label>
                <select
                  value={isMainPanel ? 'main' : 'sub'}
                  onChange={(e) => setIsMainPanel(e.target.value === 'main')}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-[16px]"
                >
                  <option value="main">لوحة رئيسية</option>
                  <option value="sub">لوحة فرعية</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[16px] font-bold text-slate-700">رقم النقطة المعنونة (Point)</label>
                <input
                  type="text"
                  value={pointAddress}
                  onChange={(e) => setPointAddress(e.target.value)}
                  placeholder="مثال: Z01-D014"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-[16px]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[16px] font-bold text-slate-700">رقم اللوب (Loop)</label>
                <input
                  type="text"
                  value={loopNumber}
                  onChange={(e) => setLoopNumber(e.target.value)}
                  placeholder="Loop 1"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-[16px]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[16px] font-bold text-slate-700">
                  التسمية / المنطقة المبرمجة على اللوحة
                </label>
                <input
                  type="text"
                  value={programmedLocation}
                  onChange={(e) => setProgrammedLocation(e.target.value)}
                  placeholder="مثال: مستودع رقم 2 - المدخل الشرقي"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-[16px]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[16px] font-bold text-slate-700">حالة القراءة</label>
                <select
                  value={alarmStatus}
                  onChange={(e) => setAlarmStatus(e.target.value as FireAlarmEntry['status'])}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-[16px]"
                >
                  <option value="ok">سليمة (Normal / OK)</option>
                  <option value="needs_maintenance">تحتاج صيانة</option>
                  <option value="faulty">عطل / قراءة خطأ (Fault)</option>
                  <option value="out_of_service">خارج الخدمة</option>
                </select>
              </div>
              <div className="md:col-span-3">
                <label className="mb-1 block text-[16px] font-bold text-slate-700">
                  نص القراءة / العطل الظاهر على شاشة اللوحة
                </label>
                <input
                  type="text"
                  value={issueDisplayed}
                  onChange={(e) => setIssueDisplayed(e.target.value)}
                  placeholder="مثال: SYSTEM NORMAL أو TROUBLE LOOP 1 DETECTOR 14"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-[16px]"
                />
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                className="rounded-xl bg-rose-600 px-5 py-2 text-[16px] font-bold text-white hover:bg-rose-700"
              >
                حفظ قراءة لوحة الإنذار
              </button>
            </div>
          </form>

          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full text-right text-[16px]">
              <thead className="border-b border-slate-200 bg-slate-50 font-bold text-slate-700">
                <tr>
                  <th className="px-4 py-3">الرمز</th>
                  <th className="px-4 py-3">اللوحة</th>
                  <th className="px-4 py-3">النقطة / اللوب</th>
                  <th className="px-4 py-3">الموقع المبرمج</th>
                  <th className="px-4 py-3">القراءة / العطل</th>
                  <th className="px-4 py-3">الحالة</th>
                  <th className="px-4 py-3">حذف</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {alarms.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-500">
                      لا توجد قراءات مسجلة للوحات الإنذار بعد.
                    </td>
                  </tr>
                ) : (
                  alarms.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono text-[16px] font-bold">{a.referenceCode}</td>
                      <td className="px-4 py-3 text-[16px] font-bold">
                        {a.panelName} ({a.isMainPanel ? 'رئيسية' : 'فرعية'})
                      </td>
                      <td className="px-4 py-3 font-mono text-[16px]">
                        {a.pointAddress || '-'} / {a.loopNumber || '-'}
                      </td>
                      <td className="px-4 py-3 text-[16px]">{a.programmedLocation || '-'}</td>
                      <td className="px-4 py-3 text-[16px] text-slate-600">{a.issueDisplayed || '-'}</td>
                      <td className="px-4 py-3 text-[16px] font-bold">{ALARM_STATUS_LABELS[a.status]}</td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => onSaveAlarms(alarms.filter((x) => x.id !== a.id))}
                          className="p-1.5 text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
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
        <div id="water-fire-report" className="space-y-6">
          <div className="print-only-header hidden text-right">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  تقرير النظام المائي والمرشات والطفايات
                </h2>
                <p className="text-[16px] text-slate-600">
                  الشركة التجارية للمواد الأساسية - مجموعة شعبان (القسطل)
                </p>
              </div>
              <div className="text-[16px] text-slate-600">
                {new Date().toLocaleDateString('ar-JO')}
              </div>
            </div>
          </div>
          <WaterAndHandheldFireModule departments={departments} zones={zones} />
        </div>
      )}
    </div>
  );
}
