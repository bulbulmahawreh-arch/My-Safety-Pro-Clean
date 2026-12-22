import { supabase } from '../lib/supabase';
import { toNullableWorkspaceUuid } from './syncContract';

export type SafetySeverity = 'Low' | 'Medium' | 'High' | 'Critical';
export type SafetyStatus = 'Open' | 'In Progress' | 'Closed';
export type ClinicStatus = 'Open' | 'In Progress' | 'Closed';

export interface SafetyRecordInput {
  id?: string;
  referenceCode?: string;
  reference_code?: string;
  zoneName?: string;
  zone_name?: string;
  hazardTitle?: string;
  hazard_title?: string;
  severity?: SafetySeverity | string;
  status?: SafetyStatus | string;
  correctiveAction?: string;
  corrective_action?: string;
  workspaceId?: string | null;
  workspace_id?: string | null;
  createdAt?: string;
  created_at?: string;
}

export interface SafetyRecordInsertPayload {
  reference_code: string;
  zone_name: string;
  hazard_title: string;
  severity: SafetySeverity;
  status: SafetyStatus;
  corrective_action: string;
  workspace_id: string | null;
}

export interface ClinicLogInput {
  id?: string;
  referenceCode?: string;
  reference_code?: string;
  zoneName?: string;
  zone_name?: string;
  title?: string;
  description?: string;
  status?: ClinicStatus | string;
  workspaceId?: string | null;
  workspace_id?: string | null;
}

export interface WorkspaceItem {
  id: string;
  name: string;
  slug: string;
  role?: string;
}

const ALLOWED_SEVERITIES: SafetySeverity[] = [
  'Low',
  'Medium',
  'High',
  'Critical',
];

const ALLOWED_STATUSES: SafetyStatus[] = ['Open', 'In Progress', 'Closed'];

// عدّل هذه القائمة فقط لتطابق أعمدة جدول public.safety_records الفعلية
const ALLOWED_SAFETY_RECORD_KEYS = new Set<keyof SafetyRecordInsertPayload>([
  'reference_code',
  'zone_name',
  'hazard_title',
  'severity',
  'status',
  'corrective_action',
  'workspace_id',
]);

function normalizeSeverity(value?: string): SafetySeverity {
  if (value && ALLOWED_SEVERITIES.includes(value as SafetySeverity)) {
    return value as SafetySeverity;
  }
  return 'Medium';
}

function normalizeStatus(value?: string): SafetyStatus {
  if (value && ALLOWED_STATUSES.includes(value as SafetyStatus)) {
    return value as SafetyStatus;
  }
  return 'Open';
}

function sanitizePayload(
  raw: Record<string, unknown>
): SafetyRecordInsertPayload {
  const entries = Object.entries(raw).filter(
    ([key, value]) =>
      ALLOWED_SAFETY_RECORD_KEYS.has(key as keyof SafetyRecordInsertPayload) &&
      value !== undefined
  );
  const payload: Partial<SafetyRecordInsertPayload> = {};
  for (const [key, value] of entries) {
    Reflect.set(payload, key, value);
  }
  return payload as SafetyRecordInsertPayload;
}

export function toSafetyRecordPayload(
  record: SafetyRecordInput
): SafetyRecordInsertPayload {
  const rawPayload: Record<string, unknown> = {
    reference_code: String(
      record.reference_code ?? record.referenceCode ?? ''
    ).trim(),
    zone_name: String(record.zone_name ?? record.zoneName ?? '').trim(),
    hazard_title: String(
      record.hazard_title ?? record.hazardTitle ?? ''
    ).trim(),
    severity: normalizeSeverity(record.severity),
    status: normalizeStatus(record.status),
    corrective_action: String(
      record.corrective_action ?? record.correctiveAction ?? ''
    ).trim(),
    workspace_id: toNullableWorkspaceUuid(
      record.workspace_id ?? record.workspaceId ?? null
    ),
  };

  return sanitizePayload(rawPayload);
}

export async function createSafetyRecord(record: SafetyRecordInput) {
  const payload = toSafetyRecordPayload(record);

  const { data, error } = await supabase
    .from('safety_records')
    .insert(payload)
    .select()
    .single();

  if (error) {
    throw error;
  }

  return data;
}

// توافقية كاملة مع الواجهة الحالية (page.tsx و SafetyRecordsTab.tsx)
export const addSafetyRecord = createSafetyRecord;
export const saveSafetyRecord = createSafetyRecord;
export const upsertSafetyRecord = createSafetyRecord;

async function safeSelectTable<T = Record<string, unknown>>(
  tableName: string,
  workspaceId?: string | null
): Promise<T[]> {
  try {
    let query = supabase.from(tableName).select('*');
    const validWorkspaceId = toNullableWorkspaceUuid(workspaceId);
    if (validWorkspaceId) {
      query = query.eq('workspace_id', validWorkspaceId);
    }
    const { data, error } = await query;
    if (error || !Array.isArray(data)) {
      return [];
    }
    return data as T[];
  } catch {
    return [];
  }
}

export async function loadSafetyRecords(workspaceId?: string | null) {
  return safeSelectTable('safety_records', workspaceId);
}

export async function loadDepartments(workspaceId?: string | null) {
  return safeSelectTable('departments', workspaceId);
}

export async function loadZones(workspaceId?: string | null) {
  return safeSelectTable('zones', workspaceId);
}

export async function loadVehicleInspections(workspaceId?: string | null) {
  return safeSelectTable('vehicle_inspections', workspaceId);
}

export async function loadWorkPermits(workspaceId?: string | null) {
  return safeSelectTable('work_permits', workspaceId);
}

