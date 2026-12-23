import { FeatureFlagDefaults } from 'shared/hooks/useFeatureFlags.const';
import { FeatureFlags } from 'shared/types/featureFlags';

type FeatureFlagEnv = {
  /** REACT_APP_LAUNCHDARKLY_CLIENT_ID */
  clientId?: string;
  /** REACT_APP_FEATURE_FLAG_DEFAULTS */
  localDefaults?: string;
};

const readEnv = (): FeatureFlagEnv => ({
  clientId: import.meta.env.REACT_APP_LAUNCHDARKLY_CLIENT_ID,
  localDefaults: import.meta.env.REACT_APP_FEATURE_FLAG_DEFAULTS,
});

/**
 * The values flags fall back to when LaunchDarkly has none: the coded defaults, or, only when no LaunchDarkly client
 * ID is configured (REACT_APP_LAUNCHDARKLY_CLIENT_ID empty or unset), the coded defaults overridden by
 * REACT_APP_FEATURE_FLAG_DEFAULTS, JSON such as {"enableScheduleModel":true}. That lets a local or demo stack turn a
 * flag on without LaunchDarkly. With a client ID configured the variable is ignored. Keys that aren't known flags, or
 * values whose type differs from the coded default's, are ignored; anything but a JSON object is ignored with a
 * console warning.
 */
export const getFeatureFlagDefaults = (
  { clientId, localDefaults }: FeatureFlagEnv = readEnv(),
): FeatureFlags => {
  if (clientId || !localDefaults) return FeatureFlagDefaults;

  try {
    const parsed: unknown = JSON.parse(localDefaults);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('not a JSON object');
    }
    const overrides = Object.fromEntries(
      Object.entries(parsed).filter(
        ([key, value]) =>
          key in FeatureFlagDefaults &&
          typeof value === typeof FeatureFlagDefaults[key as keyof FeatureFlags],
      ),
    );

    return { ...FeatureFlagDefaults, ...overrides };
  } catch (error) {
    console.warn(
      'REACT_APP_FEATURE_FLAG_DEFAULTS is ignored: it must be a JSON object of flag values.',
      error,
    );

    return FeatureFlagDefaults;
  }
};
