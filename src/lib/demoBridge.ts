import { DEMO_CLINIC_LOGS, DEMO_WORK_PERMITS } from './demoData';
import { loadDemoState, saveDemoState, resetDemoState, type DemoState } from './demoStorage';

export function getInitialDemoState(): DemoState {
  const fallback: DemoState = {
    clinicLogs: DEMO_CLINIC_LOGS,
    permits: DEMO_WORK_PERMITS,
    lastUpdated: new Date().toISOString(),
  };
  return loadDemoState(fallback);
}

export { saveDemoState, resetDemoState };
