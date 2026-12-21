import { ScheduleRepeatUnit } from '../ScheduleModel';

export const enum Recurrence {
  Recurring = 'recurring',
  NotRecurring = 'notRecurring',
}

/** While a window is open, how often the activity can be submitted. Only once per window is offered today. */
export const enum SubmissionLimit {
  OncePerWindow = 'oncePerWindow',
  Unlimited = 'unlimited',
}

export const recurrenceButtons = [
  { value: Recurrence.Recurring, label: 'scheduleRecurring' },
  { value: Recurrence.NotRecurring, label: 'scheduleNotRecurring' },
];

/** The Unit dropdown's text for each value: the values stay day, week and month (the prototype's UNIT_LABELS). */
export const repeatUnitOptions: { value: ScheduleRepeatUnit; labelKey: string }[] = [
  { value: 'day', labelKey: 'scheduleUnitDays' },
  { value: 'week', labelKey: 'scheduleUnitWeeks' },
  { value: 'month', labelKey: 'scheduleUnitMonths' },
];

/** 1 January 2024 is a Monday: the days after it name the ISO weekdays 1 to 7. */
export const FIRST_MONDAY = new Date(2024, 0, 1);
