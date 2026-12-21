// Phase 2: Network & Supabase Sync - Future Root Stub (disabled by default)
export interface PhaseModuleContract {
  readonly phaseId: string;
  readonly title: string;
  readonly enabled: boolean;
  readonly status: 'stub' | 'ready' | 'active';
}

export const phaseContract: PhaseModuleContract = {
  phaseId: 'phase-2-network-sync',
  title: 'Phase 2: Network & Supabase Sync',
  enabled: false,
  status: 'stub',
};
