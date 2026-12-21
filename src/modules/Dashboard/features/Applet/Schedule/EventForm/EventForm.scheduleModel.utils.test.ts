// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-nocheck
import { Periodicity, TimerType } from 'modules/Dashboard/api';

import { getDefaultValues, getEventPayload, getStoredSchedule } from './EventForm.utils';
import { getIsAnyTimeInWindow, getIsScheduleBeyondOriginalModel } from './ScheduleModel';

const defaultStartDate = new Date(2026, 11, 16);
const getValuesOf = (values) => (names?: string[] | string) => {
  if (Array.isArray(names)) return names.map((name) => values[name]);
  if (typeof names === 'string') return values[names];

  return values;
};
const legacyKeys = [
  'activityOrFlowId',
  'alwaysAvailable',
  'oneTimeCompletion',
  'startTime',
  'endTime',
  'date',
  'startDate',
  'endDate',
  'accessBeforeSchedule',
  'timerType',
  'timerDuration',
  'idleTime',
  'periodicity',
  'notifications',
  'reminder',
];

describe('getDefaultValues', () => {
  test('without the schedule model, the original fields only', () => {
    expect(Object.keys(getDefaultValues(defaultStartDate))).toEqual(legacyKeys);
  });
  test('with it, a new event is always available, with the schedule fields at their defaults', () => {
    const values = getDefaultValues(defaultStartDate, undefined, { storedSchedule: null });
    expect(values).toMatchObject({
      alwaysAvailable: true,
      periodicity: Periodicity.Always,
      recurring: false,
      allDay: true,
      noEndDate: true,
      repeatEvery: 1,
      repeatUnit: 'day',
      weekdays: [],
      over24: false,
      daysAfter: null,
      startTime: '00:00',
      endTime: '23:59',
    });
    expect([values.startDate, values.endDate]).toEqual([defaultStartDate, defaultStartDate]);
  });
  test('with it, a stored legacy event opens in the schedule fields', () => {
    const values = getDefaultValues(
      defaultStartDate,
      { alwaysAvailable: false, periodicity: Periodicity.Weekdays },
      {
        storedSchedule: {
          periodicityType: Periodicity.Weekdays,
          selectedDate: null,
          startDate: '2026-12-01',
          endDate: null,
          startTime: '00:00:00',
          endTime: '23:59:00',
        },
      },
    );
    expect(values).toMatchObject({
      alwaysAvailable: false,
      periodicity: Periodicity.Weekdays,
      recurring: true,
      allDay: true,
      repeatUnit: 'week',
      weekdays: [1, 2, 3, 4, 5],
      noEndDate: true,
    });
    expect(values.startDate).toEqual(new Date(2026, 11, 1));
  });
});

describe('getStoredSchedule', () => {
  const editedEvent = {
    eventId: 'event-1',
    periodicity: Periodicity.Daily,
    eventStart: new Date(2026, 11, 1, 9),
    eventEnd: null,
    startTime: '09:00',
    endTime: '17:00',
  };
  test('is the loaded event when there is one, else what the calendar event has', () => {
    const stored = { eventId: 'event-1', periodicityType: Periodicity.Daily, interval: 3 };
    expect(getStoredSchedule([stored], editedEvent)).toBe(stored);
    expect(getStoredSchedule([], editedEvent)).toEqual({
      periodicityType: Periodicity.Daily,
      selectedDate: '2026-12-01',
      startDate: '2026-12-01',
      endDate: null,
      startTime: '09:00',
      endTime: '17:00',
    });
    expect(getStoredSchedule([stored])).toBeNull();
  });
});

describe('getEventPayload', () => {
  const common = {
    activityOrFlowId: 'activity-1',
    timerType: TimerType.NotSet,
    timerDuration: '01:00',
    idleTime: '00:01',
    notifications: [],
    reminder: null,
  };

  test('with the schedule model, an always-available event is sent exactly as without it', () => {
    const values = {
      ...getDefaultValues(defaultStartDate, undefined, { storedSchedule: null }),
      ...common,
      oneTimeCompletion: true,
    };
    expect(
      getEventPayload(defaultStartDate, getValuesOf(values), undefined, undefined, true),
    ).toEqual(getEventPayload(defaultStartDate, getValuesOf(values)));
  });
  test('with the schedule model, a scheduled event is sent with its schedule fields', () => {
    const values = {
      ...getDefaultValues(defaultStartDate, undefined, { storedSchedule: null }),
      ...common,
      alwaysAvailable: false,
      recurring: true,
      allDay: false,
      startTime: '09:00',
      endTime: '17:00',
      repeatEvery: '2',
      repeatUnit: 'day',
      noEndDate: false,
      endDate: new Date(2026, 11, 31),
      accessBeforeSchedule: true,
    };
    expect(
      getEventPayload(defaultStartDate, getValuesOf(values), 'respondent-1', undefined, true),
    ).toEqual({
      respondentId: 'respondent-1',
      activityId: 'activity-1',
      timerType: TimerType.NotSet,
      timer: undefined,
      notification: null,
      accessBeforeSchedule: true,
      periodicity: {
        type: Periodicity.Daily,
        startDate: '2026-12-16',
        endDate: '2026-12-31',
        weekdays: null,
        interval: 2,
      },
      startTime: '09:00:00',
      endTime: '17:00:00',
      lengthDays: 0,
    });
  });
});

describe('the Notifications tab’s checks and the schedule model', () => {
  const scheduled = (values) => ({
    ...getDefaultValues(defaultStartDate, undefined, { storedSchedule: null }),
    alwaysAvailable: false,
    ...values,
  });
  test('the original form is checked as before', () => {
    expect(getIsAnyTimeInWindow(getDefaultValues(defaultStartDate))).toBe(false);
    expect(getIsScheduleBeyondOriginalModel(getDefaultValues(defaultStartDate))).toBe(false);
  });
  test('always available, all day and windows of 24 hours or more take any time', () => {
    expect(getIsAnyTimeInWindow(scheduled({ alwaysAvailable: true }))).toBe(true);
    expect(getIsAnyTimeInWindow(scheduled({}))).toBe(true);
    expect(
      getIsAnyTimeInWindow(scheduled({ allDay: false, startTime: '09:00', endTime: '17:00' })),
    ).toBe(false);
    expect(
      getIsAnyTimeInWindow(
        scheduled({ recurring: true, allDay: false, startTime: '09:00', endTime: '09:00' }),
      ),
    ).toBe(true);
  });
  test('shapes the original model can’t hold skip its day-by-day reminder check', () => {
    expect(getIsScheduleBeyondOriginalModel(scheduled({ recurring: true }))).toBe(false);
    expect(getIsScheduleBeyondOriginalModel(scheduled({ recurring: true, repeatEvery: 2 }))).toBe(
      true,
    );
    expect(
      getIsScheduleBeyondOriginalModel(
        scheduled({ recurring: true, repeatUnit: 'week', weekdays: [1, 4] }),
      ),
    ).toBe(true);
    expect(
      getIsScheduleBeyondOriginalModel(scheduled({ recurring: true, over24: true, daysAfter: 2 })),
    ).toBe(true);
  });
});
