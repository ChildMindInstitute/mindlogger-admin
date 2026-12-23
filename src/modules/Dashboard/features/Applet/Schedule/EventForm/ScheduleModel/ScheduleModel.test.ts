import appEn from 'resources/app-en.json';
import appFr from 'resources/app-fr.json';
import { Periodicity } from 'modules/Dashboard/api';
import {
  expandSchedule,
  parseNaiveDateTime,
} from 'modules/Dashboard/state/CalendarEvents/CalendarEvents.utils';
import { ScheduleRule } from 'modules/Dashboard/state/CalendarEvents/CalendarEvents.schema';

import {
  buildSchedule,
  getAvailabilityPayload,
  getBackfilledScheduleFields,
  getDefaultScheduleFormModel,
  getScheduleCoversWholeDay,
  getScheduleErrors,
  getScheduleFormModel,
  getSchedulePayload,
} from './ScheduleModel';
import { AvailabilityPayload, ScheduleFormModel, StoredSchedule } from './ScheduleModel.types';

/**
 * The backend's EventRequest validation (mindlogger-backend-refactor#2195: BasePeriodicity.validate_periodicity,
 * BaseEvent.validate_length_days, EventUpdateRequest.validate_optional_fields), as a pure function: the error it
 * raises for a body, or null when it accepts it. `extendedShapes` is its SCHEDULE__EXTENDED_SHAPES setting.
 */
const getBackendRefusal = (body: AvailabilityPayload, extendedShapes: boolean): string | null => {
  const { periodicity } = body;
  const { type, weekdays } = periodicity;
  if (
    [Periodicity.Once, Periodicity.Weekly, Periodicity.Monthly].includes(type) &&
    !periodicity.selectedDate
  ) {
    return 'SelectedDateRequiredError';
  }
  if (weekdays !== null && weekdays !== undefined) {
    if (!weekdays.length || weekdays.some((day) => !Number.isInteger(day) || day < 1 || day > 7)) {
      return 'WeekdaysValueError';
    }
    if (type === Periodicity.Weekdays) {
      if ([...new Set(weekdays)].sort().join() !== '1,2,3,4,5') return 'WeekdaysPeriodicityError';
    } else if (type !== Periodicity.Weekly) {
      return 'WeekdaysPeriodicityError';
    }
  }
  const interval = periodicity.interval ?? 1;
  if (interval < 1 || interval > 32767) return 'IntervalRangeError';
  if (interval > 1) {
    if (type !== Periodicity.Daily && type !== Periodicity.Weekly)
      return 'IntervalPeriodicityError';
    if (!periodicity.startDate) return 'IntervalStartDateRequiredError';
  }
  const { lengthDays, startTime, endTime } = body;
  if (lengthDays !== null && lengthDays !== undefined && (lengthDays < 0 || lengthDays > 30)) {
    return 'LengthDaysRangeError';
  }
  if (type === Periodicity.Always) {
    if (typeof body.oneTimeCompletion !== 'boolean') return 'OneTimeCompletionCaseError';
    if (startTime === endTime) return 'StartEndTimeEqualError';

    return null;
  }
  if (!startTime || !endTime || typeof body.accessBeforeSchedule !== 'boolean') {
    return 'StartEndTimeAccessBeforeScheduleCaseError';
  }
  if (lengthDays === null || lengthDays === undefined) {
    if (startTime === endTime) return 'StartEndTimeEqualError';
  } else if (lengthDays === 0 && endTime <= startTime) {
    return 'SameDayWindowTimesError';
  }
  const effectiveLengthDays = lengthDays ?? (endTime < startTime ? 1 : 0);
  const effectiveWeekdays = getBackfilledScheduleFields({
    periodicityType: type,
    selectedDate: periodicity.selectedDate ?? null,
    startDate: null,
    endDate: null,
    startTime,
    endTime,
    weekdays,
  }).weekdays;
  const isExtended =
    interval > 1 || (type === Periodicity.Weekly && (effectiveWeekdays ?? []).length > 1);
  if ((effectiveLengthDays > 1 || isExtended) && !extendedShapes) {
    return 'ExtendedScheduleNotEnabledError';
  }

  return null;
};

