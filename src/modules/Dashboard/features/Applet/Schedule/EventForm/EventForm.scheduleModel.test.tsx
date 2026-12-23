// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-nocheck
// The event form with enableScheduleModel off (exactly as before) and on (the Iteration 3/4 Availability tab), through
// the create and edit popups.
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axios from 'axios';

import { renderWithProviders } from 'shared/utils/renderWithProviders';
import { initialStateData } from 'redux/modules';
import { mockedCurrentWorkspace } from 'shared/mock';
import { page } from 'resources';
import { JEST_TEST_TIMEOUT } from 'shared/consts';
import { calendarEvents } from 'modules/Dashboard/state';
import { useFeatureFlags } from 'shared/hooks/useFeatureFlags';
import { mockSuccessfulHttpResponse } from 'shared/utils/axios-mocks';

import { CreateEventPopup } from '../CreateEventPopup';
import { EditEventPopup } from '../EditEventPopup';

const mockAppletId = 'a341e3d7-0170-4894-8823-798c58456130';
const mockActivityId = '96d889e2-2264-4e76-8c60-744600e770fe';
const mockEventId = '8a0a2abd-d8e2-4fb6-91bb-65aecfc5396a';
// A Monday.
const mockDefaultStartDate = new Date(2024, 2, 18);

const preloadedState = {
  workspaces: {
    workspaces: initialStateData,
    currentWorkspace: { ...initialStateData, ...mockedCurrentWorkspace },
  },
  calendarEvents: {
    alwaysAvailableVisible: { data: true },
    scheduledVisible: { data: true },
    createEventsData: {
      data: [
        {
          activityOrFlowId: mockActivityId,
          eventId: mockEventId,
          activityOrFlowName: 'Mock Activity 1',
          periodicityType: 'WEEKLY',
          selectedDate: '2024-03-18',
          startDate: '2024-03-18',
          endDate: '2024-12-31',
          startTime: '10:00:00',
          endTime: '12:00:00',
          isAlwaysAvailable: false,
          colors: ['#0b6e99', 'rgba(11, 110, 153, 0.3)'],
          flowId: null,
          nextYearDateString: null,
          currentYear: 2024,
          oneTimeCompletion: null,
          accessBeforeSchedule: false,
          timerType: 'NOT_SET',
          timer: null,
          notification: null,
        },
      ],
    },
  },
  applet: {
    applet: {
      data: {
        result: {
          displayName: 'Mock Applet',
          id: mockAppletId,
          version: '3.0.0',
          activities: [{ name: 'Mock Activity 1', id: mockActivityId }],
        },
      },
    },
  },
};

const mockEditedEvent = {
  activityOrFlowId: mockActivityId,
  eventId: mockEventId,
  title: 'Mock Activity 1',
  alwaysAvailable: false,
  startFlowIcon: false,
  isHidden: false,
  backgroundColor: 'transparent',
  periodicity: 'WEEKLY',
  eventStart: new Date(2024, 2, 18, 10),
  eventEnd: new Date(2024, 11, 31, 12),
  oneTimeCompletion: null,
  accessBeforeSchedule: false,
  timerType: 'NOT_SET',
  timer: null,
  notification: null,
  allDay: false,
  startTime: '10:00',
  endTime: '12:00',
  id: 'event-1',
  start: new Date(2024, 2, 18, 10),
  end: new Date(2024, 2, 18, 12),
};

const renderOptions = {
  preloadedState,
  route: `/dashboard/${mockAppletId}/schedule`,
  routePath: page.appletSchedule,
};

const setScheduleModel = (enableScheduleModel: boolean) =>
  vi.mocked(useFeatureFlags).mockReturnValue({
    featureFlags: { enableScheduleModel },
    resetLDContext: vi.fn(),
  });

const createTestid = 'create-event';
const formTestid = `${createTestid}-form-availability`;

const openCreatePopupWithScheduledAccess = async () => {
  renderWithProviders(
    <CreateEventPopup
      open
      setCreateEventPopupVisible={vi.fn()}
      defaultStartDate={mockDefaultStartDate}
      data-testid={createTestid}
    />,
    renderOptions,
  );
  await screen.findByTestId(createTestid);
  await userEvent.click(
    screen.getByTestId(`${formTestid}-always-available`).querySelector('.MuiSelect-select'),
  );
  await userEvent.click(within(await screen.findByRole('listbox')).getByText('Scheduled access'));
};

