import { useMemo } from 'react';
import { useFlags, useLDClient } from 'launchdarkly-react-client-sdk';

import { FeatureFlagDefaults } from 'shared/hooks/useFeatureFlags.const';
import { getFeatureFlagDefaults } from 'shared/hooks/useFeatureFlags.utils';
import { FeatureFlags } from 'shared/types/featureFlags';

/**
 * Internal wrapper for LaunchDarkly's hooks and flags.
 */
export const useFeatureFlags = () => {
  const ldClient = useLDClient();
  const flags = useFlags();

  /**
   * Resets the active context back to an anonymous user account.
   */
  const resetLDContext = () => {
    ldClient?.identify({
      kind: 'user',
      anonymous: true,
    });
  };

  const featureFlags = useMemo(() => {
    const keys = Object.keys(FeatureFlagDefaults) as (keyof typeof FeatureFlagDefaults)[];
    // The coded defaults, or with no LaunchDarkly client ID, REACT_APP_FEATURE_FLAG_DEFAULTS over them.
    const defaults = getFeatureFlagDefaults();
    const features: FeatureFlags = {};
    keys.forEach((key) => (features[key] = flags[key] ?? defaults[key]));

    return features;
  }, [flags]);

  return { resetLDContext, featureFlags };
};