export async function loadFireAlarms(workspaceId?: string | null) {
  return safeSelectTable('fire_alarms', workspaceId);
}

export async function loadTrainingSessions(workspaceId?: string | null) {
  return safeSelectTable('training_sessions', workspaceId);
}

export async function loadRiskAssessments(workspaceId?: string | null) {
  return safeSelectTable('risk_assessments', workspaceId);
}

export async function loadUserWorkspaces() {
  return safeSelectTable('user_workspaces');
}

export async function loadClinicLogs(workspaceId?: string | null) {
  return safeSelectTable('clinic_logs', workspaceId);
}

export async function updateSafetyStatus(
  id: string,
  status: SafetyStatus,
  workspaceId?: string | null
) {
  const payload: Record<string, unknown> = { status };
  const validWorkspaceId = toNullableWorkspaceUuid(workspaceId);

  let query = supabase
    .from('safety_records')
    .update(payload)
    .eq('id', id);

  if (validWorkspaceId) {
    query = query.eq('workspace_id', validWorkspaceId);
  }

  const { data, error } = await query.select().single();
  if (error) {
    throw error;
  }
  return data;
}

export async function deleteSafetyRecord(
  id: string,
  workspaceId?: string | null
) {
  const validWorkspaceId = toNullableWorkspaceUuid(workspaceId);
  let query = supabase.from('safety_records').delete().eq('id', id);
  if (validWorkspaceId) {
    query = query.eq('workspace_id', validWorkspaceId);
  }
  const { error } = await query;
  if (error) {
    throw error;
  }
  return loadSafetyRecords(workspaceId);
}

export async function addClinicLog(
  entry: ClinicLogInput,
  workspaceId?: string | null
) {
  const targetWorkspaceId = toNullableWorkspaceUuid(
    entry.workspace_id ?? entry.workspaceId ?? workspaceId ?? null
  );
  const payload: Record<string, unknown> = {
    reference_code: String(entry.reference_code ?? entry.referenceCode ?? '').trim(),
    zone_name: String(entry.zone_name ?? entry.zoneName ?? '').trim(),
    title: String(entry.title ?? '').trim(),
    description: String(entry.description ?? '').trim(),
    status: (entry.status as ClinicStatus) || 'Open',
    workspace_id: targetWorkspaceId,
  };

  const { error } = await supabase.from('clinic_logs').insert(payload);
  if (error) {
    throw error;
  }
  return loadClinicLogs(targetWorkspaceId);
}

export async function updateClinicStatus(
  id: string,
  status: ClinicStatus,
  workspaceId?: string | null
) {
  const validWorkspaceId = toNullableWorkspaceUuid(workspaceId);
  let query = supabase
    .from('clinic_logs')
    .update({ status })
    .eq('id', id);
  if (validWorkspaceId) {
    query = query.eq('workspace_id', validWorkspaceId);
  }
  const { error } = await query;
  if (error) {
    throw error;
  }
  return loadClinicLogs(workspaceId);
}

export async function deleteClinicLog(
  id: string,
  workspaceId?: string | null
) {
  const validWorkspaceId = toNullableWorkspaceUuid(workspaceId);
  let query = supabase.from('clinic_logs').delete().eq('id', id);
  if (validWorkspaceId) {
    query = query.eq('workspace_id', validWorkspaceId);
  }
  const { error } = await query;
  if (error) {
    throw error;
  }
  return loadClinicLogs(workspaceId);
}

export async function createWorkspace(name: string): Promise<WorkspaceItem | null> {
  const cleanName = name.trim();
  if (!cleanName) return null;

  const slug =
    cleanName
      .toLowerCase()
      .replace(/[^a-z0-9\u0600-\u06ff]+/g, '-')
      .replace(/^-|-$/g, '') || 'workspace';

  const { data, error } = await supabase
    .from('user_workspaces')
    .insert({ name: cleanName, slug })
    .select()
    .single();

  if (error || !data) {
    return null;
  }

  return {
    id: String((data as Record<string, unknown>).id ?? ''),
    name: String((data as Record<string, unknown>).name ?? cleanName),
    slug: String((data as Record<string, unknown>).slug ?? slug),
    role: 'owner',
  };
}

async function safeSaveTable<T>(
  tableName: string,
  items: T[]
): Promise<T[]> {
  if (!Array.isArray(items)) return [];
  const validItems = items.filter(
    (item): item is T & { id: string } =>
      Boolean(item && typeof item === 'object' && 'id' in item && (item as { id?: unknown }).id)
  );
  if (validItems.length === 0) return items;
  try {
    const { error } = await supabase.from(tableName).upsert(validItems as never[]);
    if (error) {
      return items;
    }
    return items;
  } catch {
    return items;
  }
}

export async function saveDepartments<T = unknown>(items: T[]): Promise<T[]> {
  return safeSaveTable('departments', items);
}

export async function saveZones<T = unknown>(items: T[]): Promise<T[]> {
  return safeSaveTable('zones', items);
}

export async function saveVehicleInspections<T = unknown>(items: T[]): Promise<T[]> {
  return safeSaveTable('vehicle_inspections', items);
}

export async function saveWorkPermits<T = unknown>(items: T[]): Promise<T[]> {
  return safeSaveTable('work_permits', items);
}

export async function saveFireAlarms<T = unknown>(items: T[]): Promise<T[]> {
  return safeSaveTable('fire_alarms', items);
}

export async function saveTrainingSessions<T = unknown>(items: T[]): Promise<T[]> {
  return safeSaveTable('training_sessions', items);
}

export async function saveRiskAssessments<T = unknown>(items: T[]): Promise<T[]> {
  return safeSaveTable('risk_assessments', items);
}