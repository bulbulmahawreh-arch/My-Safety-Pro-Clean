import { getInitialDemoState, saveDemoState } from './demoBridge';

export interface LocalEvacuationItem {
  id: string;
  title: string;
  zone_name: string;
  drill_type: string;
  status: string;
  updated_at: string;
}

export function loadLocalEvacuationItems(): LocalEvacuationItem[] {
  const out: LocalEvacuationItem[] = [];
  const seen = new Set<string>();
  const pushItem = (item: LocalEvacuationItem) => {
    const key = String(item.id || '').trim();
    if (!key || seen.has(key)) return;
    seen.add(key);
    out.push(item);
  };
  if (typeof window !== 'undefined') {
    for (const key of ['my_safety_pro_evacuation_plans_v1', 'my_safety_pro_evacuation_drills_v1']) {
      try {
        const raw = window.localStorage.getItem(key);
        if (!raw) continue;
        const parsed = JSON.parse(raw);
        const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.plans) ? parsed.plans : Array.isArray(parsed?.drills) ? parsed.drills : Array.isArray(parsed?.records) ? parsed.records : [];
        for (const r of list) {
          if (!r || typeof r !== 'object') continue;
          const id = String(r.id ?? r.reference_code ?? '').trim();
          pushItem({
            id,
            title: String(r.title ?? r.plan_name ?? r.name ?? 'Evacuation Plan'),
            zone_name: String(r.zone_name ?? r.zone ?? 'General'),
            drill_type: String(r.drill_type ?? r.type ?? 'Fire Drill'),
            status: String(r.status ?? 'Active'),
            updated_at: String(r.updated_at ?? r.created_at ?? new Date().toISOString()),
          });
        }
      } catch {}
    }
  }
  const state = getInitialDemoState() as unknown as Record<string, unknown>;
  const items = Array.isArray(state?.evacuationPlans) ? (state.evacuationPlans as Record<string, unknown>[]) : [];
  for (const r of items) {
    if (!r || typeof r !== 'object') continue;
    const id = String(r.id ?? '').trim();
    pushItem({
      id,
      title: String(r.title ?? 'Evacuation Plan'),
      zone_name: String(r.zone_name ?? r.zone ?? 'General'),
      drill_type: String(r.drill_type ?? 'Fire Drill'),
      status: String(r.status ?? 'Active'),
      updated_at: String(r.updated_at ?? state?.lastUpdated ?? new Date().toISOString()),
    });
  }
  return out;
}

export function saveEvacuationItemLocally(entry: Partial<LocalEvacuationItem> & { id?: string }) {
  const baseState = getInitialDemoState();
  const state = baseState as unknown as Record<string, unknown>;
  const id = String(entry.id || `EVAC-${Date.now().toString().slice(-4)}`);
  const nextItem: LocalEvacuationItem = {
    id,
    title: entry.title ?? 'Evacuation Plan',
    zone_name: entry.zone_name ?? 'General',
    drill_type: entry.drill_type ?? 'Fire Drill',
    status: entry.status ?? 'Active',
    updated_at: entry.updated_at ?? new Date().toISOString(),
  };
  const current = Array.isArray(state?.evacuationPlans) ? (state.evacuationPlans as LocalEvacuationItem[]) : [];
  const nextState = {
    ...baseState,
    evacuationPlans: [nextItem, ...current],
    lastUpdated: new Date().toISOString(),
  };
  saveDemoState(nextState as unknown as Parameters<typeof saveDemoState>[0]);
  return { ok: true, id, state: nextState };
}