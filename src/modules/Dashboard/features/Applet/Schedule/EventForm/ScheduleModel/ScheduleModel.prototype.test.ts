// The schedule prototype's model tests (hotavocado/schedule-modal-proto, src/model.test.ts at d3df03c), ported to the
// admin's form model and the backend's fields. Each case keeps the prototype's name and frame values (Wed 16 Dec 2026
// to Sun 27 Dec 2026, Mon and Thu) and checks the same windows: the form's payload is expanded by the calendar's
// expandSchedule, the admin's implementation of the backend's rule, so every window below is one the backend would
// open. Where the backend's fields differ from the prototype's, the case says how it was adapted:
// - a recurring period is whole days (00:00 on its start date to the end of its end date), so a window the period
//   cuts off ends at the end of the end date, not at a time on it;
// - the first window opens on the period's start date (the backend's anchor), so the daily "first window" is the
//   window's start and end time plus "Days after start", as for weekly;
// - the backend keeps no all-day flag: all day is 00:00 to 00:00 over whole days.
// Not ported (calendar drawing and typed input, which the admin does in its own components): splitByDay, monthWeeks
// (two cases), monthPieces, packLanes, parseDateStr (two cases) and parseTimeStr. The Unit dropdown's labels are
// ported to AvailabilityTabV2.test.tsx.
// The DST cases need a zone that has DST; the dates below are New York's 2027 changes (14 Mar, 7 Nov).
process.env.TZ = 'America/New_York';

import i18n from 'i18n';
import { Periodicity } from 'modules/Dashboard/api';
import {
  expandSchedule,
  formatNaiveDateTime,
  getLocalDateFromNaive,
  mergeNaiveSpans,
  parseNaiveDateTime,
} from 'modules/Dashboard/state/CalendarEvents/CalendarEvents.utils';
import { ScheduleRule } from 'modules/Dashboard/state/CalendarEvents/CalendarEvents.schema';

import {
  buildSchedule,
  getDefaultScheduleFormModel,
  getIsOver24Available,
  getScheduleFormModel,
  getSchedulePayload,
  getWeeklySummary,
} from './ScheduleModel';
import { ScheduleFormModel, SchedulePayload, StoredSchedule } from './ScheduleModel.types';

