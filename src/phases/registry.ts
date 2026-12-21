import { phaseContract as p1, type PhaseModuleContract } from './phase-1-core-stabilization';
import { phaseContract as p2 } from './phase-2-network-sync';
import { phaseContract as p3 } from './phase-3-diagnostics-qa';
import { phaseContract as p4 } from './phase-4-field-validation';
import { phaseContract as p5 } from './phase-5-scale-automation';

export type { PhaseModuleContract };

export const PHASE_REGISTRY: readonly PhaseModuleContract[] = [
  p1,
  p2,
  p3,
  p4,
  p5,
] as const;

export function getEnabledPhases(): PhaseModuleContract[] {
  return PHASE_REGISTRY.filter((p) => p.enabled);
}
