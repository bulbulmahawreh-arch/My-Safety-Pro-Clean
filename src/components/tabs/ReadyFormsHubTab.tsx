'use client';

import React, { useEffect, useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  Building2,
  Download,
  Factory,
  FileSpreadsheet,
  FolderUp,
  HardHat,
  Layers,
  ShieldCheck,
  Sprout,
  Trash2,
} from 'lucide-react';

export type WorkSectorKey =
  | 'all'
  | 'construction'
  | 'office'
  | 'agriculture'
  | 'industrial';

interface SectorProfile {
  key: WorkSectorKey;
  label: string;
  shortDesc: string;
  defaultCategory: string;
  focusHazards: string;
  focusControls: string;
  focusPpe: string;
}

interface OfficialTemplate {
  id: string;
  code: string;
  title: string;
  category: string;
  sectors: Exclude<WorkSectorKey, 'all'>[];
  fileTypeLabel: string;
  description: string;
  publicUrl?: string;
  downloadName: string;
  fallbackHeaders?: string[];
  fallbackRows?: (string | number)[][];
}

interface AttachedUserTemplate {
  id: string;
  cleanTitle: string;
  category: string;
  sectorKey: WorkSectorKey;
  cleanNotes: string;
  originalFileName: string;
  uploadedAt: string;
  dataUrl: string;
}

interface ReadyFormsHubTabProps {
  externalSector?: WorkSectorKey;
}

const STORAGE_USER_TEMPLATES_KEY = 'my_safety_pro_clean_user_templates_v2';
const STORAGE_ACTIVE_SECTOR_KEY = 'my_safety_pro_active_sector_v1';

const SECTOR_PROFILES: SectorProfile[] = [
  {
    key: 'all',
    label: 'جميع القطاعات',
    shortDesc: 'عرض شامل لجميع النماذج والمهام عبر كافة القطاعات التشغيلية.',
    defaultCategory: 'نماذج عامة',
    focusHazards: 'مخاطر تشغيلية متنوعة، طوارئ، إخلاء، وفحوصات دورية',
    focusControls: 'تحديد المخاطر حسب موقع العمل، تطبيق إجراءات السلامة، وتوثيق المتابعة',
    focusPpe: 'تُحدّد حسب طبيعة المهمة والخطر الفعلي في الموقع',
  },
  {
    key: 'construction',
    label: 'القطاع الإنشائي',
    shortDesc: 'مواقع البناء والإنشاءات، السقالات والرافعات، الحفريات، والأعمال الخطرة.',
    defaultCategory: 'السلامة الإنشائية',
    focusHazards: 'السقوط من ارتفاع، انهيار الحفريات، سقوط مواد أو أدوات، والعمل الساخن',
    focusControls: 'تصاريح العمل، فحص السقالات والرافعات، تأمين حواف الحفر، وعزل الطاقة',
    focusPpe: 'خوذة سلامة إنشائية، حذاء سلامة بمقدمة فولاذية، حزام أمان مانع للسقوط، وسترة عاكسة',
  },
  {
    key: 'office',
    label: 'القطاع المكتبي',
    shortDesc: 'المكاتب والغرف الإدارية، الإخلاء والطوارئ، التمديدات الكهربائية، وبيئة العمل.',
    defaultCategory: 'السلامة المكتبية',
    focusHazards: 'التعثر بالكوابل، الأحمال الكهربائية الزائدة، الإجهاد الجلوسي، والإخلاء عند الطوارئ',
    focusControls: 'تنظيم الممرات والكوابل، فحص المقابس والإنارة، وضبط ارتفاع المكتب والشاشة',
    focusPpe: 'لا تتطلب معدات ثقيلة في الظروف الاعتيادية، وتُطبّق إجراءات الإخلاء والطوارئ',
  },
  {
    key: 'agriculture',
    label: 'القطاع الزراعي',
    shortDesc: 'المزارع والحقول، الجرارات والمعدات الزراعية، الأسمدة والمبيدات، والإجهاد الحراري.',
    defaultCategory: 'السلامة الزراعية',
    focusHazards: 'انقلاب أو صدم المعدات الزراعية، التعرض للمبيدات والكيماويات، والإجهاد الحراري',
    focusControls: 'فحص الجرارات والمعدات، تخزين المواد الكيميائية بأمان، وجدولة العمل والراحة والماء',
    focusPpe: 'قبعة أو واقٍ من الشمس، قفازات وكمامة مناسبة عند التعامل مع الكيماويات، وحذاء مناسب',
  },
  {
    key: 'industrial',
    label: 'القطاع الصناعي',
    shortDesc: 'المصانع وخطوط الإنتاج والمستودعات، المكائن، العزل (LOTO)، والإنذار والإطفاء.',
    defaultCategory: 'السلامة الصناعية',
    focusHazards: 'الأجزاء المتحركة في المكائن، الصدمات الكهربائية، الحريق، والمناولة والرافعات الشوكية',
    focusControls: 'إغلاق وعزل الطاقة (LOTO)، فحص أنظمة الإنذار والإطفاء، وتنظيم التخزين والمناولة',
    focusPpe: 'حذاء سلامة، نظارات أو واقي وجه، واقي سمع عند الضوضاء، وقفازات حسب طبيعة العملية',
  },
];