const base = getDefaultScheduleFormModel('2026-12-16');
const scheduled = (model: ScheduleFormModel) =>
  getAvailabilityPayload({
    alwaysAvailable: false,
    oneTimeCompletion: false,
    accessBeforeSchedule: false,
    alwaysDate: '2026-12-16',
    model,
  });
/** The payload of a form that must save, and what the backend says to it with the setting off and on. */
const check = (model: ScheduleFormModel) => {
  expect(getScheduleErrors(model)).toEqual([]);
  const payload = scheduled(model);

  return {
    payload,
    settingOff: getBackendRefusal(payload, false),
    settingOn: getBackendRefusal(payload, true),
  };
};
const recurring = (model: Partial<ScheduleFormModel>): ScheduleFormModel => ({
  ...base,
  recurring: true,
  allDay: false,
  startTime: '09:00',
  endTime: '17:00',
  noEndDate: false,
  endDate: '2026-12-31',
  ...model,
});

describe('the payload of each shape, and the backend accepts it', () => {
  it('daily every N days', () => {
    expect(check(recurring({ repeatUnit: 'day', repeatEvery: 3 }))).toEqual({
      payload: {
        accessBeforeSchedule: false,
        periodicity: {
          type: Periodicity.Daily,
          startDate: '2026-12-16',
          endDate: '2026-12-31',
          weekdays: null,
          interval: 3,
        },
        startTime: '09:00:00',
        endTime: '17:00:00',
        lengthDays: 0,
      },
      settingOff: 'ExtendedScheduleNotEnabledError',
      settingOn: null,
    });
    // Every day is the original model's DAILY.
    expect(check(recurring({ repeatUnit: 'day' })).settingOff).toBeNull();
  });
  it('weekly on a weekday set: selectedDate is the first day it opens, Thu 17 for Mon and Thu from Wed 16', () => {
    expect(check(recurring({ repeatUnit: 'week', weekdays: [4, 1, 4] }))).toEqual({
      payload: {
        accessBeforeSchedule: false,
        periodicity: {
          type: Periodicity.Weekly,
          startDate: '2026-12-16',
          endDate: '2026-12-31',
          selectedDate: '2026-12-17',
          weekdays: [1, 4],
          interval: 1,
        },
        startTime: '09:00:00',
        endTime: '17:00:00',
        lengthDays: 0,
      },
      settingOff: 'ExtendedScheduleNotEnabledError',
      settingOn: null,
    });
    // One weekday every week is the original model's WEEKLY, and its selectedDate is on that weekday.
    const single = check(recurring({ repeatUnit: 'week', weekdays: [7] }));
    expect([single.payload.periodicity.selectedDate, single.settingOff]).toEqual([
      '2026-12-20',
      null,
    ]);
  });
  it('weekly every N weeks: on-weeks count from the start date’s Monday-start week', () => {
    const everyTwo = check(recurring({ repeatUnit: 'week', repeatEvery: 2, weekdays: [3] }));
    expect(everyTwo.payload.periodicity).toEqual({
      type: Periodicity.Weekly,
      startDate: '2026-12-16',
      endDate: '2026-12-31',
      selectedDate: '2026-12-16',
      weekdays: [3],
      interval: 2,
    });
    expect([everyTwo.settingOff, everyTwo.settingOn]).toEqual([
      'ExtendedScheduleNotEnabledError',
      null,
    ]);
    // Monday every 2 weeks from Wed 16: that week's Monday is before the start and the next week is off, so Mon 28.
    expect(
      check(recurring({ repeatUnit: 'week', repeatEvery: 2, weekdays: [1], noEndDate: true }))
        .payload.periodicity,
    ).toEqual({
      type: Periodicity.Weekly,
      startDate: '2026-12-16',
      selectedDate: '2026-12-28',
      weekdays: [1],
      interval: 2,
    });
  });
  it('weekdays: Monday to Friday every week is WEEKDAYS, which the original model reads', () => {
    expect(check(recurring({ repeatUnit: 'week', weekdays: [5, 4, 3, 2, 1] }))).toEqual({
      payload: {
        accessBeforeSchedule: false,
        periodicity: {
          type: Periodicity.Weekdays,
          startDate: '2026-12-16',
          endDate: '2026-12-31',
          weekdays: [1, 2, 3, 4, 5],
          interval: 1,
        },
        startTime: '09:00:00',
        endTime: '17:00:00',
        lengthDays: 0,
      },
      settingOff: null,
      settingOn: null,
    });
    // Every other week it is WEEKLY with the set.
    const everyTwo = check(
      recurring({ repeatUnit: 'week', repeatEvery: 2, weekdays: [1, 2, 3, 4, 5] }),
    );
    expect([everyTwo.payload.periodicity.type, everyTwo.settingOn]).toEqual([
      Periodicity.Weekly,
      null,
    ]);
  });
  it('monthly on the start date’s day of the month', () => {
    expect(check(recurring({ repeatUnit: 'month', repeatEvery: 1 }))).toEqual({
      payload: {
        accessBeforeSchedule: false,
        periodicity: {
          type: Periodicity.Monthly,
          startDate: '2026-12-16',
          endDate: '2026-12-31',
          selectedDate: '2026-12-16',
          weekdays: null,
          interval: 1,
        },
        startTime: '09:00:00',
        endTime: '17:00:00',
        lengthDays: 0,
      },
      settingOff: null,
      settingOn: null,
    });
  });
  it('once, on one day, and across midnight into the next', () => {
    expect(check({ ...base, allDay: false, startTime: '09:00', endTime: '17:00' })).toEqual({
      payload: {
        accessBeforeSchedule: false,
        periodicity: {
          type: Periodicity.Once,
          selectedDate: '2026-12-16',
          weekdays: null,
          interval: 1,
        },
        startTime: '09:00:00',
        endTime: '17:00:00',
        lengthDays: 0,
      },
      settingOff: null,
      settingOn: null,
    });
    const overnight = check({
      ...base,
      allDay: false,
      startTime: '22:00',
      endDate: '2026-12-17',
      endTime: '06:00',
    });
    expect([overnight.payload.lengthDays, overnight.settingOff]).toEqual([1, null]);
  });
  it('a dated one-off window, from a date and time to a date and time: ONCE + lengthDays', () => {
    expect(
      check({
        ...base,
        allDay: false,
        startTime: '07:30',
        endDate: '2026-12-27',
        endTime: '08:00',
      }),
    ).toEqual({
      payload: {
        accessBeforeSchedule: false,
        periodicity: {
          type: Periodicity.Once,
          selectedDate: '2026-12-16',
          weekdays: null,
          interval: 1,
        },
        startTime: '07:30:00',
        endTime: '08:00:00',
        lengthDays: 11,
      },
      settingOff: 'ExtendedScheduleNotEnabledError',
      settingOn: null,
    });
    // 30 days is the longest the backend holds; the form refuses 31.
    expect(
      check({ ...base, allDay: false, startTime: '07:30', endDate: '2027-01-15', endTime: '08:00' })
        .payload.lengthDays,
    ).toBe(30);
    expect(
      getScheduleErrors({
        ...base,
        allDay: false,
        startTime: '07:30',
        endDate: '2027-01-16',
        endTime: '08:00',
      }),
    ).toEqual([{ field: 'endDate', key: 'scheduleWindowTooLong', values: { max: 30 } }]);
  });
  it('00:00 to 23:59 of one day saves as all day, never in the original form’s shape', () => {
    const times = { allDay: false, startTime: '00:00', endTime: '23:59' };
    const window = (model: ScheduleFormModel) => {
      const { startTime, endTime, lengthDays } = getSchedulePayload(model);

      return [startTime, endTime, lengthDays];
    };
    const wholeDay = ['00:00:00', '00:00:00', 1];
    expect(window({ ...base, ...times })).toEqual(wholeDay);
    expect(window(recurring({ ...times, repeatUnit: 'day', repeatEvery: 3 }))).toEqual(wholeDay);
    expect(window(recurring({ ...times, repeatUnit: 'week', weekdays: [1, 4] }))).toEqual(wholeDay);
    expect(window(recurring({ ...times, repeatUnit: 'month' }))).toEqual(wholeDay);

    // Only those times on one day: other times stay as typed, and so does a longer window that ends at 23:59.
    const typed = { ...times, startTime: '00:01' };
    expect(window(recurring({ ...typed, repeatUnit: 'day' }))).toEqual(['00:01:00', '23:59:00', 0]);
    expect(window({ ...base, ...times, endTime: '23:58' })).toEqual(['00:00:00', '23:58:00', 0]);
    expect(window({ ...base, ...times, endDate: '2026-12-18' })).toEqual([
      '00:00:00',
      '23:59:00',
      2,
    ]);
    expect(
      window(
        recurring({ ...times, repeatUnit: 'day', repeatEvery: 3, over24: true, daysAfter: 1 }),
      ),
    ).toEqual(['00:00:00', '23:59:00', 1]);
  });
  it('always available, as the form sends it today', () => {
    const payload = getAvailabilityPayload({
      alwaysAvailable: true,
      oneTimeCompletion: true,
      accessBeforeSchedule: true,
      alwaysDate: '2026-12-16',
      model: { ...base, recurring: true, repeatEvery: 3 },
    });
    expect(payload).toEqual({
      oneTimeCompletion: true,
      periodicity: { type: Periodicity.Always, selectedDate: '2026-12-16' },
      startTime: '00:00:00',
      endTime: '23:59:00',
    });
    expect([getBackendRefusal(payload, false), getBackendRefusal(payload, true)]).toEqual([
      null,
      null,
    ]);
  });
  it('all day is 00:00 to 00:00 over whole days, once and recurring', () => {
    const oneDay = check(base);
    expect([
      oneDay.payload.startTime,
      oneDay.payload.endTime,
      oneDay.payload.lengthDays,
      oneDay.settingOff,
    ]).toEqual(['00:00:00', '00:00:00', 1, null]);
    // Three whole days, the 16th to the 18th.
    expect(check({ ...base, endDate: '2026-12-18' }).payload.lengthDays).toBe(3);
    const daily = check(recurring({ allDay: true, repeatUnit: 'day' }));
    expect([
      daily.payload.startTime,
      daily.payload.endTime,
      daily.payload.lengthDays,
      daily.settingOff,
    ]).toEqual(['00:00:00', '00:00:00', 1, null]);
    const weekly = check(recurring({ allDay: true, repeatUnit: 'week', weekdays: [6] }));
    expect([weekly.payload.lengthDays, weekly.settingOff]).toEqual([1, null]);
  });
  it('a window over 24 hours', () => {
    const timed = check(
      recurring({
        repeatUnit: 'week',
        weekdays: [1],
        startTime: '07:30',
        endTime: '08:00',
        over24: true,
        daysAfter: 2,
      }),
    );
    expect([timed.payload.startTime, timed.payload.endTime, timed.payload.lengthDays]).toEqual([
      '07:30:00',
      '08:00:00',
      2,
    ]);
    expect([timed.settingOff, timed.settingOn]).toEqual(['ExtendedScheduleNotEnabledError', null]);
    // One day after at a later time is over 24 hours and still the original model's length of 1.
    expect(
      check(
        recurring({
          repeatUnit: 'day',
          startTime: '07:30',
          endTime: '08:00',
          over24: true,
          daysAfter: 1,
        }),
      ).payload.lengthDays,
    ).toBe(1);
    // All day to the end of the 29th day after is lengthDays 30, the most the backend holds; 30 days after would be 31.
    const allDay = check(
      recurring({ allDay: true, repeatUnit: 'week', weekdays: [1], over24: true, daysAfter: 29 }),
    );
    expect([allDay.payload.lengthDays, allDay.settingOn]).toEqual([30, null]);
    const tooLong = recurring({
      allDay: true,
      repeatUnit: 'week',
      weekdays: [1],
      over24: true,
      daysAfter: 30,
    });
    expect(getScheduleErrors(tooLong).map(({ key }) => key)).toEqual(['scheduleDaysAfterInvalid']);
    expect(getBackendRefusal(scheduled(tooLong), true)).toBe('LengthDaysRangeError');
  });
  it('access before the start is sent as chosen, and off for a window that opens at midnight', () => {
    const withAccess = (model: ScheduleFormModel) =>
      getAvailabilityPayload({
        alwaysAvailable: false,
        oneTimeCompletion: false,
        accessBeforeSchedule: true,
        alwaysDate: '2026-12-16',
        model,
      }).accessBeforeSchedule;
    expect(withAccess(recurring({}))).toBe(true);
    expect(withAccess(recurring({ allDay: true }))).toBe(false);
    expect(withAccess(recurring({ startTime: '00:00' }))).toBe(false);
  });
  it('no form the model accepts builds a body the backend refuses, with its setting on', () => {
    const times: [string, string][] = [
      ['09:00', '17:00'],
      ['22:00', '06:00'],
      ['07:30', '07:30'],
      ['00:00', '00:00'],
      ['00:00', '23:59'],
    ];
    let accepted = 0;
    for (const isRecurring of [false, true])
      for (const allDay of [false, true])
        for (const repeatUnit of ['day', 'week', 'month'] as const)
          for (const repeatEvery of [1, 2, 32767, 32768])
            for (const weekdays of [[], [3], [1, 4], [1, 2, 3, 4, 5], [7]])
              for (const over24 of [false, true])
                for (const daysAfter of [null, 1, 2, 29, 30])
                  for (const [startTime, endTime] of times)
                    for (const endOffset of [-1, 0, 1, 29, 30])
                      for (const noEndDate of [false, true]) {
                        const model: ScheduleFormModel = {
                          ...base,
                          recurring: isRecurring,
                          allDay,
                          repeatUnit,
                          repeatEvery,
                          weekdays,
                          over24,
                          daysAfter,
                          startTime,
                          endTime,
                          noEndDate,
                          endDate: `2027-01-${String(15 + endOffset).padStart(2, '0')}`,
                          startDate: '2027-01-15',
                        };
                        const { errors, payload } = buildSchedule(model);
                        if (errors.length) {
                          expect(payload).toBeNull();
                          continue;
                        }
                        accepted++;
                        expect([model, getBackendRefusal(scheduled(model), true)]).toEqual([
                          model,
                          null,
                        ]);
                      }
    expect(accepted).toBeGreaterThan(1000);
  });
});

