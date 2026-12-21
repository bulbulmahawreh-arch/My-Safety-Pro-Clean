export type SyncResult<T> = {
  ok: boolean;
  source: 'supabase' | 'local';
  data?: T;
  error?: string;
};

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidUuid(value?: string | null): value is string {
  if (!value) return false;
  return UUID_REGEX.test(value.trim());
}

export function canSyncWorkspace(workspaceId?: string | null): boolean {
  return isValidUuid(workspaceId);
}

export function toNullableWorkspaceUuid(
  workspaceId?: string | null
): string | null {
  return isValidUuid(workspaceId) ? workspaceId.trim() : null;
}