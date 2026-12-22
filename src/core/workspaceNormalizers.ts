export function asArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

export function asRecord<T extends Record<string, unknown>>(value: unknown): T {
  return value && typeof value === 'object' ? (value as T) : ({} as T);
}

export interface WorkspaceSnapshotRows<
  TDepartment = unknown,
  TZone = unknown,
  TVehicle = unknown,
  TPermit = unknown,
  TAlarm = unknown,
  TTraining = unknown,
  TRisk = unknown,
> {
  departments: TDepartment[];
  zones: TZone[];
  vehicles: TVehicle[];
  permits: TPermit[];
  alarms: TAlarm[];
  trainings: TTraining[];
  risks: TRisk[];
}

export function normalizeWorkspaceSnapshotRows(input: {
  deptRows: unknown;
  zoneRows: unknown;
  vehicleRows: unknown;
  permitRows: unknown;
  alarmRows: unknown;
  trainingRows: unknown;
  riskRows: unknown;
}): WorkspaceSnapshotRows {
  return {
    departments: asArray(input.deptRows),
    zones: asArray(input.zoneRows),
    vehicles: asArray(input.vehicleRows),
    permits: asArray(input.permitRows),
    alarms: asArray(input.alarmRows),
    trainings: asArray(input.trainingRows),
    risks: asArray(input.riskRows),
  };
}
export function extractClinicLogs(result: unknown): unknown[] {
  if (Array.isArray(result)) return result;
  if (result && typeof result === 'object' && 'logs' in result) {
    const logs = (result as { logs?: unknown }).logs;
    return Array.isArray(logs) ? logs : [];
  }
  return [];
}
export function extractSafetyRecords(result: unknown): unknown[] {
  if (Array.isArray(result)) return result;
  if (result && typeof result === 'object' && 'records' in result) {
    const records = (result as { records?: unknown }).records;
    return Array.isArray(records) ? records : [];
  }
  return [];
}