const HOUR_MS = 3_600_000;
const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** A naive local date-time in December 2026, as "2026-12-17T07:30". */
const d = (day: number, h = 0, m = 0) =>
  `2026-12-${String(day).padStart(2, '0')}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
const span = (start: string, end: string) => [start, end];

const toRule = ({
  periodicity,
  startTime,
  endTime,
  lengthDays,
}: SchedulePayload): ScheduleRule => ({
  periodicityType: periodicity.type,
  selectedDate: periodicity.selectedDate ?? null,
  startDate: periodicity.startDate ?? null,
  endDate: periodicity.endDate ?? null,
  startTime,
  endTime,
  isAlwaysAvailable: false,
  accessBeforeSchedule: false,
  weekdays: periodicity.weekdays,
  interval: periodicity.interval,
  lengthDays,
});

/** The payload of a form that must save. */
const payloadOf = (model: ScheduleFormModel) => {
  const { errors, payload } = buildSchedule(model);
  expect(errors).toEqual([]);

  if (!payload) throw new Error('The form did not save');

  return payload;
};

/** The windows a schedule opens between `from` and `to`, clipped to that range and merged, as the prototype's windowsIn. */
const spans = (model: ScheduleFormModel, from = d(14), to = d(28)) => {
  const rangeFrom = parseNaiveDateTime(from);
  const rangeTo = parseNaiveDateTime(to);
  const { occurrences } = expandSchedule(toRule(payloadOf(model)), rangeFrom, rangeTo);

  return mergeNaiveSpans(occurrences)
    .map(({ start, end }) => ({ start: Math.max(start, rangeFrom), end: Math.min(end, rangeTo) }))
    .filter(({ start, end }) => end > start)
    .map(({ start, end }) => span(formatNaiveDateTime(start), formatNaiveDateTime(end)));
};

/** The whole occurrences (not clipped to the range) that touch `from` to `to`, as the prototype's wholeWindowsIn. */
const wholeSpans = (model: ScheduleFormModel, from: string, to: string) =>
  expandSchedule(toRule(payloadOf(model)), parseNaiveDateTime(from), parseNaiveDateTime(to))
    .occurrences.filter(({ end }) => end > parseNaiveDateTime(from))
    .map(({ start, end }) => span(formatNaiveDateTime(start), formatNaiveDateTime(end)));

/** The words the form shows for each error, in English. */
const messages = (model: ScheduleFormModel) =>
  buildSchedule(model).errors.map(({ key, values }) => i18n.t(key, { ns: 'app', ...values }));

const base = getDefaultScheduleFormModel('2026-12-16');
/** Iteration 3's recurring frame: weekly on Mon and Thu, 07:30 to 22:00, 16 to 27 Dec. Not the defaults. */
const rec3 = (): ScheduleFormModel => ({
  ...base,
  recurring: true,
  allDay: false,
  startTime: '07:30',
  endTime: '22:00',
  noEndDate: false,
  endDate: '2026-12-27',
  repeatUnit: 'week',
  weekdays: [1, 4],
});
/** Iteration 4's recurring frame: as rec3, with a window over 24 h that closes at 08:00 two days after it opens. */
const rec4 = (): ScheduleFormModel => ({ ...rec3(), endTime: '08:00', over24: true, daysAfter: 2 });
/** Both frames' not-recurring values: 16 Dec 07:30 to 27 Dec 08:00. */
const once = (): ScheduleFormModel => ({
  ...base,
  allDay: false,
  startTime: '07:30',
  endDate: '2026-12-27',
  endTime: '08:00',
});

describe('a new form', () => {
  it('opens Not recurring and All day: one window on the day it opens, Wed 16 Dec 00:00 to Thu 17 Dec 00:00', () => {
    // Adapted: the prototype's new modal also has No end date. In the admin, open with no end is the Always available
    // option above the form, which is what a new event already opens on; scheduled access opens on the one day.
    expect(payloadOf(base)).toEqual({
      periodicity: {
        type: Periodicity.Once,
        selectedDate: '2026-12-16',
        weekdays: null,
        interval: 1,
      },
      startTime: '00:00:00',
      endTime: '00:00:00',
      lengthDays: 1,
    });
    expect(spans(base)).toEqual([span(d(16), d(17))]);
  });
  it('holds no example value anywhere: every field, the hidden ones included', () => {
    expect(getDefaultScheduleFormModel('2026-12-16')).toEqual({
      recurring: false,
      allDay: true,
      startDate: '2026-12-16',
      startTime: '00:00',
      noEndDate: true,
      endDate: '2026-12-16',
      endTime: '23:59',
      repeatEvery: 1,
      repeatUnit: 'day',
      weekdays: [],
      over24: false,
      daysAfter: null,
    });
  });
});

describe('Recurring, as it first opens', () => {
  it('is every day, all day, no end: one window per day from Wed 16 Dec on, with nothing else chosen', () => {
    const recurring = { ...base, recurring: true };
    expect([
      recurring.repeatEvery,
      recurring.repeatUnit,
      recurring.weekdays,
      recurring.allDay,
      recurring.noEndDate,
      recurring.over24,
      recurring.daysAfter,
    ]).toEqual([1, 'day', [], true, true, false, null]);
    const daily = Array.from({ length: 12 }, (_, i) => span(d(16 + i), d(17 + i)));
    expect(spans(recurring, d(14), d(28))).toEqual(daily);
  });
  it('switched to weekly, Save asks for a day; Greater than 24-hour window on, it asks for Days after start', () => {
    // Adapted: one form, so Iteration 3's "Choose at least one day of the week." is Iteration 4's words.
    expect(messages({ ...base, recurring: true, repeatUnit: 'week' })).toEqual([
      'Choose at least one day for the window to start on.',
    ]);
    expect(
      messages({ ...base, recurring: true, repeatUnit: 'week', weekdays: [3], over24: true }),
    ).toEqual(['Days after start must be a whole number from 1 to 29.']);
    // Adapted: all day runs to the end of the last day, one day past "Days after start", so all day takes 1 to 29 and
    // the window stays within the backend's 30 days; a timed window takes 1 to 30, as the prototype's.
    expect(
      messages({
        ...base,
        recurring: true,
        repeatUnit: 'week',
        weekdays: [3],
        allDay: false,
        over24: true,
      }),
    ).toEqual(['Days after start must be a whole number from 1 to 30.']);
  });
});

describe('Iteration 3', () => {
  it('weekly Mon and Thu 07:30-22:00 within 16-27 Dec opens Thu 17, Mon 21 and Thu 24', () => {
    expect(spans(rec3())).toEqual([
      span(d(17, 7, 30), d(17, 22)),
      span(d(21, 7, 30), d(21, 22)),
      span(d(24, 7, 30), d(24, 22)),
    ]);
  });
  it('an earlier end time is on the next day, so the window is under 24 hours (07:30 to 05:00 is 21.5 h)', () => {
    const payload = payloadOf({ ...rec3(), endTime: '05:00' });
    expect([payload.lengthDays, payload.endTime]).toEqual([1, '05:00:00']);
    const [first] = expandSchedule(
      toRule(payload),
      parseNaiveDateTime(d(14)),
      parseNaiveDateTime(d(28)),
    ).occurrences;
    expect(first.end - first.start).toBe(21.5 * HOUR_MS);
    expect(spans({ ...rec3(), endTime: '05:00' })[0]).toEqual(span(d(17, 7, 30), d(18, 5)));
  });
  it('the period runs through the end of its end date', () => {
    // One window a day, the last ending at midnight after the end date, the 27th.
    expect(spans({ ...rec3(), repeatUnit: 'day', allDay: true })).toEqual(
      Array.from({ length: 12 }, (_, i) => span(d(16 + i), d(17 + i))),
    );
  });
  it('not recurring is one continuous window', () => {
    expect(spans(once())).toEqual([span(d(16, 7, 30), d(27, 8))]);
  });
  it('refuses an end before the start, and a week with no days', () => {
    expect(messages({ ...once(), endDate: '2026-12-15' })).toEqual(['Ends must be after Starts.']);
    expect(messages({ ...rec3(), weekdays: [] })).toEqual([
      'Choose at least one day for the window to start on.',
    ]);
  });
});

describe('Iteration 4', () => {
  it('weekly, over 24 h, 2 days after start at 08:00: Thu 17 07:30-Sat 19 08:00, Mon 21-Wed 23, Thu 24-Sat 26', () => {
    expect(spans(rec4())).toEqual([
      span(d(17, 7, 30), d(19, 8)),
      span(d(21, 7, 30), d(23, 8)),
      span(d(24, 7, 30), d(26, 8)),
    ]);
    expect(getWeeklySummary(rec4(), WEEKDAY_LABELS)).toBe(
      'Mon 07:30–Wed 08:00; Thu 07:30–Sat 08:00',
    );
  });
  it('a window the period cuts off ends with the period (the end of Sun 27)', () => {
    // Adapted: the period ends at the end of its end date, so the Saturday window is cut at midnight after the 27th,
    // not at 08:00 on it.
    expect(spans({ ...rec4(), weekdays: [6] })).toEqual([
      span(d(19, 7, 30), d(21, 8)),
      span(d(26, 7, 30), d(28)),
    ]);
  });
  it('daily with a first window of Wed 16 07:30 to Fri 18 08:00: the windows overlap and stay one continuous span', () => {
    // Adapted: as above, the span runs to the end of the 27th.
    expect(spans({ ...rec4(), repeatUnit: 'day' })).toEqual([span(d(16, 7, 30), d(28))]);
  });
  it('every 3 days with a 1-day first window leaves gaps', () => {
    expect(spans({ ...rec4(), repeatUnit: 'day', repeatEvery: 3, daysAfter: 1 })).toEqual([
      span(d(16, 7, 30), d(17, 8)),
      span(d(19, 7, 30), d(20, 8)),
      span(d(22, 7, 30), d(23, 8)),
      span(d(25, 7, 30), d(26, 8)),
    ]);
  });
  it('over 24 h must really be over 24 h', () => {
    expect(messages({ ...rec4(), daysAfter: 1, endTime: '07:00' })[0]).toMatch(
      /more than 24 hours/,
    );
    expect(messages({ ...rec4(), daysAfter: 1, endTime: '08:00' })).toEqual([]);
  });
  it('refuses each invalid weekly state with its own words', () => {
    expect(messages({ ...rec4(), weekdays: [] })).toEqual([
      'Choose at least one day for the window to start on.',
    ]);
    for (const daysAfter of [NaN, null, 0, 1.5, 31]) {
      expect(messages({ ...rec4(), daysAfter })).toEqual([
        'Days after start must be a whole number from 1 to 30.',
      ]);
    }
    expect(messages({ ...rec4(), daysAfter: 30 })).toEqual([]);
    // Adapted: a recurring period has dates only, so its end before its start reads as dates; "Ends must be after
    // Starts." is the not-recurring window's, with times.
    expect(messages({ ...rec4(), endDate: '2026-12-15' })).toEqual([
      'End date must be on or after the start date.',
    ]);
    expect(messages({ ...once(), endDate: '2026-12-15' })).toEqual(['Ends must be after Starts.']);
    expect(messages({ ...once(), allDay: true, endDate: '2026-12-15' })).toEqual([
      'End date must be on or after the start date.',
    ]);
  });
  it('the first daily window opens on the first day of the period, so it cannot start outside it', () => {
    // Adapted: the prototype refuses a first window dated before the period. The backend opens the first window on the
    // period's start date, so the form has no first-window date to get wrong.
    const model = { ...rec4(), repeatUnit: 'day' as const, over24: false, endTime: '09:00' };
    expect(payloadOf(model).periodicity.startDate).toBe('2026-12-16');
    expect(spans(model)[0]).toEqual(span(d(16, 7, 30), d(16, 9)));
  });
  it('the same weekly window under Iteration 3 cannot pass 24 hours: its longest is 07:30 to 07:30 next day', () => {
    const payload = payloadOf({ ...rec3(), endTime: '07:30' });
    expect([payload.lengthDays, payload.startTime, payload.endTime]).toEqual([
      1,
      '07:30:00',
      '07:30:00',
    ]);
    expect(spans({ ...rec3(), endTime: '07:30' })[0]).toEqual(span(d(17, 7, 30), d(18, 7, 30)));
    // Iteration 3 has no "Greater than 24-hour window", except to turn off one a stored event already has.
    expect([
      getIsOver24Available(false, 3),
      getIsOver24Available(true, 3),
      getIsOver24Available(false, 4),
    ]).toEqual([false, true, true]);
  });
});

describe('across a DST change and a week boundary', () => {
  const m = (month: number, day: number, h = 0, mm = 0) =>
    `2027-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}T${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  it('a weekly all-day window on the spring-forward Sunday ends at midnight, not 01:00', () => {
    const model = {
      ...rec3(),
      weekdays: [7],
      allDay: true,
      startDate: '2027-03-08',
      endDate: '2027-03-21',
    };
    expect(spans(model, m(3, 8), m(3, 22))).toEqual([
      span(m(3, 14), m(3, 15)),
      span(m(3, 21), m(3, 22)),
    ]);
    const [first] = expandSchedule(
      toRule(payloadOf(model)),
      parseNaiveDateTime(m(3, 8)),
      parseNaiveDateTime(m(3, 22)),
    ).occurrences;
    expect([
      getLocalDateFromNaive(first.end).getHours(),
      getLocalDateFromNaive(first.end).getDate(),
    ]).toEqual([0, 15]);
    // A legacy weekly row whose selectedDate is that Sunday (ISO weekday 7) reloads as weekly on Sunday, all day.
    const legacy: StoredSchedule = {
      periodicityType: Periodicity.Weekly,
      selectedDate: '2027-03-14',
      startDate: '2027-03-08',
      endDate: '2027-03-21',
      startTime: '00:00:00',
      endTime: '23:59:00',
    };
    const reloaded = getScheduleFormModel(legacy, '2027-03-08');
    expect([reloaded.repeatUnit, reloaded.weekdays, reloaded.allDay]).toEqual(['week', [7], true]);
    expect(spans(reloaded, m(3, 8), m(3, 22))).toEqual([
      span(m(3, 14), m(3, 15)),
      span(m(3, 21), m(3, 22)),
    ]);
  });
  it('a window measured across the fall-back night keeps its clock length when it repeats (07:30 to 08:00 next day)', () => {
    // Adapted: the last window is cut at the end of the end date, the 12th, not at 08:00 on it.
    const model = {
      ...rec4(),
      repeatUnit: 'day' as const,
      repeatEvery: 3,
      startDate: '2027-11-06',
      endDate: '2027-11-12',
      daysAfter: 1,
    };
    expect(spans(model, m(11, 6), m(11, 14))).toEqual([
      span(m(11, 6, 7, 30), m(11, 7, 8)),
      span(m(11, 9, 7, 30), m(11, 10, 8)),
      span(m(11, 12, 7, 30), m(11, 13)),
    ]);
  });
  it('a first window ending in the skipped spring-forward hour keeps the length typed (01:30 to 02:30 is 1 h)', () => {
    const model = {
      ...rec4(),
      repeatUnit: 'day' as const,
      over24: false,
      startDate: '2027-03-14',
      endDate: '2027-03-17',
      startTime: '01:30',
      endTime: '02:30',
    };
    expect(payloadOf(model).lengthDays).toBe(0);
    expect(spans(model, m(3, 15), m(3, 16))).toEqual([span(m(3, 15, 1, 30), m(3, 15, 2, 30))]);
    expect(spans(model, m(3, 14), m(3, 15))).toEqual([span(m(3, 14, 1, 30), m(3, 14, 2, 30))]);
  });
  it("a window that opened in the week before shows from Monday's midnight", () => {
    // Adapted: the period runs to the end of Sun 27, so that Sunday's 22:00 window opens too, cut at midnight.
    const model = { ...rec4(), weekdays: [7], startTime: '22:00', daysAfter: 2, endTime: '22:00' };
    expect(spans(model, d(21), d(28))).toEqual([span(d(21), d(22, 22)), span(d(27, 22), d(28))]);
  });
});

