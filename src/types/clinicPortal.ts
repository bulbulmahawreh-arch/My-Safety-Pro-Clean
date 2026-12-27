export type ClinicSubTab =
  | 'overview'
  | 'visits'
  | 'fefo'
  | 'records'
  | 'comms';

export interface DispenseLineItem {
  itemName: string;
  qty: number;
}

export interface DispenseResult {
  ok: boolean;
  itemName?: string;
  error?: string;
  details?: {
    code?: string;
    message?: string;
  };
}

export const CLINIC_SUB_TABS: { id: ClinicSubTab; label: string }[] = [
  { id: 'overview', label: 'نظرة عامة والانتظار' },
  { id: 'visits', label: 'تسجيل زيارة / بلاغ' },
  { id: 'fefo', label: 'مخزون FEFO والصرف' },
  { id: 'records', label: 'السجلات والمتابعة' },
  { id: 'comms', label: 'التواصل والتصدير' },
];