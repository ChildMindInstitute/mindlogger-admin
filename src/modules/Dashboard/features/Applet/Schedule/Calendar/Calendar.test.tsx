/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck
import { Suspense } from 'react';
import { fireEvent, act } from '@testing-library/react';
import { endOfDay, startOfDay } from 'date-fns';
import { vi } from 'vitest';

import { renderWithProviders } from 'shared/utils/renderWithProviders';
import { mockedAppletId } from 'shared/mock';
import { page } from 'resources';
import * as reduxHooks from 'redux/store/hooks';
import { initialStateData } from 'shared/state';
import { Periodicity } from 'modules/Dashboard/api';
import { createEvents } from 'modules/Dashboard/state/CalendarEvents/CalendarEvents.utils';
import * as scheduleProviderHooks from 'modules/Dashboard/features/Applet/Schedule/ScheduleProvider/ScheduleProvider.hooks';

import { dataTestId } from './Calendar.const';
import { Calendar } from './Calendar';

const route = `/dashboard/${mockedAppletId}/schedule`;
const routePath = page.appletSchedule;

const mockedEvent = {
  activityOrFlowId: '94040668-edf6-4c3f-8d89-d6b99ecbcdca',
  eventId: '56983aea-aa39-48de-bb0a-08804e834435',
  title: 'activity flow',
  alwaysAvailable: false,
  startFlowIcon: true,
  isHidden: false,
  backgroundColor: '#0f7b6c',
  periodicity: Periodicity.Daily,
  oneTimeCompletion: false,
  accessBeforeSchedule: false,
  timerType: 'NOT_SET',
  timer: 0,
  notification: null,
  endAlertIcon: false,
  allDay: true,
  startTime: '00:00',
  endTime: '23:59',
  eventCurrentDate: 'current date',
  isHiddenInTimeView: false,
  id: 'event-1',
  eventStart: startOfDay(new Date()),
  eventEnd: endOfDay(new Date()),
  start: startOfDay(new Date()),
  end: endOfDay(new Date()),
};

const preloadedState = {
  calendarEvents: {
    calendarCurrentYear: initialStateData,
    createEventsData: initialStateData,
    processedEvents: {
      ...initialStateData,
      data: {
        eventsToShow: [mockedEvent],
      },
    },
  },
};

vi.mock('redux/store/hooks', async (importOriginal) => {
  const actual = await importOriginal();

  return {
    ...actual,
    useAppDispatch: vi.fn(),
  };
});

vi.mock(
  'modules/Dashboard/features/Applet/Schedule/ScheduleProvider/ScheduleProvider.hooks',
  () => ({
    useSchedule: vi.fn(),
  }),
);

describe('Calendar Component', () => {
  const mockDispatch = vi.fn();
  const clickEditEventMock = vi.fn();
  const clickCreateEventMock = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(reduxHooks, 'useAppDispatch').mockReturnValue(mockDispatch);
    vi.spyOn(scheduleProviderHooks, 'useSchedule').mockReturnValue({
      onClickCreateEvent: clickCreateEventMock,
      onClickEditEvent: clickEditEventMock,
    });
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  test('renders calendar component with toolbar, month view visible, and provided event', () => {
    const { container, getByTestId } = renderWithProviders(<Calendar />, {
      preloadedState,
      route,
      routePath,
    });

    const calendarElement = getByTestId(dataTestId);
    expect(calendarElement).toBeInTheDocument();

    const calendarToolbar = getByTestId('schedule-calendar-current-date-toolbar');
    expect(calendarToolbar).toBeInTheDocument();

    const events = container.getElementsByClassName('rbc-event');
    expect(events.length).toBe(1);

    expect(container.getElementsByClassName('rbc-month-view').length).toBe(1);
  });

  test('opens create event popup on add button click', () => {
    const { getByTestId } = renderWithProviders(<Calendar />, {
      preloadedState,
      route,
      routePath,
    });

    const addButton = getByTestId(`${dataTestId}-create-event`);
    expect(addButton).toBeInTheDocument();
    fireEvent.click(addButton);

    expect(clickCreateEventMock).toBeCalled();
  });

  test('changes view on toolbar view button click', () => {
    const { container, getByTestId } = renderWithProviders(<Calendar />, {
      preloadedState,
      route,
      routePath,
    });

    const dayViewBtn = getByTestId('schedule-calendar-current-date-toolbar-view-mode-0');
    fireEvent.click(dayViewBtn);

    expect(container.getElementsByClassName('rbc-time-view').length).toBe(1);
  });

  test('changes current date on toolbar change date button click', () => {
    const { getByTestId } = renderWithProviders(<Calendar />, {
      preloadedState,
      route,
      routePath,
    });

    const nextBtn = getByTestId('schedule-calendar-current-date-toolbar-next');
    fireEvent.click(nextBtn);

    expect(getByTestId('schedule-calendar-current-date-toolbar-today')).toBeInTheDocument();
  });

  test('opens edit event popup on event click', async () => {
    const { container } = renderWithProviders(
      <Suspense fallback={<></>}>
        <Calendar />
      </Suspense>,
      {
        preloadedState,
        route,
        routePath,
      },
    );

    const eventElement = container.querySelector('.rbc-event');
    expect(eventElement).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(eventElement);
    });

    expect(clickEditEventMock).toBeCalled();
  });

  test('should dispatch setCalendarCurrentYear', async () => {
    vi.spyOn(reduxHooks, 'useAppDispatch').mockReturnValue(mockDispatch);
    await act(async () => {
      renderWithProviders(<Calendar />, {
        preloadedState,
        route,
        routePath,
      });
    });

    expect(mockDispatch).toHaveBeenCalledWith({
      payload: expect.any(Object),
      type: 'calendarEvents/setCalendarCurrentYear',
    });
  });
});

