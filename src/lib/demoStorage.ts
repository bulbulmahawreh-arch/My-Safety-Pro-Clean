import type { DemoClinicLog, DemoWorkPermit } from './demoData';

const STORAGE_KEY = 'my_safety_pro_demo_v1';

export interface DemoState {
  clinicLogs: DemoClinicLog[];
  permits: DemoWorkPermit[];
  lastUpdated: string;
}

export function loadDemoState(fallback: DemoState): DemoState {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    return JSON.parse(raw) as DemoState;
  } catch {
    return fallback;
  }
}

export function saveDemoState(state: DemoState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // تجاهل أخطاء السعة في وضع التجربة
  }
}

export function resetDemoState(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(STORAGE_KEY);
}
