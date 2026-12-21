// Where the calendar's drawing changed with the new schedule model, pinned to what the apps already do (scheduling
// model, sections 5 and 6). Every event here carries weekdays, interval and lengthDays, as the new backend sends them
// for every row, legacy shapes included (backfilled).
import { format } from 'date-fns';

import { Periodicity, TimerType } from 'modules/Dashboard/api';

import { CalendarEvent, CreateEventsData } from './CalendarEvents.schema';
import { createEvents } from './CalendarEvents.utils';

const getEventData = (override: Partial<CreateEventsData>): CreateEventsData => ({
  activityOrFlowId: 'activity-id',
  eventId: 'event-id',
  activityOrFlowName: 'Activity',
  periodicityType: Periodicity.Daily,
  selectedDate: null,
  startDate: '2026-12-01',
  endDate: null,
  startTime: '09:00:00',
  endTime: '17:00:00',
  isAlwaysAvailable: false,
  colors: ['#111111', '#eeeeee'],
  flowId: null,
  nextYearDateString: null,
  currentYear: 2026,
  oneTimeCompletion: null,
  accessBeforeSchedule: false,
  timerType: TimerType.NotSet,
  timer: null,
  notification: null,
  weekdays: null,
  interval: 1,
  lengthDays: 0,
  ...override,
});

const formatEntries = (entries: CalendarEvent[]) =>
  entries.map(({ start, end, eventSpanAfter, eventSpanBefore }) => ({
    start: format(start, "yyyy-MM-dd'T'HH:mm"),
    end: format(end, "yyyy-MM-dd'T'HH:mm"),
    eventSpanAfter: !!eventSpanAfter,
    eventSpanBefore: !!eventSpanBefore,
  }));

describe('createEvents: edge changes, matching the apps', () => {
  test("(i) an overnight schedule's last night ends at midnight on its end date, as the app cuts its last window at the end of endDate", () => {
    const entries = createEvents(
      getEventData({
        startDate: '2026-12-01',
        endDate: '2026-12-03',
        startTime: '22:00:00',
        endTime: '06:00:00',
        lengthDays: 1,
      }),
    );

    expect(formatEntries(entries)).toEqual([
      {
        start: '2026-12-01T22:00',
        end: '2026-12-01T23:59',
        eventSpanAfter: true,
        eventSpanBefore: false,
      },
      {
        start: '2026-12-02T00:00',
        end: '2026-12-02T06:00',
        eventSpanAfter: false,
        eventSpanBefore: true,
      },
      {
        start: '2026-12-02T22:00',
        end: '2026-12-02T23:59',
        eventSpanAfter: true,
        eventSpanBefore: false,
      },
      {
        start: '2026-12-03T00:00',
        end: '2026-12-03T06:00',
        eventSpanAfter: false,
        eventSpanBefore: true,
      },
      // The last night: cut at midnight after Dec 3, so nothing on Dec 4.
      {
        start: '2026-12-03T22:00',
        end: '2026-12-03T23:59',
        eventSpanAfter: false,
        eventSpanBefore: false,
      },
    ]);
  });

  test('(ii) a legacy row with equal start and end times draws nothing, as a from == to window never opens on either app', () => {
    const entries = createEvents(
      getEventData({
        endDate: '2026-12-03',
        startTime: '09:00:00',
        endTime: '09:00:00',
        lengthDays: 0,
      }),
    );

    expect(entries).toEqual([]);
  });

  test('(iii) MONTHLY respects startDate, as the apps open windows only inside the availability period', () => {
    const entries = createEvents(
      getEventData({
        periodicityType: Periodicity.Monthly,
        selectedDate: '2026-01-06',
        startDate: '2026-01-08',
        endDate: '2026-03-25',
      }),
    );

    // Jan 6 is before the period starts on Jan 8.
    expect(formatEntries(entries).map(({ start }) => start)).toEqual([
      '2026-02-06T09:00',
      '2026-03-06T09:00',
    ]);
  });

  test('(iv) a window open on Dec 31 carries into January when the next year is viewed, as the apps count the window that opened yesterday as still open', () => {
    const entries = createEvents(
      getEventData({
        startDate: '2026-12-01',
        startTime: '22:00:00',
        endTime: '06:00:00',
        lengthDays: 1,
        nextYearDateString: '2027-01-01',
        currentYear: 2027,
      }),
    );

    expect(formatEntries(entries).slice(0, 3)).toEqual([
      {
        start: '2026-12-31T22:00',
        end: '2026-12-31T23:59',
        eventSpanAfter: true,
        eventSpanBefore: false,
      },
      {
        start: '2027-01-01T00:00',
        end: '2027-01-01T06:00',
        eventSpanAfter: false,
        eventSpanBefore: true,
      },
      {
        start: '2027-01-01T22:00',
        end: '2027-01-01T23:59',
        eventSpanAfter: true,
        eventSpanBefore: false,
      },
    ]);
  });

  test.each`
    periodicityType       | selectedDate    | startDate       | endDate
    ${Periodicity.Daily}  | ${null}         | ${'2027-03-01'} | ${null}
    ${Periodicity.Daily}  | ${null}         | ${'2027-03-01'} | ${'2027-06-01'}
    ${Periodicity.Weekly} | ${'2027-03-03'} | ${'2027-03-01'} | ${'2027-06-01'}
    ${Periodicity.Once}   | ${'2027-03-01'} | ${null}         | ${null}
  `(
    '(v) a $periodicityType event that starts after the viewed year draws nothing, as the apps open nothing before it starts (endDate $endDate)',
    ({ periodicityType, selectedDate, startDate, endDate }) => {
      const entries = createEvents(
        getEventData({
          periodicityType,
          selectedDate,
          startDate,
          endDate,
          currentYear: 2026,
          // As the backend sends a WEEKLY row: the weekday of selectedDate (Wednesday).
          weekdays: periodicityType === Periodicity.Weekly ? [3] : null,
        }),
      );

      expect(entries).toEqual([]);
    },
  );
});

