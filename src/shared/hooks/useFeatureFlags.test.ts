import { renderHook } from '@testing-library/react';
import { useFlags } from 'launchdarkly-react-client-sdk';

import { FeatureFlagDefaults } from 'shared/hooks/useFeatureFlags.const';

import { useFeatureFlags } from './useFeatureFlags';
import { getFeatureFlagDefaults } from './useFeatureFlags.utils';

// setupTests mocks this hook for every other test; these tests are about the hook itself.
vi.unmock('shared/hooks/useFeatureFlags');
vi.mock('launchdarkly-react-client-sdk', () => ({
  useFlags: vi.fn(() => ({})),
  useLDClient: vi.fn(() => undefined),
}));

const mockedUseFlags = vi.mocked(useFlags);
const renderFlags = () => renderHook(() => useFeatureFlags()).result.current.featureFlags;

describe('useFeatureFlags', () => {
  beforeEach(() => {
    // LaunchDarkly unconfigured or unreachable: the provider catches the failed initialization and has no flags.
    mockedUseFlags.mockReturnValue({});
    vi.stubEnv('REACT_APP_LAUNCHDARKLY_CLIENT_ID', 'a-client-id');
    vi.stubEnv('REACT_APP_FEATURE_FLAG_DEFAULTS', '');
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  test('with no flags from LaunchDarkly, every flag is its coded default', () => {
    expect(renderFlags()).toEqual(FeatureFlagDefaults);
    expect(renderFlags().enableScheduleModel).toBe(false);
  });

  test('with a LaunchDarkly client ID configured, REACT_APP_FEATURE_FLAG_DEFAULTS is ignored', () => {
    vi.stubEnv('REACT_APP_FEATURE_FLAG_DEFAULTS', '{"enableScheduleModel":true}');
    expect(renderFlags().enableScheduleModel).toBe(false);

    mockedUseFlags.mockReturnValue({ enableScheduleModel: true });
    expect(renderFlags().enableScheduleModel).toBe(true);
  });

  test('with no LaunchDarkly client ID, REACT_APP_FEATURE_FLAG_DEFAULTS turns a flag on', () => {
    vi.stubEnv('REACT_APP_LAUNCHDARKLY_CLIENT_ID', '');
    vi.stubEnv('REACT_APP_FEATURE_FLAG_DEFAULTS', '{"enableScheduleModel":true}');
    expect(renderFlags()).toEqual({ ...FeatureFlagDefaults, enableScheduleModel: true });
  });

  test('with no LaunchDarkly client ID and JSON that is not an object of flags, the coded defaults, with a warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.stubEnv('REACT_APP_LAUNCHDARKLY_CLIENT_ID', '');
    for (const localDefaults of ['{"enableScheduleModel":tru', '[true]', 'true', 'null']) {
      vi.stubEnv('REACT_APP_FEATURE_FLAG_DEFAULTS', localDefaults);
      expect([localDefaults, renderFlags()]).toEqual([localDefaults, FeatureFlagDefaults]);
    }
    expect(warn).toHaveBeenCalled();
  });
});

describe('getFeatureFlagDefaults', () => {
  test('reads only known flags with the coded default’s type', () => {
    expect(
      getFeatureFlagDefaults({
        clientId: '',
        localDefaults: '{"enableScheduleModel":true,"enableMfa":"no","notAFlag":true}',
      }),
    ).toEqual({ ...FeatureFlagDefaults, enableScheduleModel: true });
  });
  test('an unset client ID counts as unconfigured; an unset variable leaves the coded defaults', () => {
    expect(
      getFeatureFlagDefaults({ clientId: undefined, localDefaults: '{"enableScheduleModel":true}' })
        .enableScheduleModel,
    ).toBe(true);
    expect(getFeatureFlagDefaults({ clientId: undefined, localDefaults: undefined })).toBe(
      FeatureFlagDefaults,
    );
  });
});
