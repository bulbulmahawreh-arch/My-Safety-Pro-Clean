export type ReadyFormCategory = 'log' | 'sop' | 'checklist' | 'matrix' | 'emergency' | 'report';

export interface ReadyFormItem {
  id: string;
  titleAr: string;
  category: ReadyFormCategory;
  delivery: 'static-xlsx' | 'print-md' | 'export-xlsx';
  templatePath?: string;
  status: 'ready' | 'draft';
}

export const HSE_READY_FORMS: ReadyFormItem[] = [
  { id: 'fire-extinguishers-log', titleAr: 'سجل طفايات الحريق اليدوية', category: 'log', delivery: 'static-xlsx', templatePath: '/templates/fire-extinguishers-log.xlsx', status: 'ready' },
  { id: 'training-log', titleAr: 'سجل التدريب والتوعية', category: 'log', delivery: 'static-xlsx', templatePath: '/templates/training-log.xlsx', status: 'ready' },
  { id: 'fire-extinguishers-checklist', titleAr: 'قائمة فحص طفايات الحريق الشهرية', category: 'checklist', delivery: 'print-md', status: 'ready' },
  { id: 'fire-extinguishers-sop', titleAr: 'إجراء تفتيش وصيانة طفايات الحريق (SOP)', category: 'sop', delivery: 'print-md', status: 'ready' },
  { id: 'ppe-checklist', titleAr: 'قائمة فحص معدات الوقاية الشخصية (PPE)', category: 'checklist', delivery: 'print-md', status: 'ready' },
  { id: 'ppe-sop', titleAr: 'إجراء فحص واعتماد معدات الوقاية الشخصية (SOP)', category: 'sop', delivery: 'print-md', status: 'ready' },
  { id: 'risk-assessment-matrix', titleAr: 'مصفوفة تقييم المخاطر (1–5)', category: 'matrix', delivery: 'export-xlsx', status: 'ready' },
  { id: 'evacuation-plan', titleAr: 'نموذج خطة إخلاء وطوارئ مبسّط', category: 'emergency', delivery: 'print-md', status: 'ready' },
  { id: 'toolbox-talk-minutes', titleAr: 'محضر اجتماع سلامة شهري (Toolbox Talk)', category: 'report', delivery: 'print-md', status: 'ready' },
  { id: 'incident-near-miss-report', titleAr: 'تقرير حادث / إصابة أو حادث وشيك', category: 'report', delivery: 'print-md', status: 'ready' },
];