function scrubBrandAndNames(input: string): string {
  const blockedPatterns = [
    /مجموعة\s*شعبان/gi,
    /shaban\s*group/gi,
    /الشركة\s*التجارية\s*للمواد\s*الأساسية/gi,
    /الشركة\s*التجارية\s*للمواد\s*الاساسية/gi,
    /شركة\s*التجارية/gi,
    /نبيل\s*(محمود\s*)?(محاورة|محاوره|عبد\s*المحاور)/gi,
    /مهند\s*جمعة/gi,
    /احمد\s*الزر/gi,
    /اسامة\s*محمد\s*محمود/gi,
  ];

  let cleaned = input;
  for (const pattern of blockedPatterns) {
    cleaned = cleaned.replace(pattern, 'المنشأة');
  }
  return cleaned.replace(/\s+/g, ' ').trim();
}

function downloadRealXlsx(
  fileName: string,
  title: string,
  headers: string[],
  rows: (string | number)[][]
) {
  const sheetData: (string | number)[][] = [[title], headers, ...rows];
  const worksheet = XLSX.utils.aoa_to_sheet(sheetData);
  worksheet['!views'] = [{ RTL: true }];

  worksheet['!cols'] = headers.map((h, colIdx) => {
    const maxLen = Math.max(
      String(h).length,
      ...rows.map((r) => String(r[colIdx] ?? '').length)
    );
    return { wch: Math.min(Math.max(maxLen + 6, 14), 55) };
  });

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Template');

  const baseName = fileName
    .replace(/\.(docx|doc|pdf|csv|xls|xlsx)$/i, '')
    .trim();
  XLSX.writeFile(workbook, `${baseName}.xlsx`);
}

