// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-nocheck
import { Periodicity, TimerType } from 'modules/Dashboard/api';
import {
  expandSchedule,
  parseNaiveDateTime,
} from 'modules/Dashboard/state/CalendarEvents/CalendarEvents.utils';

import {
  activityAvailabilityAtDayTest,
  getDefaultValues,
  getEventPayload,
  getStoredSchedule,
} from './EventForm.utils';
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

describe('editing a stored event', () => {
  const daily = {
    periodicityType: Periodicity.Daily,
    selectedDate: null,
    startDate: '2026-12-01',
    endDate: '2027-02-28',
    startTime: '09:00:00',
    endTime: '17:00:00',
  };
  /** The body sent after opening the event in the form and changing `changes`. */
  const save = (stored, changes = {}) => {
    const editedEvent = { alwaysAvailable: false, periodicity: stored.periodicityType };
    const values = {
      ...getDefaultValues(defaultStartDate, editedEvent, { storedSchedule: stored }),
      activityOrFlowId: 'activity-1',
      ...changes,
    };

    return getEventPayload(defaultStartDate, getValuesOf(values), undefined, stored, true);
  };
  const occurrencesOf = ({ periodicity: { type, ...dates }, startTime, endTime, lengthDays }) =>
    expandSchedule(
      { periodicityType: type, ...dates, startTime, endTime, lengthDays },
      parseNaiveDateTime('2026-11-01'),
      parseNaiveDateTime('2027-04-01'),
    ).occurrences;
  const occurrencesOfStored = ({ periodicityType, weekdays, interval, ...stored }) =>
    occurrencesOf({
      periodicity: { type: periodicityType, weekdays, interval, ...stored },
      ...stored,
    });

  test('saved with its schedule unchanged, every stored schedule opens the same windows', () => {
    const repeats = [
      ...[undefined, 1, 3].map((interval) => ({ periodicityType: Periodicity.Daily, interval })),
      { periodicityType: Periodicity.Weekdays },
      ...['2026-12-01', '2026-12-04', '2026-11-30'].flatMap((selectedDate) => [
        { periodicityType: Periodicity.Weekly, selectedDate },
        { periodicityType: Periodicity.Weekly, selectedDate, weekdays: [1, 4], interval: 2 },
        { periodicityType: Periodicity.Weekly, selectedDate, weekdays: [7], interval: 1 },
      ]),
      ...['2026-12-01', '2026-12-31', '2026-10-15'].map((selectedDate) => ({
        periodicityType: Periodicity.Monthly,
        selectedDate,
      })),
      { periodicityType: Periodicity.Once, selectedDate: '2026-12-16' },
    ];
    const windows = [
      {},
      { startTime: '22:00:00', endTime: '06:00:00' },
      { startTime: '00:00:00', endTime: '23:59:00' },
      { startTime: '00:00:00', endTime: '23:59:00', lengthDays: 0 },
      { startTime: '00:00:00', endTime: '00:00:00', lengthDays: 1 },
      { startTime: '07:30:00', endTime: '08:00:00', lengthDays: 2 },
      { startTime: '00:00:00', endTime: '23:59:00', lengthDays: 3 },
    ];
    const periods = [
      {},
      { endDate: null },
      { startDate: null },
      { startDate: null, endDate: null },
    ];
    let count = 0;
    for (const repeat of repeats)
      for (const window of windows)
        for (const period of periods) {
          // The backend takes no "every N" without a start date.
          if (repeat.interval > 1 && period.startDate === null) continue;
          const stored = { ...daily, ...repeat, ...window, ...period };
          const occurrences = occurrencesOfStored(stored);
          expect(occurrences.length).toBeGreaterThan(0);
          const saved = save(stored);
          expect([stored, occurrencesOf(saved)]).toEqual([stored, occurrences]);
          const { type, selectedDate = null, startDate = null, endDate = null } = saved.periodicity;
          expect({ type, selectedDate, startDate, endDate }).toEqual({
            type: stored.periodicityType,
            selectedDate: stored.selectedDate,
            startDate: stored.startDate,
            endDate: stored.endDate,
          });
          expect([saved.startTime, saved.endTime]).toEqual([stored.startTime, stored.endTime]);
          count++;
        }
    expect(count).toBeGreaterThan(400);
  });
  test('an old all-day event stays 00:00 to 23:59, and one changed in the form becomes 24 hours', () => {
    const allDay = { ...daily, startTime: '00:00:00', endTime: '23:59:00' };
    expect(save(allDay)).toMatchObject({
      startTime: '00:00:00',
      endTime: '23:59:00',
      lengthDays: 0,
    });
    expect(save(allDay, { repeatEvery: 2 })).toMatchObject({
      periodicity: { interval: 2 },
      startTime: '00:00:00',
      endTime: '00:00:00',
      lengthDays: 1,
    });
  });
  test('all day switched off: with the times left alone the event stays as stored, with others it is a window that day', () => {
    const old = { ...daily, startTime: '00:00:00', endTime: '23:59:00' };
    const current = { ...daily, startTime: '00:00:00', endTime: '00:00:00', lengthDays: 1 };
    expect(save(old, { allDay: false })).toMatchObject({ endTime: '23:59:00', lengthDays: 0 });
    expect(save(current, { allDay: false })).toMatchObject({ endTime: '00:00:00', lengthDays: 1 });
    for (const stored of [old, current]) {
      expect(save(stored, { allDay: false, startTime: '09:00', endTime: '17:00' })).toMatchObject({
        startTime: '09:00:00',
        endTime: '17:00:00',
        lengthDays: 0,
      });
    }
  });
  test('a change that leaves the start date alone keeps the monthly day and a missing start date', () => {
    const monthly = {
      ...daily,
      periodicityType: Periodicity.Monthly,
      selectedDate: '2026-12-31',
    };
    expect(save(monthly, { endTime: '18:00' }).periodicity).toMatchObject({
      selectedDate: '2026-12-31',
      startDate: '2026-12-01',
    });
    expect(save(monthly, { startDate: new Date(2026, 11, 5) }).periodicity).toMatchObject({
      selectedDate: '2026-12-05',
      startDate: '2026-12-05',
    });
    const unbounded = { ...daily, startDate: null };
    expect(save(unbounded, { endTime: '18:00' }).periodicity).not.toHaveProperty('startDate');
    // "Every N" is counted from the start date, so it needs the one the form shows.
    expect(save(unbounded, { repeatEvery: 2 }).periodicity.startDate).toBe('2026-12-16');
    expect(save(unbounded, { startDate: new Date(2026, 11, 5) }).periodicity.startDate).toBe(
      '2026-12-05',
    );
  });
  test('an event that never opens is sent as the form shows it, which the backend takes', () => {
    expect(save({ ...daily, endTime: '09:00:00', lengthDays: 0 })).toMatchObject({
      startTime: '09:00:00',
      endTime: '09:00:00',
      lengthDays: 1,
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
  test('with no end date, a reminder can be on any later day; with one, only inside the period', () => {
    const isDayAccepted = (values) =>
      activityAvailabilityAtDayTest(1, { from: [{}, { value: scheduled(values) }] });
    const oneDay = { recurring: true, allDay: false, startTime: '09:00', endTime: '17:00' };
    [Periodicity.Daily, Periodicity.Weekdays, Periodicity.Monthly].forEach((periodicity) => {
      expect(isDayAccepted({ ...oneDay, periodicity, noEndDate: true })).toBe(true);
      expect(isDayAccepted({ ...oneDay, periodicity, noEndDate: false })).toBe(false);
    });
    const onDay7 = (values) =>
      activityAvailabilityAtDayTest(7, { from: [{}, { value: scheduled(values) }] });
    const weekly = {
      ...oneDay,
      periodicity: Periodicity.Weekly,
      repeatUnit: 'week',
      weekdays: [3],
    };
    expect(onDay7({ ...weekly, noEndDate: true })).toBe(true);
    expect(onDay7({ ...weekly, noEndDate: false })).toBe(false);
    // Not recurring: noEndDate is hidden, and on by default.
    expect(isDayAccepted({ ...oneDay, recurring: false, periodicity: Periodicity.Once })).toBe(
      true,
    );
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
