export type SyncEntityType = 'safety' | 'clinic' | 'evacuation_drill';

export interface QueuedSyncItem<T = Record<string, unknown>> {
  id: string;
  entity: SyncEntityType;
  payload: T;
  createdAt: string;
  attempts: number;
  lastError?: string;
}

const KEY = 'msp_offline_sync_queue_v1';

function canUseStorage(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

export function readSyncQueue(): QueuedSyncItem[] {
  if (!canUseStorage()) return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as QueuedSyncItem[]) : [];
  } catch {
    return [];
  }
}

export function writeSyncQueue(items: QueuedSyncItem[]): void {
  if (!canUseStorage()) return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(items.slice(0, 200)));
  } catch {
    // ignore storage quota errors
  }
}

export function enqueueSyncItem<T>(
  entity: SyncEntityType,
  id: string,
  payload: T,
  lastError?: string
): QueuedSyncItem[] {
  const cleanId = String(id || '').trim() || `${entity}-${Date.now()}`;
  const current = readSyncQueue();
  const existing = current.find((item) => item.entity === entity && item.id === cleanId);

  const nextItem: QueuedSyncItem<T> = {
    id: cleanId,
    entity,
    payload,
    createdAt: existing?.createdAt || new Date().toISOString(),
    attempts: (existing?.attempts || 0) + 1,
    lastError,
  };

  const map = new Map<string, QueuedSyncItem>();
  for (const item of current) {
    map.set(`${item.entity}:${item.id}`, item);
  }
  map.set(`${entity}:${cleanId}`, nextItem as QueuedSyncItem);

  const next = Array.from(map.values());
  writeSyncQueue(next);
  return next;
}

export function removeQueuedSyncItem(entity: SyncEntityType, id: string): QueuedSyncItem[] {
  const next = readSyncQueue().filter((item) => !(item.entity === entity && item.id === id));
  writeSyncQueue(next);
  return next;
}

export function getPendingQueueCount(): number {
  return readSyncQueue().length;
}

export async function flushSyncQueue(
  handlers: Partial<Record<SyncEntityType, (payload: Record<string, unknown>) => Promise<void>>>
): Promise<{ synced: number; remaining: number }> {
  const queue = readSyncQueue();
  let synced = 0;

  for (const item of queue) {
    const handler = handlers[item.entity];
    if (!handler) continue;
    try {
      await handler(item.payload as Record<string, unknown>);
      removeQueuedSyncItem(item.entity, item.id);
      synced += 1;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err ?? 'sync failed');
      enqueueSyncItem(item.entity, item.id, item.payload, msg);
    }
  }

  return { synced, remaining: getPendingQueueCount() };
}