describe('EventForm and enableScheduleModel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(axios.post).mockResolvedValue(mockSuccessfulHttpResponse({ result: true }));
    vi.mocked(axios.put).mockResolvedValue(mockSuccessfulHttpResponse({ result: true }));
  });

  test(
    'with the flag off, the Availability tab is the original one',
    async () => {
      setScheduleModel(false);
      await openCreatePopupWithScheduledAccess();

      expect(screen.getByText('Users can access this activity:')).toBeInTheDocument();
      expect(screen.queryAllByTestId(new RegExp(`^${formTestid}-periodicity-\\d+$`))).toHaveLength(
        5,
      );
      expect(screen.queryByText('This event is:')).not.toBeInTheDocument();
      expect(screen.queryByTestId(`${formTestid}-recurring`)).not.toBeInTheDocument();
    },
    JEST_TEST_TIMEOUT,
  );

  test(
    'with the flag on, the Availability tab is the Iteration 3/4 one, and it saves a weekly schedule over 24 hours',
    async () => {
      setScheduleModel(true);
      await openCreatePopupWithScheduledAccess();

      expect(screen.getByText('This event is:')).toBeInTheDocument();
      expect(screen.queryByText('Users can access this activity:')).not.toBeInTheDocument();

      // Activity 1, recurring every week on Monday and Thursday, all day to the end of the second day after.
      await userEvent.click(
        screen.getByTestId(`${createTestid}-form-activity`).querySelector('.MuiSelect-select'),
      );
      await userEvent.click(
        within(await screen.findByRole('listbox')).getByText('Mock Activity 1'),
      );
      await userEvent.click(screen.getByTestId(`${formTestid}-recurring-0`));
      await userEvent.click(
        screen.getByTestId(`${formTestid}-repeat-unit`).querySelector('.MuiSelect-select'),
      );
      await userEvent.click(within(await screen.findByRole('listbox')).getByText('week(s)'));
      await userEvent.click(screen.getByTestId(`${formTestid}-weekday-1`));
      await userEvent.click(screen.getByTestId(`${formTestid}-weekday-4`));
      await userEvent.click(
        within(screen.getByTestId(`${formTestid}-over-24`)).getByRole('checkbox'),
      );
      await userEvent.type(
        screen.getByTestId(`${formTestid}-days-after`).querySelector('input'),
        '2',
      );

      await userEvent.click(screen.getByTestId(`${createTestid}-submit-button`));

      await waitFor(() =>
        expect(vi.mocked(axios.post)).toBeCalledWith(
          `/applets/${mockAppletId}/events`,
          {
            activityId: mockActivityId,
            accessBeforeSchedule: false,
            endTime: '00:00:00',
            lengthDays: 3,
            notification: null,
            periodicity: {
              type: 'WEEKLY',
              startDate: '2024-03-18',
              selectedDate: '2024-03-18',
              weekdays: [1, 4],
              interval: 1,
            },
            respondentId: undefined,
            startTime: '00:00:00',
            timer: undefined,
            timerType: 'NOT_SET',
          },
          { signal: undefined },
        ),
      );
    },
    JEST_TEST_TIMEOUT,
  );

  test(
    'a new event with all day switched off and its times left alone saves as all day, not as 00:00 to 23:59',
    async () => {
      setScheduleModel(true);
      await openCreatePopupWithScheduledAccess();
      await userEvent.click(
        screen.getByTestId(`${createTestid}-form-activity`).querySelector('.MuiSelect-select'),
      );
      await userEvent.click(
        within(await screen.findByRole('listbox')).getByText('Mock Activity 1'),
      );
      await userEvent.click(screen.getByTestId(`${formTestid}-recurring-0`));
      await userEvent.click(
        within(screen.getByTestId(`${formTestid}-all-day`)).getByRole('checkbox'),
      );
      const timeInput = (name: string) =>
        screen.getByTestId(`${formTestid}-${name}`).querySelector('input');
      expect(timeInput('start-time')).toHaveValue('00:00');
      expect(timeInput('end-time')).toHaveValue('23:59');
      await userEvent.click(screen.getByTestId(`${createTestid}-submit-button`));

      await waitFor(() => expect(vi.mocked(axios.post)).toBeCalled());
      expect(vi.mocked(axios.post).mock.calls[0][1]).toMatchObject({
        periodicity: { type: 'DAILY', startDate: '2024-03-18', interval: 1 },
        startTime: '00:00:00',
        endTime: '00:00:00',
        lengthDays: 1,
      });
    },
    JEST_TEST_TIMEOUT,
  );

  test(
    'with the flag on, editing a legacy weekly event opens it as weekly on its day, and saves the weekday set',
    async () => {
      setScheduleModel(true);
      const editTestid = 'dashboard-calendar-edit-event-popup-form-availability';
      renderWithProviders(
        <EditEventPopup
          open
          editedEvent={mockEditedEvent}
          setEditEventPopupVisible={vi.fn()}
          defaultStartDate={mockDefaultStartDate}
          onClose={vi.fn()}
        />,
        renderOptions,
      );

      await screen.findByTestId('dashboard-calendar-edit-event-popup');
      expect(screen.getByTestId(`${editTestid}-recurring-0`)).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      expect(screen.getByTestId(`${editTestid}-repeat-unit`).querySelector('input')).toHaveValue(
        'week',
      );
      expect(screen.getByTestId(`${editTestid}-weekday-1`)).toHaveAttribute('aria-pressed', 'true');
      expect(screen.getByTestId(`${editTestid}-weekday-4`)).toHaveAttribute(
        'aria-pressed',
        'false',
      );
      expect(screen.getByTestId(`${editTestid}-weekly-summary`)).toHaveTextContent(
        'Mon 10:00–12:00',
      );
      const submitButton = screen.getByTestId('dashboard-calendar-edit-event-popup-submit-button');
      expect(submitButton).toBeDisabled();

      await userEvent.click(screen.getByTestId(`${editTestid}-weekday-4`));
      expect(submitButton).not.toBeDisabled();
      await userEvent.click(submitButton);

      await waitFor(() =>
        expect(vi.mocked(axios.put)).toBeCalledWith(
          `/applets/${mockAppletId}/events/${mockEventId}`,
          {
            accessBeforeSchedule: false,
            endTime: '12:00:00',
            lengthDays: 0,
            notification: null,
            periodicity: {
              type: 'WEEKLY',
              startDate: '2024-03-18',
              endDate: '2024-12-31',
              selectedDate: '2024-03-18',
              weekdays: [1, 4],
              interval: 1,
            },
            startTime: '10:00:00',
            timer: undefined,
            timerType: 'NOT_SET',
          },
          { signal: undefined },
        ),
      );
    },
    JEST_TEST_TIMEOUT,
  );

  test(
    'a save compares with the event the form opened with, though the list was refreshed meanwhile',
    async () => {
      setScheduleModel(true);
      // Monthly on the 31st, over a period from the 18th.
      const monthly = {
        ...preloadedState.calendarEvents.createEventsData.data[0],
        periodicityType: 'MONTHLY',
        selectedDate: '2024-03-31',
      };
      const popupTestid = 'dashboard-calendar-edit-event-popup';
      const { store } = renderWithProviders(
        <EditEventPopup
          open
          editedEvent={{ ...mockEditedEvent, periodicity: 'MONTHLY' }}
          setEditEventPopupVisible={vi.fn()}
          defaultStartDate={mockDefaultStartDate}
          onClose={vi.fn()}
        />,
        {
          ...renderOptions,
          preloadedState: {
            ...preloadedState,
            calendarEvents: {
              ...preloadedState.calendarEvents,
              createEventsData: { data: [monthly] },
            },
          },
        },
      );
      await screen.findByTestId(popupTestid);
      act(() => {
        store.dispatch(
          calendarEvents.actions.setCreateEventsData([{ ...monthly, selectedDate: '2024-03-30' }]),
        );
      });
      await userEvent.click(
        within(
          screen.getByTestId(`${popupTestid}-form-availability-access-before-schedule`),
        ).getByRole('checkbox'),
      );
      await userEvent.click(screen.getByTestId(`${popupTestid}-submit-button`));

      await waitFor(() => expect(vi.mocked(axios.put)).toBeCalled());
      expect(vi.mocked(axios.put).mock.calls[0][1]).toMatchObject({
        accessBeforeSchedule: true,
        periodicity: { type: 'MONTHLY', selectedDate: '2024-03-31', startDate: '2024-03-18' },
      });
    },
    JEST_TEST_TIMEOUT,
  );
});