describe('createEvents: always-available, as the apps', () => {
  const getAlwaysData = (override: Partial<CreateEventsData>) =>
    getEventData({
      periodicityType: Periodicity.Always,
      isAlwaysAvailable: true,
      // The hooks pass the activity's creation date as selectedDate.
      selectedDate: '2026-11-20',
      startDate: null,
      startTime: '00:00:00',
      endTime: '23:59:00',
      oneTimeCompletion: false,
      accessBeforeSchedule: null,
      weekdays: null,
      interval: 1,
      lengthDays: null,
      ...override,
    });

  test('is capped at the end of endDate, as the apps cap it', () => {
    const entries = createEvents(getAlwaysData({ startDate: '2026-12-01', endDate: '2026-12-03' }));

    expect(formatEntries(entries)).toEqual([
      {
        start: '2026-12-01T00:00',
        end: '2026-12-01T23:59',
        eventSpanAfter: false,
        eventSpanBefore: false,
      },
      {
        start: '2026-12-02T00:00',
        end: '2026-12-02T23:59',
        eventSpanAfter: false,
        eventSpanBefore: false,
      },
      {
        start: '2026-12-03T00:00',
        end: '2026-12-03T23:59',
        eventSpanAfter: false,
        eventSpanBefore: false,
      },
    ]);
    expect(entries[0]).toMatchObject({
      alwaysAvailable: true,
      allDay: true,
      backgroundColor: '#111111',
      periodicity: Periodicity.Always,
      eventCurrentDate: '01 Dec 2026',
    });
  });

  test('"available from" opens on startDate at startTime, as the apps open it', () => {
    const entries = createEvents(getAlwaysData({ startDate: '2026-12-01', startTime: '09:00:00' }));

    expect(entries).toHaveLength(31);
    expect(formatEntries(entries).slice(0, 2)).toEqual([
      {
        start: '2026-12-01T09:00',
        end: '2026-12-01T23:59',
        eventSpanAfter: false,
        eventSpanBefore: false,
      },
      {
        start: '2026-12-02T00:00',
        end: '2026-12-02T23:59',
        eventSpanAfter: false,
        eventSpanBefore: false,
      },
    ]);
    expect(formatEntries(entries).at(-1)?.start).toBe('2026-12-31T00:00');
  });

  test('with no startDate, is drawn from the creation date to the end of the year, as before', () => {
    const entries = createEvents(getAlwaysData({ selectedDate: '2026-03-10' }));

    expect(entries).toHaveLength(297);
    expect(formatEntries(entries)[0]).toEqual({
      start: '2026-03-10T00:00',
      end: '2026-03-10T23:59',
      eventSpanAfter: false,
      eventSpanBefore: false,
    });
    expect(formatEntries(entries).at(-1)?.end).toBe('2026-12-31T23:59');
  });

  test('with no startDate, fills the whole of a later year when that year is viewed', () => {
    const entries = createEvents(
      getAlwaysData({
        selectedDate: '2026-03-10',
        nextYearDateString: '2027-01-01',
        currentYear: 2027,
      }),
    );

    expect(entries).toHaveLength(365);
    expect(formatEntries(entries)[0].start).toBe('2027-01-01T00:00');
  });
});