const OFFICIAL_TEMPLATES: OfficialTemplate[] = [
  {
    id: 'tpl-emergency',
    code: 'TPL-EMG-01',
    title: 'نموذج خطة الطوارئ المحتملة',
    category: 'الطوارئ والإخلاء',
    sectors: ['construction', 'office', 'agriculture', 'industrial'],
    fileTypeLabel: 'Word / XLSX',
    description: 'نموذج الحالات الطارئة والأسباب والإجراءات الوقائية والتصحيحية والجهات المسؤولة.',
    publicUrl: '/templates/emergency-plan.docx',
    downloadName: 'emergency-plan.xlsx',
    fallbackHeaders: [
      'الرمز',
      'الحالة الطارئة',
      'الأسباب المحتملة',
      'الإجراءات الوقائية',
      'الإجراءات التصحيحية',
      'الجهات المسؤولة',
    ],
    fallbackRows: [
      [
        'EMG-01',
        'نشوب حريق',
        'التماس كهربائي، زيادة أحمال، أو سوء تخزين مواد قابلة للاشتعال',
        'فحص التمديدات واللوحات، توفير طفايات الحريق المناسبة، وتأمين مخارج الطوارئ',
        'فصل التيار الكهربائي، إخلاء العاملين إلى نقطة التجمع، وتفعيل خطة الإطفاء',
        'السلامة والصحة المهنية، الصيانة، الدفاع المدني',
      ],
      [
        'EMG-02',
        'انقطاع التيار الكهربائي',
        'أعطال في شبكة التغذية الخارجية أو التحويل الكهربائي',
        'صيانة المولد الاحتياطي دورياً وفحص إنارة الطوارئ',
        'تشغيل المولد الاحتياطي وتأمين مناطق التشغيل والممرات',
        'الصيانة الكهربائية، الأمن، الإدارة',
      ],
    ],
  },
  {
    id: 'tpl-risk',
    code: 'TPL-RSK-02',
    title: 'نموذج تحليل وتقييم المخاطر (Risk Assessment)',
    category: 'تحليل المخاطر',
    sectors: ['construction', 'office', 'agriculture', 'industrial'],
    fileTypeLabel: 'Excel (.xlsx)',
    description: 'سجل الأنشطة التشغيلية والمخاطر المحتملة وتدابير واحتياطات السلامة المعتمدة.',
    publicUrl: '/templates/risk-assessment.xlsx',
    downloadName: 'risk-assessment.xlsx',
    fallbackHeaders: [
      'الرقم',
      'النشاط / العملية',
      'الخطر أو الضرر المحتمل',
      'تدابير واحتياطات السلامة',
    ],
    fallbackRows: [
      [
        1,
        'أعمال الكهرباء والتركيب والصيانة',
        'صدمة كهربائية، حريق، أو إصابات حادة',
        'التأهيل والتدريب، فصل وعزل الطاقة (LOTO)، تصريح العمل، معدات الوقاية، وطفاية مناسبة',
      ],
      [
        2,
        'المناولة والآليات والمعدات التشغيلية',
        'سقوط أحمال، صدم أو دهس، أو انقلاب المعدة',
        'التزام سعة التحميل، تدريب المشغلين، فصل مسارات الحركة، والفحص اليومي قبل التشغيل',
      ],
    ],
  },
  {
    id: 'tpl-ppe',
    code: 'TPL-PPE-03',
    title: 'نموذج دليل معدات الوقاية الشخصية (PPE)',
    category: 'المعدات الوقائية',
    sectors: ['construction', 'agriculture', 'industrial'],
    fileTypeLabel: 'Word / XLSX',
    description: 'تحديد معدات الحماية حسب فئة العامل ونوع النشاط والمخاطر المحتملة.',
    publicUrl: '/templates/ppe-guide.docx',
    downloadName: 'ppe-guide.xlsx',
    fallbackHeaders: [
      'الرقم',
      'فئة العامل',
      'النشاط أو المهمة',
      'المخاطر المحتملة',
      'معدات الوقاية الإلزامية',
    ],
    fallbackRows: [
      [
        1,
        'كوادر المواقع والمستودعات والمناولة',
        'التحميل والتنزيل والترتيب والتخزين',
        'سقوط مواد، انزلاق، جروح، أو احتكاك',
        'حذاء سلامة، قفازات عمل مناسبة، سترة عاكسة أو زي عمل معتمد',
      ],
      [
        2,
        'مشغلو الآليات والمعدات',
        'النقل والمناولة والتشغيل الميداني',
        'سقوط أحمال، اصطدام، أو دهس',
        'خوذة / غطاء رأس عند اللزوم، حذاء سلامة، حزام أمان، سترة عاكسة',
      ],
    ],
  },
  {
    id: 'tpl-ext',
    code: 'TPL-EXT-04',
    title: 'نموذج سجل الطفايات اليدوية والفحص الدوري',
    category: 'الإطفاء والإنذار',
    sectors: ['construction', 'office', 'industrial'],
    fileTypeLabel: 'Excel (.xlsx)',
    description: 'سجل متابعة أرقام الطفايات ومواقعها وسعاتها وتواريخ الفحص الدوري والصلاحية.',
    publicUrl: '/templates/fire-extinguishers-log.xlsx',
    downloadName: 'fire-extinguishers-log.xlsx',
    fallbackHeaders: [
      'م',
      'موقع الطفاية',
      'رقم الطفاية',
      'النوع',
      'السعة',
      'تاريخ الفحص',
      'الحالة',
    ],
    fallbackRows: [
      [1, 'منطقة التحميل والتنزيل', 'EXT-01', 'بودرة جافة', '6 كغم', '2026-01-01', 'صالحة'],
      [2, 'ورشة الصيانة / المرافق', 'EXT-02', 'بودرة جافة', '6 كغم', '2026-01-01', 'صالحة'],
    ],
  },
  {
    id: 'tpl-training',
    code: 'TPL-TRN-05',
    title: 'نموذج سجل المحاضرات والدورات التدريبية',
    category: 'التدريب والتوعية',
    sectors: ['construction', 'office', 'agriculture', 'industrial'],
    fileTypeLabel: 'Word / XLSX',
    description: 'سجل توثيق الجلسات التوعوية والدورات التدريبية والفئات المستهدفة.',
    publicUrl: '/templates/training-log.docx',
    downloadName: 'training-log.xlsx',
    fallbackHeaders: [
      'م',
      'اسم الدورة أو المحاضرة',
      'مكان التنفيذ',
      'تاريخ التنفيذ',
      'الفئة المستهدفة',
      'الجهة المنفذة',
      'ملاحظات',
    ],
    fallbackRows: [
      [
        1,
        'الإخلاء السريع واستخدام طفايات الحريق',
        'نقطة التجمع / الموقع',
        '2026-02-01',
        'جميع العاملين',
        'قسم السلامة والصحة المهنية',
        'تدريب نظري وعملي',
      ],
    ],
  },
];

