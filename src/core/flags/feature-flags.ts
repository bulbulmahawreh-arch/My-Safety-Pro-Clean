export type FeatureFlags = {
  classicLightGrid: boolean;
  offlineQueue: boolean;
  auditTrail: boolean;
  conflictDetection: boolean;
  teamGeoTracking: boolean;
  piIntegration: boolean;
};

export const DEFAULT_FEATURE_FLAGS: FeatureFlags = {
  classicLightGrid: true,
  offlineQueue: true,
  auditTrail: true,
  conflictDetection: false,
  teamGeoTracking: false,
  piIntegration: false,
};