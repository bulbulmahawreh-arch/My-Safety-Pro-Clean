import { getInitialDemoState, saveDemoState } from './demoBridge';

export interface SafetyRecordInput {
  code?: string;
  hazard: string;
  zone: string;
  action: string;
  severity: string;
  status: string;
}

export interface LocalSafetyRecordItem {
  id: string;
  reference_code: string;
  hazard_title: string;
  zone_name: string;
  severity: string;
  status: 'Open' | 'In Progress' | 'Closed';
  corrective_action: string;
  created_at: string;
}

function normalizeStatus(raw: unknown): 'Open' | 'In Progress' | 'Closed' {
  const v = String(raw || '').trim().toLowerCase();
  if (v === 'closed' || v === 'active' || v.includes('مغلق')) return 'Closed';
  if (v === 'in_progress' || v === 'in progress' || v.includes('معالج')) return 'In Progress';
  return 'Open';
}

export function saveSafetyRecordLocally(input: SafetyRecordInput) {
  const state = getInitialDemoState();
  const id = input.code?.trim() || `SAF-${Date.now().toString().slice(-4)}`;
  const normalizedStatus = normalizeStatus(input.status);
  const newPermit = {
    id,
    title: `${input.hazard} - ${input.action}`,
    zone: input.zone,
    shift: 'morning' as const,
    status: normalizedStatus === 'Closed' ? ('active' as const) : ('pending' as const),
  };

  const nextState = {
    ...state,
    permits: [newPermit, ...state.permits],
    lastUpdated: new Date().toISOString(),
  };

  saveDemoState(nextState);
  return { ok: true, id, state: nextState };
}

export function loadLocalSafetyRecords(): LocalSafetyRecordItem[] {
  const out: LocalSafetyRecordItem[] = [];
  const seen = new Set<string>();

  const pushItem = (item: LocalSafetyRecordItem) => {
    const key = String(item.id || item.reference_code || '').trim();
    if (!key || seen.has(key)) return;
    seen.add(key);
    out.push(item);
  };

  if (typeof window !== 'undefined') {
    for (const key of ['msp_safety_records_v2', 'my_safety_pro_records_v1']) {
      try {
        const raw = window.localStorage.getItem(key);
        if (!raw) continue;
        const parsed = JSON.parse(raw);
        const list = Array.isArray(parsed)
          ? parsed
          : Array.isArray(parsed?.records)
            ? parsed.records
            : Array.isArray(parsed?.items)
              ? parsed.items
              : [];

        for (const r of list) {
          if (!r || typeof r !== 'object') continue;
          const id = String(r.id ?? r.reference_code ?? '').trim();
          pushItem({
            id,
            reference_code: String(r.reference_code ?? id),
            hazard_title: String(r.hazard_title ?? r.title ?? 'Safety Record'),
            zone_name: String(r.zone_name ?? r.zone ?? 'General'),
            severity: String(r.severity ?? 'Medium'),
            status: normalizeStatus(r.status),
            corrective_action: String(r.corrective_action ?? r.action ?? 'Demo fallback'),
            created_at: String(r.created_at ?? new Date().toISOString()),
          });
        }
      } catch {}
    }
  }

  const state = getInitialDemoState();
  const permits = Array.isArray(state?.permits) ? state.permits : [];
  const stamp = state?.lastUpdated || new Date().toISOString();
  for (const p of permits) {
    const parts = String(p.title || '').split(' - ');
    const id = String(p.id || '').trim();
    pushItem({
      id,
      reference_code: id,
      hazard_title: parts[0] || String(p.title || 'Safety Record'),
      zone_name: String(p.zone || 'General'),
      severity: 'Medium',
      status: p.status === 'active' ? 'Closed' : 'Open',
      corrective_action: parts.slice(1).join(' - ') || 'Demo fallback',
      created_at: stamp,
    });
  }

  return out;
}
