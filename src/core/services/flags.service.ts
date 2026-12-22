import { DEFAULT_FEATURE_FLAGS, type FeatureFlags } from '../flags/feature-flags';
import type { StoragePort } from '../ports/storage.port';

export const FEATURE_FLAGS_STORAGE_KEY = 'my_safety_pro:feature_flags:v1';

export async function loadFeatureFlags(storage?: StoragePort): Promise<FeatureFlags> {
  if (!storage) return { ...DEFAULT_FEATURE_FLAGS };

  try {
    const raw = await storage.getItem(FEATURE_FLAGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_FEATURE_FLAGS };
    const parsed = JSON.parse(raw) as Partial<FeatureFlags>;
    return {
      ...DEFAULT_FEATURE_FLAGS,
      ...parsed,
      // Keep Pi integration explicitly gated unless enabled by caller
      piIntegration:
        typeof parsed.piIntegration === 'boolean'
          ? parsed.piIntegration
          : DEFAULT_FEATURE_FLAGS.piIntegration,
    };
  } catch {
    return { ...DEFAULT_FEATURE_FLAGS };
  }
}