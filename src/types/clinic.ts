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
  { id: 'overview', label: '\u0646\u0638\u0631\u0629 \u0639\u0627\u0645\u0629 \u0648\u0627\u0644\u0627\u0646\u062a\u0638\u0627\u0631' },
  { id: 'visits', label: '\u062a\u0633\u062c\u064a\u0644 \u0632\u064a\u0627\u0631\u0629 / \u0628\u0644\u0627\u063a' },
  { id: 'fefo', label: '\u0645\u062e\u0632\u0648\u0646 FEFO \u0648\u0627\u0644\u0635\u0631\u0641' },
  { id: 'records', label: '\u0627\u0644\u0633\u062c\u0644\u0627\u062a \u0648\u0627\u0644\u0645\u062a\u0627\u0628\u0639\u0629' },
  { id: 'comms', label: '\u0627\u0644\u062a\u0648\u0627\u0635\u0644 \u0648\u0627\u0644\u062a\u0635\u062f\u064a\u0631' },
];