describe('a stored event as form values', () => {
  const stored = (fields: Partial<StoredSchedule>): StoredSchedule => ({
    periodicityType: Periodicity.Daily,
    selectedDate: null,
    startDate: '2026-12-01',
    endDate: '2026-12-31',
    startTime: '09:00:00',
    endTime: '17:00:00',
    ...fields,
  });

  it('fills a legacy row’s fields exactly as the backend’s backfill does', () => {
    const backfill = (fields: Partial<StoredSchedule>) =>
      getBackfilledScheduleFields(stored(fields));
    expect(backfill({ periodicityType: Periodicity.Once, selectedDate: '2026-12-16' })).toEqual({
      weekdays: null,
      interval: 1,
      lengthDays: 0,
    });
    // An end time before the start time closes the next day; equal times stay 0, a window that never opens.
    expect(backfill({ startTime: '22:00:00', endTime: '06:00:00' }).lengthDays).toBe(1);
    expect(backfill({ startTime: '09:00:00', endTime: '09:00:00' }).lengthDays).toBe(0);
    // WEEKLY opens on the ISO weekday of selectedDate: Sunday 20 Dec is 7, Monday 21 Dec is 1.
    expect(
      backfill({ periodicityType: Periodicity.Weekly, selectedDate: '2026-12-20' }).weekdays,
    ).toEqual([7]);
    expect(
      backfill({ periodicityType: Periodicity.Weekly, selectedDate: '2026-12-21' }).weekdays,
    ).toEqual([1]);
    expect(backfill({ periodicityType: Periodicity.Weekdays }).weekdays).toEqual([1, 2, 3, 4, 5]);
    expect(
      backfill({ periodicityType: Periodicity.Monthly, selectedDate: '2026-12-31' }).weekdays,
    ).toBeNull();
    expect(
      backfill({ periodicityType: Periodicity.Always, startTime: '00:00:00', endTime: '23:59:00' }),
    ).toEqual({
      weekdays: null,
      interval: 1,
      lengthDays: null,
    });
    // Sent values are kept, weekdays sorted without repeats.
    expect(
      backfill({
        periodicityType: Periodicity.Weekly,
        selectedDate: '2026-12-21',
        weekdays: [4, 1, 4],
        interval: 2,
        lengthDays: 3,
      }),
    ).toEqual({ weekdays: [1, 4], interval: 2, lengthDays: 3 });
  });
  it('reads each legacy row into the form', () => {
    const model = (fields: Partial<StoredSchedule>) =>
      getScheduleFormModel(stored(fields), '2026-12-10');
    expect(model({ periodicityType: Periodicity.Once, selectedDate: '2026-12-16' })).toEqual({
      ...getDefaultScheduleFormModel('2026-12-10'),
      allDay: false,
      startDate: '2026-12-16',
      endDate: '2026-12-16',
      startTime: '09:00',
      endTime: '17:00',
    });
    expect(
      model({
        periodicityType: Periodicity.Once,
        selectedDate: '2026-12-16',
        startTime: '22:00:00',
        endTime: '06:00:00',
      }),
    ).toMatchObject({ recurring: false, startDate: '2026-12-16', endDate: '2026-12-17' });
    expect(model({ startTime: '22:00:00', endTime: '06:00:00' })).toMatchObject({
      recurring: true,
      repeatUnit: 'day',
      repeatEvery: 1,
      over24: false,
      daysAfter: null,
      startDate: '2026-12-01',
      noEndDate: false,
      endDate: '2026-12-31',
    });
    expect(model({ endDate: null })).toMatchObject({ noEndDate: true, endDate: '2026-12-01' });
    expect(
      model({
        periodicityType: Periodicity.Weekly,
        selectedDate: '2026-12-20',
        startDate: '2026-12-20',
      }),
    ).toMatchObject({ repeatUnit: 'week', weekdays: [7] });
    expect(model({ periodicityType: Periodicity.Weekdays })).toMatchObject({
      repeatUnit: 'week',
      weekdays: [1, 2, 3, 4, 5],
    });
    expect(
      model({ periodicityType: Periodicity.Monthly, selectedDate: '2026-12-01' }),
    ).toMatchObject({
      repeatUnit: 'month',
      repeatEvery: 1,
      weekdays: [],
    });
    // An always-available event has no schedule: the defaults on the day given.
    expect(model({ periodicityType: Periodicity.Always })).toEqual(
      getDefaultScheduleFormModel('2026-12-10'),
    );
  });
  it('shows the legacy all day, 00:00 to 23:59, as all day, and saves it as 00:00 to 00:00', () => {
    const legacy = stored({ startTime: '00:00:00', endTime: '23:59:00' });
    const model = getScheduleFormModel(legacy, '2026-12-10');
    expect([model.allDay, model.over24, model.startTime, model.endTime]).toEqual([
      true,
      false,
      '00:00',
      '23:59',
    ]);
    const payload = getSchedulePayload(model);
    expect([payload.startTime, payload.endTime, payload.lengthDays]).toEqual([
      '00:00:00',
      '00:00:00',
      1,
    ]);
    const once = getScheduleFormModel(
      stored({
        periodicityType: Periodicity.Once,
        selectedDate: '2026-12-16',
        startTime: '00:00:00',
        endTime: '23:59:00',
      }),
      '2026-12-10',
    );
    expect([once.allDay, once.startDate, once.endDate]).toEqual([true, '2026-12-16', '2026-12-16']);
    expect(getSchedulePayload(once).lengthDays).toBe(1);
  });
  it('reads the new shapes back as the form saved them', () => {
    const models: ScheduleFormModel[] = [
      recurring({ repeatUnit: 'day', repeatEvery: 3 }),
      recurring({ repeatUnit: 'week', repeatEvery: 2, weekdays: [1, 4] }),
      recurring({ repeatUnit: 'week', weekdays: [1, 2, 3, 4, 5] }),
      recurring({
        repeatUnit: 'week',
        weekdays: [2],
        startTime: '07:30',
        endTime: '08:00',
        over24: true,
        daysAfter: 2,
      }),
      recurring({
        repeatUnit: 'day',
        startTime: '07:30',
        endTime: '08:00',
        over24: true,
        daysAfter: 1,
      }),
      recurring({ repeatUnit: 'week', weekdays: [6], allDay: true, over24: true, daysAfter: 4 }),
      // With no end date, the hidden end date isn't stored: it reopens on the start date.
      recurring({ repeatUnit: 'month', noEndDate: true, endDate: '2026-12-16' }),
      { ...base, allDay: false, startTime: '07:30', endDate: '2026-12-27', endTime: '08:00' },
      { ...base, endDate: '2026-12-20' },
    ];
    for (const model of models) {
      const { periodicity, startTime, endTime, lengthDays } = getSchedulePayload(model);
      const reloaded = getScheduleFormModel(
        {
          periodicityType: periodicity.type,
          selectedDate: periodicity.selectedDate ?? null,
          startDate: periodicity.startDate ?? null,
          endDate: periodicity.endDate ?? null,
          startTime,
          endTime,
          weekdays: periodicity.weekdays,
          interval: periodicity.interval,
          lengthDays,
        },
        '2026-12-16',
      );
      expect(reloaded).toEqual(
        model.allDay ? { ...model, startTime: '00:00', endTime: '23:59' } : model,
      );
    }
  });
  it('re-saves a legacy row with the same windows, and in a shape the backend takes with its setting off', () => {
    const toRule = (fields: StoredSchedule & { lengthDays?: number | null }): ScheduleRule => ({
      ...fields,
      isAlwaysAvailable: false,
      accessBeforeSchedule: false,
    });
    const occurrences = (rule: ScheduleRule) =>
      expandSchedule(rule, parseNaiveDateTime('2026-11-01'), parseNaiveDateTime('2027-02-01'))
        .occurrences;
    const rows: Partial<StoredSchedule>[] = [
      { periodicityType: Periodicity.Once, selectedDate: '2026-12-16' },
      {
        periodicityType: Periodicity.Once,
        selectedDate: '2026-12-16',
        startTime: '22:00:00',
        endTime: '06:00:00',
      },
      { startTime: '22:00:00', endTime: '06:00:00' },
      { endDate: null },
      { periodicityType: Periodicity.Weekly, selectedDate: '2026-12-20', startDate: '2026-12-20' },
      {
        periodicityType: Periodicity.Weekly,
        selectedDate: '2026-12-03',
        startTime: '20:00:00',
        endTime: '02:00:00',
      },
      { periodicityType: Periodicity.Weekdays },
      { periodicityType: Periodicity.Monthly, selectedDate: '2026-12-01' },
    ];
    for (const row of rows) {
      const legacy = stored(row);
      const payload = getSchedulePayload(getScheduleFormModel(legacy, '2026-12-10'));
      const resaved = toRule({
        periodicityType: payload.periodicity.type,
        selectedDate: payload.periodicity.selectedDate ?? null,
        startDate: payload.periodicity.startDate ?? null,
        endDate: payload.periodicity.endDate ?? null,
        startTime: payload.startTime,
        endTime: payload.endTime,
        weekdays: payload.periodicity.weekdays,
        interval: payload.periodicity.interval,
        lengthDays: payload.lengthDays,
      });
      expect([row, occurrences(resaved)]).toEqual([row, occurrences(toRule(legacy))]);
      expect([row, getBackendRefusal({ ...payload, accessBeforeSchedule: false }, false)]).toEqual([
        row,
        null,
      ]);
    }
  });
});