describe('month view', () => {
  it('a window that runs into the range keeps its real start and end; a one-off window can last at most 30 days', () => {
    // A weekly window that ends before the range is not in it; the one that runs into the range is, whole.
    const weekly = { ...rec4(), weekdays: [7], startTime: '22:00', daysAfter: 2, endTime: '22:00' };
    expect(wholeSpans(weekly, d(21), d(28))[0]).toEqual(span(d(20, 22), d(22, 22)));
    expect(wholeSpans(weekly, d(21), d(28)).map(([start]) => start)).not.toContain(d(13, 22));
    // Adapted: the prototype's once window of three years is not a scheduled window the backend can hold (lengthDays
    // is at most 30); the form refuses it, and Always available is the way to stay open that long.
    expect(messages({ ...once(), startDate: '2026-01-01', endDate: '2028-12-31' })).toEqual([
      'A window can close at most 30 days after the day it opens.',
    ]);
  });
  it('a recurring all-day schedule is one window per day; a one-off all-day event over several days stays one window', () => {
    const daily = { ...base, recurring: true };
    expect(wholeSpans(daily, d(21), d(28)).filter(([start]) => start >= d(21))).toEqual(
      Array.from({ length: 7 }, (_, i) => span(d(21 + i), d(22 + i))),
    );
    const oneOff = { ...base, startDate: '2026-12-21', endDate: '2026-12-23' };
    expect(payloadOf(oneOff).lengthDays).toBe(3);
    expect(wholeSpans(oneOff, d(21), d(28))).toEqual([span(d(21), d(24))]);
  });
  it('all day is 00:00 to 00:00 over whole days, and only legacy 00:00 to 23:59 also reads as all day', () => {
    // Adapted: the backend keeps no all-day flag, so the prototype's timed 00:00 to 00:00 window of 48 h and an
    // all-day window over two days are the same row; the form reopens it as all day. The prototype's point, that the
    // endpoints alone don't make a window all day, holds for the times: 09:00 to 23:59 is timed.
    const timed = payloadOf({
      ...rec4(),
      weekdays: [2],
      startTime: '00:00',
      daysAfter: 2,
      endTime: '00:00',
    });
    const allDay = payloadOf({ ...rec4(), weekdays: [2], allDay: true, daysAfter: 1 });
    expect(timed).toEqual(allDay);
    const stored = (startTime: string, endTime: string, lengthDays?: number): StoredSchedule => ({
      periodicityType: Periodicity.Daily,
      selectedDate: null,
      startDate: '2026-12-21',
      endDate: '2026-12-27',
      startTime,
      endTime,
      lengthDays,
    });
    expect(getScheduleFormModel(stored('00:00:00', '00:00:00', 2), '2026-12-21')).toMatchObject({
      allDay: true,
      over24: true,
      daysAfter: 1,
    });
    expect(getScheduleFormModel(stored('00:00:00', '23:59:00'), '2026-12-21').allDay).toBe(true);
    expect(getScheduleFormModel(stored('09:00:00', '23:59:00'), '2026-12-21').allDay).toBe(false);
  });
  it('every form path keeps the all-day toggle that governs its window, and reopens with it', () => {
    // Adapted: the prototype has a toggle per card and checks each path against the others set the other way; the
    // admin's form has one, so each path is checked with times that would show if it were ignored.
    for (const allDay of [true, false]) {
      const paths: [string, ScheduleFormModel][] = [
        ['once', { ...once(), allDay, endDate: '2026-12-18' }],
        ['daily', { ...rec3(), repeatUnit: 'day', allDay }],
        ['weekly', { ...rec3(), allDay }],
        ['weekly over 24 h', { ...rec4(), allDay }],
      ];
      for (const [name, model] of paths) {
        const payload = getSchedulePayload(model);
        const isWholeDays = payload.startTime === '00:00:00' && payload.endTime === '00:00:00';
        expect([name, isWholeDays]).toEqual([name, allDay]);
        const reloaded = getScheduleFormModel(
          {
            periodicityType: payload.periodicity.type,
            selectedDate: payload.periodicity.selectedDate ?? null,
            startDate: payload.periodicity.startDate ?? null,
            endDate: payload.periodicity.endDate ?? null,
            startTime: payload.startTime,
            endTime: payload.endTime,
            weekdays: payload.periodicity.weekdays,
            interval: payload.periodicity.interval,
            lengthDays: payload.lengthDays,
          },
          '2026-12-16',
        );
        expect([name, reloaded.allDay]).toEqual([name, allDay]);
      }
    }
  });
  it('recurring windows that overlap still merge: daily 07:30 to 08:00 the next day is one continuous window', () => {
    const model = {
      ...rec4(),
      repeatUnit: 'day' as const,
      startDate: '2026-12-21',
      endDate: '2026-12-23',
      daysAfter: 1,
    };
    expect(spans(model, d(21), d(28))).toEqual([span(d(21, 7, 30), d(24))]);
  });
});
