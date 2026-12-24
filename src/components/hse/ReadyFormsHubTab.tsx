import React, { useMemo, useState } from 'react';
import {
  HSE_READY_FORMS,
  type ReadyFormCategory,
  type ReadyFormItem,
} from '../../data/hseReadyForms';
import {
  exportRiskMatrixToExcel,
  type RiskMatrixRow,
} from '../../utils/exportRiskMatrixToExcel';

const CATEGORY_LABELS: Record<ReadyFormCategory | 'all', string> = {
  all: 'الكل',
  log: 'السجلات',
  sop: 'الإجراءات (SOP)',
  checklist: 'قوائم الفحص',
  matrix: 'مصفوفة المخاطر',
  emergency: 'الطوارئ والإخلاء',
  report: 'المحاضر والتقارير',
};

const FORM_CONTENT_PREVIEW: Record<string, string> = {
  'fire-extinguishers-checklist':
    'فحص شهري للطفايات: الضغط، الختم، الخرطوم، سهولة الوصول، ووضوح الملصق.',
  'fire-extinguishers-sop':
    'SOP الطفايات: فحص بصري شهري، صيانة وقائية دورية، واستبعاد فوري لأي وحدة غير مطابقة.',
  'ppe-checklist':
    'فحص PPE: الخوذة، العين/الوجه، السمع، التنفس، القفازات، الأحذية، والسترات العاكسة.',
  'ppe-sop':
    'SOP PPE: مطابقة المعدات للخطر، عزل أو إتلاف التالف فوراً، وصرف بديل قبل بدء الوردية.',
  'evacuation-plan':
    'خطة الإخلاء: إيقاف العمل عند الإنذار، استخدام المخارج الآمنة، التجمع في النقطة المعتمدة، وحصر الأفراد.',
  'toolbox-talk-minutes':
    'محضر Toolbox Talk: بيانات الاجتماع، مراجعة الأداء، جاهزية الطوارئ، وتوزيع بنود CAPA.',
  'incident-near-miss-report':
    'تقرير حادث / Near Miss: التصنيف، الوصف الفوري، السبب الجذري، والخطة التصحيحية والوقائية.',
};

const SAMPLE_RISK_ROWS: RiskMatrixRow[] = [
  {
    activity: 'تخزين ومناولة المواد الثقيلة',
    hazard: 'إصابات الظهر أو سقوط الأحمال',
    likelihood: 3,
    severity: 4,
    controls: 'رافعات/عربات مناسبة، حد أقصى للرفع اليدوي، تدريب، أحذية سلامة',
    residualLikelihood: 2,
    residualSeverity: 3,
    owner: 'مشرف المخازن والسلامة',
  },
  {
    activity: 'مناطق التخزين واللوحات الكهربائية',
    hazard: 'اشتعال أو تماس كهربائي ودخان',
    likelihood: 2,
    severity: 5,
    controls: 'فحص الإنذار والطفايات، إغلاق اللوحات، منع التخزين قرب الحرارة',
    residualLikelihood: 1,
    residualSeverity: 4,
    owner: 'مسؤول السلامة والصيانة',
  },
  {
    activity: 'العمل على ارتفاع (سلالم/منصات)',
    hazard: 'السقوط من ارتفاع وإصابات بليغة',
    likelihood: 3,
    severity: 5,
    controls: 'تصريح عمل، فحص السلم ونقاط التثبيت، حزام أمان، تأمين المحيط',
    residualLikelihood: 1,
    residualSeverity: 4,
    owner: 'مشرف الموقع والسلامة',
  },
];

export const ReadyFormsHubTab: React.FC = () => {
  const [selectedCategory, setSelectedCategory] = useState<ReadyFormCategory | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activePreview, setActivePreview] = useState<ReadyFormItem | null>(null);

  const filteredForms = useMemo(() => {
    return HSE_READY_FORMS.filter((item) => {
      const matchesCategory =
        selectedCategory === 'all' || item.category === selectedCategory;
      const matchesSearch =
        !searchQuery.trim() ||
        item.titleAr.toLowerCase().includes(searchQuery.trim().toLowerCase()) ||
        item.id.toLowerCase().includes(searchQuery.trim().toLowerCase());
      return matchesCategory && matchesSearch;
    });
  }, [selectedCategory, searchQuery]);

  const handleAction = (item: ReadyFormItem) => {
    if (item.delivery === 'static-xlsx' && item.templatePath) {
      const link = document.createElement('a');
      link.href = item.templatePath;
      link.download = item.templatePath.split('/').pop() || `${item.id}.xlsx`;
      link.click();
      return;
    }

    if (item.delivery === 'export-xlsx' && item.id === 'risk-assessment-matrix') {
      exportRiskMatrixToExcel(SAMPLE_RISK_ROWS);
      return;
    }

    setActivePreview(item);
  };

  const handlePrintPreview = () => {
    window.print();
  };

  return (
    <div dir="rtl" className="space-y-6 p-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold">مركز النماذج والإجراءات الجاهزة (HSE)</h2>
          <p className="text-sm text-gray-600">
            سجلات Excel، إجراءات تشغيل قياسية، قوائم فحص، ومحاضر ميدانية جاهزة للتنزيل أو الطباعة.
          </p>
        </div>
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="ابحث عن نموذج أو إجراء..."
          className="rounded-lg border px-3 py-2 text-sm"
        />
      </div>

      <div className="flex flex-wrap gap-2">
        {(Object.keys(CATEGORY_LABELS) as Array<ReadyFormCategory | 'all'>).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium border ${
              selectedCategory === cat
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-300'
            }`}
          >
            {CATEGORY_LABELS[cat]}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {filteredForms.map((item) => (
          <div
            key={item.id}
            className="flex flex-col justify-between rounded-xl border p-4 shadow-sm bg-white"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs text-gray-500">
                <span>{CATEGORY_LABELS[item.category]}</span>
                <span>{item.status === 'ready' ? 'جاهز' : 'مسودة'}</span>
              </div>
              <h3 className="font-semibold text-base">{item.titleAr}</h3>
            </div>

            <div className="mt-4 flex items-center justify-between gap-2">
              <span className="text-xs text-gray-500">{item.delivery}</span>
              <button
                type="button"
                onClick={() => handleAction(item)}
                className="rounded-lg bg-blue-600 px-3 py-1.5 text-sm text-white hover:bg-blue-700"
              >
                {item.delivery === 'static-xlsx'
                  ? 'تنزيل XLSX'
                  : item.delivery === 'export-xlsx'
                  ? 'تصدير Excel'
                  : 'معاينة / طباعة'}
              </button>
            </div>
          </div>
        ))}
      </div>

      {activePreview && (
        <div className="rounded-xl border border-slate-300 bg-slate-50 p-5 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-bold">{activePreview.titleAr}</h3>
              <p className="text-xs text-gray-500">{CATEGORY_LABELS[activePreview.category]}</p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handlePrintPreview}
                className="rounded-lg bg-emerald-600 px-3 py-1.5 text-sm text-white"
              >
                طباعة
              </button>
              <button
                type="button"
                onClick={() => setActivePreview(null)}
                className="rounded-lg border px-3 py-1.5 text-sm bg-white"
              >
                إغلاق
              </button>
            </div>
          </div>

          <div className="rounded-lg bg-white p-4 text-sm leading-7 border">
            {FORM_CONTENT_PREVIEW[activePreview.id] || 'النموذج جاهز للعرض والطباعة.'}
          </div>
        </div>
      )}
    </div>
  );
};
