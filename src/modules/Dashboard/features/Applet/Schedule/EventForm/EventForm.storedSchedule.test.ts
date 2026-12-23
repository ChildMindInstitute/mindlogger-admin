import { UseFormGetValues } from 'react-hook-form';

import { Periodicity, TimerType } from 'modules/Dashboard/api';
import { CreateEventsData } from 'modules/Dashboard/state';
import { createEvents } from 'modules/Dashboard/state/CalendarEvents/CalendarEvents.utils';

import { getDefaultValues, getEventPayload } from './EventForm.utils';
import { EventFormValues } from './EventForm.types';

const defaultStartDate = new Date(2026, 11, 20);

const getStored = (fields: Partial<CreateEventsData>): CreateEventsData => ({
  activityOrFlowId: 'activity-id',
  eventId: 'event-id',
  activityOrFlowName: 'Activity',
  periodicityType: Periodicity.Weekly,
  selectedDate: '2026-12-03',
  startDate: '2026-12-01',
  endDate: null,
  startTime: '09:00:00',
  endTime: '10:00:00',
  isAlwaysAvailable: false,
  colors: ['', ''],
  flowId: null,
  nextYearDateString: null,
  currentYear: 2026,
  oneTimeCompletion: false,
  accessBeforeSchedule: false,
  timerType: TimerType.NotSet,
  timer: null,
  notification: null,
  ...fields,
});

/** Opens a stored event from the calendar in the form, changes `changes`, and builds the body the save sends. */
const save = (stored: CreateEventsData, changes: Partial<EventFormValues> = {}) => {
  const [calendarEvent] = createEvents(stored);
  const values = { ...getDefaultValues(defaultStartDate, calendarEvent), ...changes };
  const getValues = ((names: (keyof EventFormValues)[]) =>
    names.map(
      (name) => values[name as keyof typeof values],
    )) as unknown as UseFormGetValues<EventFormValues>;
  const { periodicity, lengthDays } = getEventPayload(
    defaultStartDate,
    getValues,
    undefined,
    stored,
  );

  return { periodicity, lengthDays };
};

const everyTwoWeeks = getStored({ weekdays: [1, 4], interval: 2, lengthDays: 2 });

describe('saving an event with weekdays, interval and lengthDays from the original form', () => {
  test.each`
    description                          | stored
    ${'every 2 weeks, Mon and Thu'}      | ${everyTwoWeeks}
    ${'every 3 days'}                    | ${getStored({ periodicityType: Periodicity.Daily, selectedDate: null, weekdays: null, interval: 3, lengthDays: 0 })}
    ${'one time, 4 days'}                | ${getStored({ periodicityType: Periodicity.Once, startDate: null, weekdays: null, interval: 1, lengthDays: 4 })}
    ${'weekdays'}                        | ${getStored({ periodicityType: Periodicity.Weekdays, selectedDate: null, weekdays: [1, 2, 3, 4, 5], interval: 1, lengthDays: 0 })}
    ${'monthly'}                         | ${getStored({ periodicityType: Periodicity.Monthly, selectedDate: '2026-12-01', weekdays: null, interval: 1, lengthDays: 1 })}
    ${'a legacy weekly row, backfilled'} | ${getStored({ selectedDate: '2026-12-01', weekdays: [2], interval: 1, lengthDays: 0 })}
  `('$description: an unchanged save sends the schedule back as stored', ({ stored }) => {
    const { periodicity, lengthDays } = save(stored);
    expect(periodicity).toEqual({
      type: stored.periodicityType,
      interval: stored.interval,
      ...(stored.startDate && { startDate: stored.startDate }),
      ...(stored.selectedDate && { selectedDate: stored.selectedDate }),
      ...(stored.weekdays && { weekdays: stored.weekdays }),
    });
    expect(lengthDays).toBe(stored.lengthDays);
  });

  test('new times: the length is left for the backend to derive, the repeat is kept', () => {
    const { periodicity, lengthDays } = save(everyTwoWeeks, { endTime: '11:00' });
    expect(periodicity).toMatchObject({ weekdays: [1, 4], interval: 2 });
    expect(lengthDays).toBeUndefined();
  });

  test('a new start date: the weekday is the start date’s, as the form shows it', () => {
    const { periodicity, lengthDays } = save(everyTwoWeeks, { startDate: new Date(2026, 11, 9) });
    expect(periodicity).toEqual({
      type: Periodicity.Weekly,
      startDate: '2026-12-09',
      selectedDate: '2026-12-09',
      interval: 2,
    });
    expect(lengthDays).toBe(2);
  });

  test('another frequency: none of the three is sent', () => {
    const { periodicity, lengthDays } = save(everyTwoWeeks, { periodicity: Periodicity.Daily });
    expect(periodicity).toEqual({ type: Periodicity.Daily, startDate: '2026-12-01' });
    expect(lengthDays).toBeUndefined();
  });

  test('always available: none of the three is sent', () => {
    const { periodicity, lengthDays } = save(everyTwoWeeks, { alwaysAvailable: true });
    expect(periodicity).toEqual({ type: Periodicity.Always, selectedDate: '2026-12-20' });
    expect(lengthDays).toBeUndefined();
  });

  test('an event from an older backend: the body is as before', () => {
    const { periodicity, lengthDays } = save(getStored({}));
    expect(periodicity).toEqual({
      type: Periodicity.Weekly,
      startDate: '2026-12-01',
      selectedDate: '2026-12-01',
    });
    expect(lengthDays).toBeUndefined();
  });
});