function SectorIcon({ sector }: { sector: WorkSectorKey }) {
  switch (sector) {
    case 'construction':
      return <HardHat className="w-4 h-4" />;
    case 'office':
      return <Building2 className="w-4 h-4" />;
    case 'agriculture':
      return <Sprout className="w-4 h-4" />;
    case 'industrial':
      return <Factory className="w-4 h-4" />;
    default:
      return <Layers className="w-4 h-4" />;
  }
}

export default function ReadyFormsHubTab({ externalSector }: ReadyFormsHubTabProps) {
  const [activeSector, setActiveSector] = useState<WorkSectorKey>('all');
  const [userTemplates, setUserTemplates] = useState<AttachedUserTemplate[]>([]);
  const [templateTitle, setTemplateTitle] = useState('');
  const [templateCategory, setTemplateCategory] = useState('نماذج عامة');
  const [templateNotes, setTemplateNotes] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [banner, setBanner] = useState('');

  useEffect(() => {
    try {
      const savedSector = localStorage.getItem(STORAGE_ACTIVE_SECTOR_KEY) as WorkSectorKey | null;
      if (savedSector && SECTOR_PROFILES.some((s) => s.key === savedSector)) {
        setActiveSector(savedSector);
        const profile = SECTOR_PROFILES.find((s) => s.key === savedSector);
        if (profile && savedSector !== 'all') {
          setTemplateCategory(profile.defaultCategory);
        }
      }
      const raw = localStorage.getItem(STORAGE_USER_TEMPLATES_KEY);
      if (raw) {
        setUserTemplates(JSON.parse(raw) as AttachedUserTemplate[]);
      }
    } catch {
      // تجاهل أخطاء التخزين المحلي
    }
  }, []);

  useEffect(() => {
    if (externalSector && externalSector !== activeSector) {
      setActiveSector(externalSector);
      const profile = SECTOR_PROFILES.find((s) => s.key === externalSector);
      if (profile) {
        setTemplateCategory(profile.defaultCategory);
      }
    }
  }, [externalSector, activeSector]);

  const handleSelectSector = (sector: WorkSectorKey) => {
    setActiveSector(sector);
    try {
      localStorage.setItem(STORAGE_ACTIVE_SECTOR_KEY, sector);
    } catch {
      // تجاهل أخطاء التخزين المحلي
    }
    const profile = SECTOR_PROFILES.find((s) => s.key === sector);
    if (profile) {
      setTemplateCategory(profile.defaultCategory);
      setBanner(`تم التبديل إلى: ${profile.label} — ${profile.shortDesc}`);
    }
  };

  const currentProfile = useMemo(
    () => SECTOR_PROFILES.find((s) => s.key === activeSector) || SECTOR_PROFILES[0],
    [activeSector]
  );

  const visibleTemplates = useMemo(() => {
    if (activeSector === 'all') return OFFICIAL_TEMPLATES;
    return OFFICIAL_TEMPLATES.filter((tpl) => tpl.sectors.includes(activeSector));
  }, [activeSector]);

  const visibleUserTemplates = useMemo(() => {
    if (activeSector === 'all') return userTemplates;
    return userTemplates.filter(
      (ut) => !ut.sectorKey || ut.sectorKey === 'all' || ut.sectorKey === activeSector
    );
  }, [activeSector, userTemplates]);

  const saveUserTemplates = (next: AttachedUserTemplate[]) => {
    setUserTemplates(next);
    try {
      localStorage.setItem(STORAGE_USER_TEMPLATES_KEY, JSON.stringify(next));
    } catch {
      // تجاهل أخطاء التخزين المحلي
    }
  };

  const handleDownloadOfficial = async (tpl: OfficialTemplate) => {
    const preferredOriginalName = tpl.publicUrl?.split('/').pop() || tpl.downloadName;
    if (tpl.publicUrl) {
      try {
        const res = await fetch(tpl.publicUrl, { cache: 'no-store' });
        const contentType = res.headers.get('content-type') || '';
        const isHtmlFallback = contentType.includes('text/html');

        if (res.ok && !isHtmlFallback) {
          const blob = await res.blob();
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = preferredOriginalName;
          a.click();
          URL.revokeObjectURL(url);
          setBanner(`تم تحميل الملف الأصلي (${preferredOriginalName}) بصيغته الكاملة.`);
          return;
        }
      } catch {
        // الانتقال إلى تصدير XLSX المنسق في حال عدم وجود الملف الثابت بعد
      }
    }

    if (tpl.fallbackHeaders && tpl.fallbackRows) {
      downloadRealXlsx(tpl.downloadName, tpl.title, tpl.fallbackHeaders, tpl.fallbackRows);
      setBanner(
        `تم تحميل (${tpl.title}) بصيغة XLSX أصلية بأعمدة واتجاه RTL. لربط ملف Word/Excel الأصلي مباشرة، ضعه داخل public/templates/.`
      );
    }
  };

  const handleAttachTemplate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!templateTitle.trim() || !selectedFile) return;

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;

      const cleanTitle = scrubBrandAndNames(templateTitle) || templateTitle.trim();
      const cleanNotes =
        scrubBrandAndNames(templateNotes) ||
        'ملف أصلي محفوظ بصيغته وتنسيقه الكامل.';

      const entry: AttachedUserTemplate = {
        id: `utpl-${Date.now()}`,
        cleanTitle,
        category: scrubBrandAndNames(templateCategory) || currentProfile.defaultCategory,
        sectorKey: activeSector,
        cleanNotes,
        originalFileName: selectedFile.name,
        uploadedAt: new Date().toISOString().slice(0, 10),
        dataUrl: reader.result,
      };

      saveUserTemplates([entry, ...userTemplates]);
      setTemplateTitle('');
      setTemplateNotes('');
      setSelectedFile(null);
      setBanner(`تم إرفاق الملف (${selectedFile.name}) وحفظه ليبقى متاحاً للتحميل بنفس نسخته الأصلية.`);
    };
    reader.readAsDataURL(selectedFile);
  };

  return (
    <div className="msp-page-shell space-y-6">
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-emerald-700 text-white shrink-0">
            <FileSpreadsheet className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">النماذج والسجلات الجاهزة حسب القطاعات</h2>
            <p className="text-[16px] sm:text-[16px] text-slate-600 mt-0.5">
              إدارة المهام والنماذج عبر القطاعات الإنشائية والمكتبية والزراعية والصناعية، مع تصدير XLSX منسّق وحفظ ملفاتك الأصلية دون تغيير محتواها
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full text-[16px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 self-start">
          <ShieldCheck className="w-4 h-4" />
          متعدد القطاعات + حفظ الصيغة الأصلية
        </span>
      </div>

      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-6">
        <div className="flex flex-wrap items-center gap-3">
          {SECTOR_PROFILES.map((sec) => {
            const isActive = activeSector === sec.key;
            return (
              <button
                key={sec.key}
                type="button"
                onClick={() => handleSelectSector(sec.key)}
                className={`inline-flex items-center gap-3 px-3.5 py-2 rounded-xl text-[16px] sm:text-[16px] font-bold transition ${
                  isActive
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'bg-slate-50 text-slate-700 hover:bg-emerald-50 hover:text-emerald-800 border border-slate-200'
                }`}
              >
                <SectorIcon sector={sec.key} />
                {sec.label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200 text-[16px]">
          <div>
            <span className="font-extrabold text-slate-900 block mb-1">أبرز المخاطر في القطاع:</span>
            <span className="text-slate-600 leading-relaxed">{currentProfile.focusHazards}</span>
          </div>
          <div>
            <span className="font-extrabold text-slate-900 block mb-1">إجراءات الضبط والوقاية:</span>
            <span className="text-slate-600 leading-relaxed">{currentProfile.focusControls}</span>
          </div>
          <div>
            <span className="font-extrabold text-slate-900 block mb-1">معدات الوقاية / الإجراءات:</span>
            <span className="text-slate-600 leading-relaxed">{currentProfile.focusPpe}</span>
          </div>
        </div>
      </div>

      {banner && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 px-4 py-3 rounded-xl text-[16px] sm:text-[16px] font-bold flex items-center justify-between gap-3">
          <span>{banner}</span>
          <button type="button" onClick={() => setBanner('')} className="text-emerald-700 hover:underline shrink-0">
            إغلاق
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {visibleTemplates.map((tpl) => (
          <div
            key={tpl.id}
            className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between gap-4 hover:border-emerald-300 transition"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                  {tpl.category}
                </span>
                <span className="text-[11px] font-bold px-3 py-1 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200">
                  {tpl.fileTypeLabel}
                </span>
              </div>
              <h3 className="text-[16px] font-extrabold text-slate-900">{tpl.title}</h3>
              <p className="text-[16px] text-slate-600 leading-relaxed">{tpl.description}</p>
            </div>

            <button
              type="button"
              onClick={() => void handleDownloadOfficial(tpl)}
              className="w-full inline-flex items-center justify-center gap-3 px-4 py-2 rounded-xl text-[16px] font-bold bg-slate-900 text-white hover:bg-emerald-700 transition"
            >
              <Download className="w-4 h-4" />
              تحميل النموذج
            </button>
          </div>
        ))}
      </div>

      <form
        onSubmit={handleAttachTemplate}
        className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-6"
      >
        <div className="flex items-center gap-3 border-b border-slate-100 pb-3">
          <FolderUp className="w-5 h-5 text-emerald-700" />
          <h3 className="text-base font-extrabold text-slate-900">
            إرفاق نموذج أو ملف من جهازك ({currentProfile.label})
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-[16px] font-bold text-slate-700 mb-1">* اسم النموذج</label>
            <input
              type="text"
              required
              value={templateTitle}
              onChange={(e) => setTemplateTitle(e.target.value)}
              placeholder="مثال: نموذج تحليل مخاطر"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-[16px]"
            />
          </div>

          <div>
            <label className="block text-[16px] font-bold text-slate-700 mb-1">تصنيف النموذج</label>
            <input
              type="text"
              value={templateCategory}
              onChange={(e) => setTemplateCategory(e.target.value)}
              placeholder="إنشائي / مكتبي / زراعي / صناعي..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-[16px]"
            />
          </div>

          <div>
            <label className="block text-[16px] font-bold text-slate-700 mb-1">*إرفاق ملف جاهز (Word / Excel / PDF / فيديو)</label>
            <input
              type="file"
              required
              accept=".xlsx,.xls,.csv,.pdf,.doc,.docx,.mp4,.mov,.webm"
              onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
              className="block w-full text-[16px] text-slate-600 file:ml-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:text-[16px] file:font-bold file:bg-emerald-50 file:text-emerald-700 border border-slate-300 rounded-xl p-1 bg-white"
            />
          </div>

          <div className="md:col-span-3">
            <label className="block text-[16px] font-bold text-slate-700 mb-1">ملاحظات للنموذج</label>
            <input
              type="text"
              value={templateNotes}
              onChange={(e) => setTemplateNotes(e.target.value)}
              placeholder="أضف ملاحظة إن رغبت..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-[16px]"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="inline-flex shrink-0 items-center gap-3 px-5 py-2.5 min-h-[2.5rem] rounded-xl text-[16px] font-bold bg-emerald-700 text-white hover:bg-emerald-800 transition"
          >
            <FolderUp className="w-4 h-4" />
            إرفاق وحفظ النموذج
          </button>
        </div>
      </form>

      {visibleUserTemplates.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
          <table className="w-full text-[16px] text-right">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold">
              <tr>
                <th className="py-3 px-4">النموذج</th>
                <th className="py-3 px-4">اسم الملف الأصلي</th>
                <th className="py-3 px-4">التصنيف</th>
                <th className="py-3 px-4">التاريخ</th>
                <th className="py-3 px-4">ملاحظات</th>
                <th className="py-3 px-4">تحميل</th>
                <th className="py-3 px-4">حذف</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleUserTemplates.map((ut) => (
                <tr key={ut.id} className="hover:bg-slate-50">
                  <td className="py-3 px-4 font-bold text-slate-900">{ut.cleanTitle}</td>
                  <td className="py-3 px-4 font-mono text-[16px] text-slate-700">{ut.originalFileName}</td>
                  <td className="py-3 px-4 text-[16px]">{ut.category}</td>
                  <td className="py-3 px-4 text-[16px]">{ut.uploadedAt}</td>
                  <td className="py-3 px-4 text-[16px] text-slate-600">{ut.cleanNotes}</td>
                  <td className="py-3 px-4">
                    <a
                      href={ut.dataUrl}
                      download={ut.originalFileName}
                      className="inline-flex items-center gap-1 px-4 py-2.5 rounded-lg text-[16px] font-bold bg-slate-900 text-white hover:bg-emerald-700"
                    >
                      <Download className="w-3.5 h-3.5" />
                      تحميل الأصل
                    </a>
                  </td>
                  <td className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => saveUserTemplates(userTemplates.filter((x) => x.id !== ut.id))}
                      className="p-1.5 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