describe('a half-filled form', () => {
  it('has a payload to read, however large the repeat', () => {
    for (const repeatEvery of [0, NaN, 1.5, 32768, 1e12]) {
      const model = recurring({ repeatUnit: 'week', weekdays: [1], repeatEvery });
      expect(getSchedulePayload(model).periodicity.selectedDate).toBe('2026-12-16');
      expect(getScheduleErrors(model)).toEqual([
        { field: 'repeatEvery', key: 'scheduleRepeatEveryInvalid', values: { max: 32767 } },
      ]);
    }
    expect(
      getSchedulePayload(recurring({ repeatUnit: 'week', weekdays: [] })).periodicity.selectedDate,
    ).toBe('2026-12-16');
  });
});

describe('the form’s words', () => {
  it('has every error message in English and French', () => {
    const models: ScheduleFormModel[] = [
      { ...base, endDate: '2026-12-15' },
      { ...base, allDay: false, endDate: '2026-12-15' },
      { ...base, endDate: '2027-02-15' },
      recurring({ repeatUnit: 'week', repeatEvery: 0 }),
      recurring({
        repeatUnit: 'week',
        over24: true,
        daysAfter: 1,
        startTime: '09:00',
        endTime: '08:00',
      }),
      recurring({ repeatUnit: 'week', weekdays: [1], over24: true, daysAfter: 0 }),
    ];
    const keys = new Set(models.flatMap((model) => getScheduleErrors(model).map(({ key }) => key)));
    expect([...keys].sort()).toEqual([
      'scheduleChooseWeekday',
      'scheduleDaysAfterInvalid',
      'scheduleEndDateBeforeStartDate',
      'scheduleEndsBeforeStarts',
      'scheduleOver24TooShort',
      'scheduleRepeatEveryInvalid',
      'scheduleWindowTooLong',
    ]);
    for (const key of keys) {
      expect([key, typeof (appEn as Record<string, unknown>)[key]]).toEqual([key, 'string']);
      expect([key, typeof (appFr as Record<string, unknown>)[key]]).toEqual([key, 'string']);
    }
  });
});

describe('whether a window covers the whole day', () => {
  it('reads 24 hours or more as the backend does', () => {
    const covers = (startTime: string, endTime: string, lengthDays: number) =>
      getScheduleCoversWholeDay({
        periodicity: { type: Periodicity.Daily },
        startTime,
        endTime,
        lengthDays,
      });
    expect(covers('09:00:00', '17:00:00', 0)).toBe(false);
    expect(covers('22:00:00', '06:00:00', 1)).toBe(false);
    expect(covers('09:00:00', '09:00:00', 1)).toBe(true);
    expect(covers('00:00:00', '00:00:00', 1)).toBe(true);
    expect(covers('22:00:00', '06:00:00', 2)).toBe(true);
  });
});