describe('Calendar Component: multi-day windows', () => {
  const getEventsToShow = (override) =>
    createEvents({
      activityOrFlowId: 'activity-id',
      eventId: 'event-id',
      activityOrFlowName: 'Activity',
      periodicityType: Periodicity.Once,
      selectedDate: '2026-12-08',
      startDate: null,
      endDate: null,
      startTime: '07:30:00',
      endTime: '08:00:00',
      isAlwaysAvailable: false,
      colors: ['#111111', '#eeeeee'],
      flowId: null,
      nextYearDateString: null,
      currentYear: 2026,
      oneTimeCompletion: null,
      accessBeforeSchedule: false,
      timerType: 'NOT_SET',
      timer: null,
      notification: null,
      weekdays: null,
      interval: 1,
      lengthDays: 2,
      ...override,
    });
  // Tue Dec 8, 07:30 to Thu Dec 10, 08:00.
  const threeDayWindow = getEventsToShow({});
  // Tue Dec 8, 22:00 to Wed Dec 9, 06:00: an overnight window, drawn as two halves.
  const overnightWindow = getEventsToShow({
    startTime: '22:00:00',
    endTime: '06:00:00',
    lengthDays: 1,
  });

  const renderCalendar = (eventsToShow) =>
    renderWithProviders(<Calendar />, {
      preloadedState: {
        calendarEvents: {
          ...preloadedState.calendarEvents,
          processedEvents: { ...initialStateData, data: { eventsToShow } },
        },
      },
      route,
      routePath,
    });

  const getShownIds = (container) =>
    Array.from(container.querySelectorAll('.event-wrapper')).map((element) =>
      element.getAttribute('data-id'),
    );

  beforeEach(() => {
    vi.spyOn(reduxHooks, 'useAppDispatch').mockReturnValue(vi.fn());
    vi.spyOn(scheduleProviderHooks, 'useSchedule').mockReturnValue({
      onClickCreateEvent: vi.fn(),
      onClickEditEvent: vi.fn(),
    });
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 7, 12, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.resetAllMocks();
  });

  test('the 3-day window is three day segments', () => {
    expect(threeDayWindow).toHaveLength(3);
    expect(threeDayWindow.every(({ isMultiDay }) => isMultiDay)).toBe(true);
    expect(overnightWindow).toHaveLength(2);
    expect(overnightWindow.some(({ isMultiDay }) => isMultiDay)).toBe(false);
  });

  test('month view shows a 3-day window on each day it covers', () => {
    const { container } = renderCalendar(threeDayWindow);

    expect(container.getElementsByClassName('rbc-month-view').length).toBe(1);
    expect(getShownIds(container)).toEqual(threeDayWindow.map(({ id }) => id));
  });

  test('month view still shows an overnight window on the day it opens only', () => {
    const { container } = renderCalendar(overnightWindow);

    expect(getShownIds(container)).toEqual([overnightWindow[0].id]);
  });

  test('week view shows each day of a 3-day window, as it shows both halves of an overnight one', () => {
    const { container, getByTestId } = renderCalendar([...threeDayWindow, ...overnightWindow]);

    fireEvent.click(getByTestId('schedule-calendar-current-date-toolbar-view-mode-1'));

    expect(container.getElementsByClassName('rbc-time-view').length).toBe(1);
    expect(getShownIds(container).sort()).toEqual(
      [...threeDayWindow, ...overnightWindow].map(({ id }) => id).sort(),
    );
  });
});
