import {
  AuditLogEntry,
  SectorProfileConfig,
  SectorType,
  StopWorkAuthorityRecord,
} from '../types/hse-core';

export const SECTOR_PROFILES: Record<SectorType, SectorProfileConfig> = {
  universal: {
    id: 'universal',
    labelAr: 'شامل لجميع القطاعات',
    labelEn: 'Universal All-Sectors',
    descriptionAr:
      'يجمع بين أساسيات الإخلاء، وجاهزية الإطفاء، والمخاطر الشائعة، والامتثال عبر المواقع.',
    descriptionEn:
      'Combines core evacuation, fire readiness, common hazards, and compliance across sites.',
    focusAreas: [
      'Evacuation Drills',
      'Fire & First-Aid Readiness',
      'Electrical, Hot Work & Height',
      'Toolbox Talks & Induction',
    ],
    recommendedPpe: ['Safety Shoes', 'High-Vis Vest', 'ID Badge'],
    targetEvacuationSeconds: 180,
  },
  office: {
    id: 'office',
    labelAr: 'مكتبي وتجاري',
    labelEn: 'Office & Commercial',
    descriptionAr:
      'يركز على الإخلاء، والإسعافات الأولية، والسلامة الكهربائية المكتبية، وبيئة العمل.',
    descriptionEn:
      'Focuses on evacuation, fire/first aid, office electrical safety, and ergonomics.',
    focusAreas: [
      'Evacuation Drills',
      'Fire & First-Aid Readiness',
      'Office Electrical & Ergonomics',
      'Visitor & Contractor Induction',
    ],
    recommendedPpe: ['Visitor Badge', 'Ergonomic Setup'],
    targetEvacuationSeconds: 180,
  },
  industrial: {
    id: 'industrial',
    labelAr: 'صناعي وتصنيعي',
    labelEn: 'Industrial & Manufacturing',
    descriptionAr:
      'يركز على LOTO، والأعمال الساخنة، وفحص المعدات، والمواد الكيميائية ومناولتها.',
    descriptionEn:
      'Focuses on LOTO, hot work, equipment inspections, SDS chemicals, and handling.',
    focusAreas: [
      'Electrical Safety & LOTO',
      'Hot Work & Fire Watch',
      'Chemical Inventory & SDS',
      'Competency Passport & Handling',
    ],
    recommendedPpe: [
      'Safety Shoes',
      'Hard Hat',
      'Protective Gloves',
      'Eye Protection',
    ],
    targetEvacuationSeconds: 210,
  },
  construction: {
    id: 'construction',
    labelAr: 'إنشائي وبنية تحتية',
    labelEn: 'Construction & Infrastructure',
    descriptionAr:
      'يركز على العمل على الارتفاعات، والسقالات، والحفريات، وتصاريح العمل، والمعدات الثقيلة.',
    descriptionEn:
      'Focuses on working at height, scaffolding, excavations, PTW, and heavy equipment.',
    focusAreas: [
      'Working at Height & LOTO',
      'Hot Work & Daily PTW',
      'Stop Work Authority (SWA)',
      'Contractor Induction',
    ],
    recommendedPpe: [
      'Hard Hat',
      'Steel-Toe Boots',
      'Fall Harness',
      'High-Vis Vest',
    ],
    targetEvacuationSeconds: 240,
  },
  healthcare: {
    id: 'healthcare',
    labelAr: 'صحي ومختبري',
    labelEn: 'Healthcare & Labs',
    descriptionAr:
      'يركز على السلامة الكيميائية والمخبرية، والإخلاء الآمن، وجاهزية الإسعاف، والجولات القيادية.',
    descriptionEn:
      'Focuses on chemical/lab safety, safe evacuation, first-aid readiness, and leadership walks.',
    focusAreas: [
      'Chemical SDS & Spill Control',
      'Evacuation Drills',
      'First-Aid & Emergency Readiness',
      'Leadership Safety Walks',
    ],
    recommendedPpe: ['Protective Gown / Coat', 'Gloves', 'Eye Shield'],
    targetEvacuationSeconds: 180,
  },
};

const storageKey = (workspaceId: string, section: string) =>
  `mysafetypro_core_${workspaceId}_${section}`;

function readList<T>(workspaceId: string, section: string, fallback: T[]): T[] {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(storageKey(workspaceId, section));
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function writeList<T>(workspaceId: string, section: string, data: T[]): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(
    storageKey(workspaceId, section),
    JSON.stringify(data)
  );
}

export function getWorkspaceSector(workspaceId: string): SectorType {
  if (typeof window === 'undefined') return 'universal';
  const val = window.localStorage.getItem(
    `mysafetypro_sector_${workspaceId}`
  ) as SectorType | null;
  return val && SECTOR_PROFILES[val] ? val : 'universal';
}

export function setWorkspaceSector(workspaceId: string, sector: SectorType): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(`mysafetypro_sector_${workspaceId}`, sector);
  appendAuditLog({
    workspaceId,
    moduleName: 'Sector Engine',
    action: 'UPDATE_SECTOR_PROFILE',
    actorName: 'HSE System',
    actorRole: 'Safety Officer',
    details: `Sector set to ${sector}`,
  });
}

export function getLtiFreeDays(workspaceId: string): number {
  if (typeof window === 'undefined') return 120;
  const raw = window.localStorage.getItem(`mysafetypro_lti_days_${workspaceId}`);
  const parsed = raw ? Number(raw) : 120;
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 120;
}

export function setLtiFreeDays(workspaceId: string, days: number): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(
    `mysafetypro_lti_days_${workspaceId}`,
    String(Math.max(0, days))
  );
}

export function appendAuditLog(
  entry: Omit<AuditLogEntry, 'id' | 'timestampIso'>
): AuditLogEntry[] {
  const current = readList<AuditLogEntry>(entry.workspaceId, 'audit_trail', []);
  const next: AuditLogEntry[] = [
    {
      ...entry,
      id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestampIso: new Date().toISOString(),
    },
    ...current,
  ].slice(0, 200);
  writeList(entry.workspaceId, 'audit_trail', next);
  return next;
}

export function getAuditLogs(workspaceId: string): AuditLogEntry[] {
  return readList<AuditLogEntry>(workspaceId, 'audit_trail', []);
}

export function getStopWorkRecords(
  workspaceId: string
): StopWorkAuthorityRecord[] {
  return readList<StopWorkAuthorityRecord>(workspaceId, 'swa', []);
}

export function saveStopWorkRecords(
  workspaceId: string,
  items: StopWorkAuthorityRecord[]
): void {
  writeList(workspaceId, 'swa', items);
}