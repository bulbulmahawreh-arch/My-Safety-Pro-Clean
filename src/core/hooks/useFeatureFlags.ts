'use client';

import { useCallback, useEffect, useState } from 'react';
import { LocalStorageAdapter } from '../adapters/local-storage.adapter';
import { DEFAULT_FEATURE_FLAGS, type FeatureFlags } from '../flags/feature-flags';
import { loadFeatureFlags } from '../services/flags.service';

const storage = new LocalStorageAdapter();

export function useFeatureFlags() {
  const [flags, setFlags] = useState<FeatureFlags>(DEFAULT_FEATURE_FLAGS);
  const [isLoaded, setIsLoaded] = useState(false);

  const reloadFlags = useCallback(async () => {
    const next = await loadFeatureFlags(storage);
    setFlags(next);
    setIsLoaded(true);
  }, []);

  useEffect(() => {
    void reloadFlags();
  }, [reloadFlags]);

  return { flags, isLoaded, reloadFlags };
}