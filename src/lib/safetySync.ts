import { supabase } from './supabase';

export { supabase };
export const DEFAULT_WORKSPACE_SLUG = 'workspace1';

export type AuditAction =
  | 'insert'
  | 'upsert'
  | 'select'
  | 'drill_complete'
  | 'export_csv'
  | 'export_json'
  | 'status_change';

export type OrgUnitType =
  | 'company'
  | 'site'
  | 'management'
  | 'safety'
  | 'environment'
  | 'audit'
  | 'archive'
  | 'library'
  | 'hr'
  | 'accounting'
  | 'legal'
  | 'it'
  | 'security'
  | 'housekeeping'
  | 'engineering'
  | 'maintenance_general'
  | 'maintenance_preventive'
  | 'production'
  | 'quality'
  | 'rnd'
  | 'clinic'
  | 'warehouse'
  | 'yard'
  | 'logistics'
  | 'supply_chain'
  | 'procurement'
  | 'procurement_local'
  | 'procurement_foreign'
  | 'distribution'
  | 'export'
  | 'marketing'
  | 'sales'
  | 'customer_service'
  | 'public_relations'
  | 'other';

export interface OrgUnitRecord {
  id: string;
  workspace_slug: string;
  parent_id: string | null;
  code: string;
  name: string;
  unit_type: OrgUnitType;
  is_active: boolean;
  sort_order: number;
  metadata?: Record<string, unknown>;
}

export async function logAudit(params: {
  action: AuditAction;
  entityType: string;
  entityId?: string;
  actorName?: string;
  metadata?: Record<string, unknown>;
  workspaceSlug?: string;
}) {
  const { error } = await supabase.from('audit_logs').insert({
    workspace_slug: params.workspaceSlug ?? DEFAULT_WORKSPACE_SLUG,
    actor_name: params.actorName ?? null,
    action: params.action,
    entity_type: params.entityType,
    entity_id: params.entityId ?? null,
    metadata: params.metadata ?? {},
  });
  if (error) console.warn('Audit log skipped:', error.message);
}

export async function fetchOrgUnits(workspaceSlug = DEFAULT_WORKSPACE_SLUG): Promise<OrgUnitRecord[]> {
  const { data, error } = await supabase
    .from('org_units')
    .select('*')
    .eq('workspace_slug', workspaceSlug)
    .eq('is_active', true)
    .order('sort_order', { ascending: true });
  if (error) throw error;
  return (data ?? []) as OrgUnitRecord[];
}

export async function upsertOrgUnit(unit: {
  code: string;
  name: string;
  unit_type: OrgUnitType;
  parent_id?: string | null;
  sort_order?: number;
  metadata?: Record<string, unknown>;
  workspace_slug?: string;
}) {
  const payload = {
    workspace_slug: unit.workspace_slug ?? DEFAULT_WORKSPACE_SLUG,
    parent_id: unit.parent_id ?? null,
    code: unit.code,
    name: unit.name,
    unit_type: unit.unit_type,
    is_active: true,
    sort_order: unit.sort_order ?? 100,
    metadata: unit.metadata ?? {},
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from('org_units')
    .upsert(payload, { onConflict: 'workspace_slug,code' })
    .select()
    .single();
  if (error) throw error;

  await logAudit({
    action: 'upsert',
    entityType: 'org_units',
    entityId: data.id,
    metadata: { code: unit.code, unit_type: unit.unit_type },
    workspaceSlug: payload.workspace_slug,
  });

  return data as OrgUnitRecord;
}

export async function seedSectorOrgUnits(
  sector: 'industrial' | 'commercial' | 'logistics' | 'general' = 'industrial',
  workspaceSlug = DEFAULT_WORKSPACE_SLUG
) {
  const { error } = await supabase.rpc('seed_sector_org_units', {
    p_workspace_slug: workspaceSlug,
    p_sector: sector,
  });
  if (error) throw error;
}

export async function fetchEvacuationPlans(workspaceSlug = DEFAULT_WORKSPACE_SLUG) {
  const { data, error } = await supabase
    .from('evacuation_plans')
    .select('*')
    .eq('workspace_slug', workspaceSlug)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function upsertEvacuationPlan(plan: {
  code: string;
  area_name: string;
  assembly_point: string;
  warden_name: string;
  alarm_type: string;
  scenario?: string;
  status?: 'Active' | 'Draft' | 'Archived';
  unit_id?: string | null;
  client_record_id?: string;
  workspace_slug?: string;
}) {
  const payload = {
    workspace_slug: plan.workspace_slug ?? DEFAULT_WORKSPACE_SLUG,
    unit_id: plan.unit_id ?? null,
    code: plan.code,
    area_name: plan.area_name,
    assembly_point: plan.assembly_point,
    warden_name: plan.warden_name,
    alarm_type: plan.alarm_type,
    scenario: plan.scenario ?? null,
    status: plan.status ?? 'Active',
    client_record_id: plan.client_record_id ?? plan.code,
    sync_status: 'synced',
    synced_at: new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from('evacuation_plans')
    .upsert(payload, { onConflict: 'workspace_slug,code' })
    .select()
    .single();
  if (error) throw error;

  await logAudit({
    action: 'upsert',
    entityType: 'evacuation_plans',
    entityId: data.id,
    metadata: { code: plan.code, status: payload.status, unit_id: payload.unit_id },
    workspaceSlug: payload.workspace_slug,
  });

  return data;
}

export async function upsertDrillLog(drill: {
  plan_code: string;
  plan_id?: string | null;
  unit_id?: string | null;
  target_sec: number;
  elapsed_sec: number;
  overtime_sec: number;
  total_count: number;
  accounted_count: number;
  missing_count: number;
  absent_count: number;
  debrief_notes?: string;
  client_record_id: string;
  workspace_slug?: string;
}) {
  const payload = {
    workspace_slug: drill.workspace_slug ?? DEFAULT_WORKSPACE_SLUG,
    plan_id: drill.plan_id ?? null,
    unit_id: drill.unit_id ?? null,
    plan_code: drill.plan_code,
    target_sec: drill.target_sec,
    elapsed_sec: drill.elapsed_sec,
    overtime_sec: drill.overtime_sec,
    total_count: drill.total_count,
    accounted_count: drill.accounted_count,
    missing_count: drill.missing_count,
    absent_count: drill.absent_count,
    debrief_notes: drill.debrief_notes ?? null,
    client_record_id: drill.client_record_id,
    sync_status: 'synced',
    synced_at: new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from('drill_logs')
    .upsert(payload, { onConflict: 'workspace_slug,client_record_id' })
    .select()
    .single();
  if (error) throw error;

  await logAudit({
    action: 'drill_complete',
    entityType: 'drill_logs',
    entityId: data.id,
    metadata: { plan_code: drill.plan_code, elapsed_sec: drill.elapsed_sec, unit_id: drill.unit_id },
    workspaceSlug: payload.workspace_slug,
  });

  return data;
}
