'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { flushSyncQueue, getPendingQueueCount, SyncEntityType } from '../lib/offlineSyncQueue';
import { upsertDrillLog } from '../lib/safetySync';

interface SyncQueueBarProps {
  onSynced?: () => void;
}

export function SyncQueueBar({ onSynced }: SyncQueueBarProps) {
  const [pendingCount, setPendingCount] = useState<number>(0);
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [statusMsg, setStatusMsg] = useState<string>('');

  const refreshCount = useCallback(() => {
    setPendingCount(getPendingQueueCount());
    if (typeof navigator !== 'undefined') {
      setIsOnline(navigator.onLine);
    }
  }, []);

  useEffect(() => {
    refreshCount();
    const onStorage = () => refreshCount();
    const onOnline = () => {
      setIsOnline(true);
      refreshCount();
    };
    const onOffline = () => {
      setIsOnline(false);
      refreshCount();
    };
    const timer = window.setInterval(refreshCount, 3000);
    window.addEventListener('storage', onStorage);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [refreshCount]);

  const handleSyncNow = async () => {
    if (isSyncing) return;
    setIsSyncing(true);
    setStatusMsg('');
    try {
      const handlers: Partial<Record<SyncEntityType, (p: Record<string, unknown>) => Promise<void>>> = {
        evacuation_drill: async (payload) => {
          const res = await upsertDrillLog(payload as never);
          if ((res as { error?: unknown } | null)?.error) {
            throw new Error('upsertDrillLog returned error');
          }
        },
      };
      const result = await flushSyncQueue(handlers);
      refreshCount();
      setStatusMsg('Synced ' + result.synced + ' / Pending ' + result.remaining);
      if (result.synced > 0 && onSynced) onSynced();
    } finally {
      setIsSyncing(false);
    }
  };

  if (pendingCount === 0 && isOnline && !statusMsg) return null;

  return (
    <div className='mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm'>
      <div className='flex items-center gap-2'>
        <span className={isOnline ? 'h-2.5 w-2.5 rounded-full bg-emerald-500' : 'h-2.5 w-2.5 rounded-full bg-rose-500'} />
        <span>
          {isOnline ? 'Online' : 'Offline'} - Pending sync: <strong>{pendingCount}</strong>
        </span>
        {statusMsg ? <span className='text-xs opacity-80'>({statusMsg})</span> : null}
      </div>
      <button
        type='button'
        onClick={handleSyncNow}
        disabled={isSyncing || !isOnline || pendingCount === 0}
        className='rounded-md bg-amber-600 px-3 py-1 text-xs font-medium text-white disabled:cursor-not-allowed disabled:opacity-50'
      >
        {isSyncing ? 'Syncing...' : 'Sync Now'}
      </button>
    </div>
  );
}
