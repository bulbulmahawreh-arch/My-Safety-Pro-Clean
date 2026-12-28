import { getInitialDemoState, saveDemoState } from './demoBridge';

export interface LocalClinicLogItem {
  id: string;
  patient_name?: string;
  zone_name?: string;
  complaint?: string;
  status?: string;
  created_at: string;
}

export function loadLocalClinicLogs(): LocalClinicLogItem[] {
  const out: LocalClinicLogItem[] = [];
  const seen = new Set<string>();

  const pushItem = (item: LocalClinicLogItem) => {
    const key = String(item.id || '').trim();
    if (!key || seen.has(key)) return;
    seen.add(key);
    out.push(item);
  };

  if (typeof window !== 'undefined') {
    for (const key of ['msp_clinic_logs_v2', 'my_safety_pro_clinic_logs_v1']) {
      try {
        const raw = window.localStorage.getItem(key);
        if (!raw) continue;
        const parsed = JSON.parse(raw);
        const list = Array.isArray(parsed)
          ? parsed
          : Array.isArray(parsed?.logs)
            ? parsed.logs
            : Array.isArray(parsed?.records)
              ? parsed.records
              : [];
        for (const r of list) {
          if (!r || typeof r !== 'object') continue;
          const id = String(r.id ?? r.reference_code ?? '').trim();
          pushItem({
            id,
            patient_name: String(r.patient_name ?? r.employee_name ?? r.name ?? ''),
            zone_name: String(r.zone_name ?? r.zone ?? 'General'),
            complaint: String(r.complaint ?? r.reason ?? r.notes ?? ''),
            status: String(r.status ?? 'Open'),
            created_at: String(r.created_at ?? new Date().toISOString()),
          });
        }
      } catch {}
    }
  }

  const state = getInitialDemoState();
  const logs = Array.isArray((state as any)?.clinicLogs) ? (state as any).clinicLogs : [];
  for (const r of logs) {
    if (!r || typeof r !== 'object') continue;
    const id = String(r.id ?? '').trim();
    pushItem({
      id,
      patient_name: String(r.patient_name ?? r.name ?? ''),
      zone_name: String(r.zone_name ?? r.zone ?? 'General'),
      complaint: String(r.complaint ?? r.notes ?? ''),
      status: String(r.status ?? 'Open'),
      created_at: String(r.created_at ?? state?.lastUpdated ?? new Date().toISOString()),
    });
  }

  return out;
}

export function saveClinicLogLocally(entry: Partial<LocalClinicLogItem> & { id?: string }) {
  const state = getInitialDemoState() as any;
  const id = String(entry.id || `CLN-${Date.now().toString().slice(-4)}`);
  const nextLog: LocalClinicLogItem = {
    id,
    patient_name: entry.patient_name ?? '',
    zone_name: entry.zone_name ?? 'General',
    complaint: entry.complaint ?? '',
    status: entry.status ?? 'Open',
    created_at: entry.created_at ?? new Date().toISOString(),
  };
  const current = Array.isArray(state?.clinicLogs) ? state.clinicLogs : [];
  const nextState = {
    ...state,
    clinicLogs: [nextLog, ...current],
    lastUpdated: new Date().toISOString(),
  };
  saveDemoState(nextState);
  return { ok: true, id, state: nextState };
}
