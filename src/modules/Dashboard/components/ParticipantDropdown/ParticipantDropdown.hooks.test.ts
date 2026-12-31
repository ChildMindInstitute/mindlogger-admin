import {
  mockedAppletId,
  mockedCurrentWorkspace,
  mockedFullParticipant1,
  mockedOwnerId,
} from 'shared/mock';
import { ParticipantStatus } from 'modules/Dashboard/types';
import { initialStateData } from 'shared/state';
import { renderHookWithProviders } from 'shared/utils/renderHookWithProviders';
import { mockGetRequestResponses, mockSuccessfulHttpResponse } from 'shared/utils/axios-mocks';

import { useParticipantDropdown } from './ParticipantDropdown.hooks';

const preloadedState = {
  workspaces: {
    workspaces: initialStateData,
    currentWorkspace: { ...initialStateData, ...mockedCurrentWorkspace },
    roles: initialStateData,
    workspacesRoles: initialStateData,
  },
};

describe('useParticipantDropdown', () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  test('handleSearch returns results without keeping the search subscribed', async () => {
    mockGetRequestResponses({
      [`/workspaces/${mockedOwnerId}/applets/${mockedAppletId}/respondents`]:
        mockSuccessfulHttpResponse({ result: [mockedFullParticipant1], count: 1 }),
    });

    const { result, store } = renderHookWithProviders(
      () =>
        useParticipantDropdown({
          appletId: mockedAppletId,
          includePendingAccounts: true,
          skip: true,
        }),
      { preloadedState },
    );

    const options = await result.current.handleSearch('resp', {
      fullParticipant: true,
      limitedParticipant: false,
      team: false,
      anonymousParticipant: false,
      pendingInvitedParticipant: true,
    });

    expect(options.map(({ id }) => id)).toEqual([mockedFullParticipant1.details[0].subjectId]);
    // A leftover subscription would get refetched on every participant list invalidation
    const subscriptions = Object.values(store.getState().api.subscriptions);
    expect(subscriptions.every((subscription) => !Object.keys(subscription ?? {}).length)).toBe(
      true,
    );
  });

  test('handleSearch refetches a repeated search instead of using the cached result', async () => {
    // First search sees a pending invite, the repeat sees it accepted
    let isAccepted = false;
    mockGetRequestResponses({
      [`/workspaces/${mockedOwnerId}/applets/${mockedAppletId}/respondents`]: () =>
        mockSuccessfulHttpResponse({
          result: [
            {
              ...mockedFullParticipant1,
              status: isAccepted ? ParticipantStatus.Invited : ParticipantStatus.Pending,
            },
          ],
          count: 1,
        }),
    });

    const { result } = renderHookWithProviders(
      () => useParticipantDropdown({ appletId: mockedAppletId, skip: true }),
      { preloadedState },
    );
    const searchTypes = { fullParticipant: true };

    expect(await result.current.handleSearch('resp', searchTypes)).toEqual([]);

    isAccepted = true;
    const options = await result.current.handleSearch('resp', searchTypes);

    expect(options.map(({ id }) => id)).toEqual([mockedFullParticipant1.details[0].subjectId]);
  });

  test('handleSearch keeps full accounts when limited accounts are included', async () => {
    mockGetRequestResponses({
      // Mirrors the BE: shell=true returns limited accounts only
      [`/workspaces/${mockedOwnerId}/applets/${mockedAppletId}/respondents`]: (params) =>
        mockSuccessfulHttpResponse({
          result: params.shell ? [] : [mockedFullParticipant1],
          count: params.shell ? 0 : 1,
        }),
    });

    const { result } = renderHookWithProviders(
      () => useParticipantDropdown({ appletId: mockedAppletId, skip: true }),
      { preloadedState },
    );

    const options = await result.current.handleSearch('resp', {
      fullParticipant: true,
      limitedParticipant: true,
    });

    expect(options.map(({ id }) => id)).toEqual([mockedFullParticipant1.details[0].subjectId]);
  });
});
