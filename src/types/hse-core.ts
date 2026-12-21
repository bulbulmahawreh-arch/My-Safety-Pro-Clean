export type SectorType =
  | 'universal'
  | 'office'
  | 'industrial'
  | 'construction'
  | 'healthcare';

export interface SectorProfileConfig {
  id: SectorType;
  labelAr: string;
  labelEn: string;
  descriptionAr: string;
  descriptionEn: string;
  focusAreas: string[];
  recommendedPpe: string[];
  targetEvacuationSeconds: number;
}

export interface StopWorkAuthorityRecord {
  id: string;
  workspaceId: string;
  locationOrZone: string;
  hazardSummary: string;
  issuedBy: string;
  issuedAt: string;
  status: 'active' | 'resolved';
  rootCauseClosed: boolean;
  approvedBySafetyManager?: string;
  resolvedAt?: string;
}

export interface AuditLogEntry {
  id: string;
  workspaceId: string;
  moduleName: string;
  action: string;
  actorName: string;
  actorRole: string;
  timestampIso: string;
  details?: string;
}

