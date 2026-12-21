// The schedule form's model (M2-11276): form values to the backend's event fields, and a stored event back to form
// values. Ported from the schedule prototype's build4 (hotavocado/schedule-modal-proto, src/forms.ts at d3df03c) and
// adapted to the backend's fields: the prototype keeps a window length in milliseconds and a first-window date; the
// backend keeps lengthDays (the window closes that many days after the day it opens, at endTime, 0 to 30) and opens
// the first window on startDate. Dates are naive local calendar dates, so the arithmetic is on day numbers, never
// on Dates: no DST hour can shift a length.
import { Periodicity } from 'modules/Dashboard/api';
import { DEFAULT_END_TIME, DEFAULT_START_TIME } from 'shared/consts';

import { SCHEDULE_FORM_ITERATION, SCHEDULE_MAX_LENGTH_DAYS } from '../EventForm.const';
import {
  AvailabilityPayload,
  BackfilledScheduleFields,
  BuiltSchedule,
  DateString,
  GetAvailabilityPayload,
  ScheduleError,
  ScheduleFormModel,
  SchedulePayload,
  ScheduleRepeatUnit,
  StoredSchedule,
  TimeString,
} from './ScheduleModel.types';

const DAY_MS = 24 * 60 * 60 * 1000;
const MINUTES_IN_DAY = 24 * 60;
const MIDNIGHT = DEFAULT_START_TIME;
/** ISO weekdays of the WEEKDAYS periodicity. */
export const WORKING_DAYS = [1, 2, 3, 4, 5];

const getDayNumber = (date: DateString) => {
  const [year, month, day] = date.split('-').map(Number);

  return Date.UTC(year, month - 1, day) / DAY_MS;
};
const getDateOfDay = (day: number): DateString => new Date(day * DAY_MS).toISOString().slice(0, 10);
export const addDaysToDate = (date: DateString, days: number) =>
  getDateOfDay(getDayNumber(date) + days);
export const getDaysBetween = (from: DateString, to: DateString) =>
  getDayNumber(to) - getDayNumber(from);
/** ISO weekday: 1 = Monday ... 7 = Sunday. */
export const getIsoWeekday = (date: DateString) =>
  new Date(getDayNumber(date) * DAY_MS).getUTCDay() || 7;
const getMinutes = (time: TimeString) => {
  const [hours, minutes] = time.split(':').map(Number);

  return hours * 60 + minutes;
};
/** HH:mm of an HH:mm or HH:mm:ss time. */
const toTimeString = (time?: string | null): TimeString | null => (time ? time.slice(0, 5) : null);
const toApiTime = (time: TimeString) => `${time}:00`;

/**
 * The fields the backend derives for a row: as sent, or as its backfill fills a legacy row (migration
 * 2026_12_20_19_26, and EventRequest.effective_*): lengthDays 1 if the end time is before the start time, else 0
 * (null for ALWAYS); weekdays the ISO weekday of selectedDate for WEEKLY, Monday to Friday for WEEKDAYS, else null;
 * interval 1.
 */
export const getBackfilledScheduleFields = ({
  periodicityType,
  selectedDate,
  startTime,
  endTime,
  weekdays,
  interval,
  lengthDays,
}: StoredSchedule): BackfilledScheduleFields => {
  const getWeekdays = () => {
    if (weekdays !== null && weekdays !== undefined) {
      return [...new Set(weekdays)].sort((a, b) => a - b);
    }
    if (periodicityType === Periodicity.Weekly && selectedDate)
      return [getIsoWeekday(selectedDate)];
    if (periodicityType === Periodicity.Weekdays) return [...WORKING_DAYS];

    return null;
  };
  const getLengthDays = () => {
    if (lengthDays !== null && lengthDays !== undefined) return lengthDays;
    if (periodicityType === Periodicity.Always || !startTime || !endTime) return null;

    return getMinutes(endTime) < getMinutes(startTime) ? 1 : 0;
  };

  return { weekdays: getWeekdays(), interval: interval ?? 1, lengthDays: getLengthDays() };
};

/**
 * What a new schedule opens with, as the prototype's: not recurring, all day; recurring would be every 1 day with no
 * end date and no weekday chosen. A time a control reveals is 00:00 to 23:59, and every date is `date`.
 */
export const getDefaultScheduleFormModel = (date: DateString): ScheduleFormModel => ({
  recurring: false,
  allDay: true,
  startDate: date,
  startTime: DEFAULT_START_TIME,
  noEndDate: true,
  endDate: date,
  endTime: DEFAULT_END_TIME,
  repeatEvery: 1,
  repeatUnit: 'day',
  weekdays: [],
  over24: false,
  daysAfter: null,
});

const getRepeatUnit = (periodicity: Periodicity): ScheduleRepeatUnit => {
  if (periodicity === Periodicity.Daily) return 'day';
  if (periodicity === Periodicity.Monthly) return 'month';

  return 'week';
};

/**
 * A stored event as form values, legacy rows included: their weekdays, interval and lengthDays are derived as the
 * backend's backfill derives them, and the legacy all-day 00:00 to 23:59 shows as all day. An ALWAYS event has no
 * schedule: the form's defaults on `defaultDate`.
 */
export const getScheduleFormModel = (
  stored: StoredSchedule,
  defaultDate: DateString,
): ScheduleFormModel => {
  const model = getDefaultScheduleFormModel(defaultDate);
  const { periodicityType, selectedDate, startDate, endDate } = stored;
  if (periodicityType === Periodicity.Always) return model;

  const { weekdays, interval, lengthDays } = getBackfilledScheduleFields(stored);
  const startTime = toTimeString(stored.startTime) ?? DEFAULT_START_TIME;
  const endTime = toTimeString(stored.endTime) ?? DEFAULT_END_TIME;
  const length = lengthDays ?? 0;
  const isLegacyAllDay = startTime === MIDNIGHT && endTime === DEFAULT_END_TIME && length === 0;
  const allDay = isLegacyAllDay || (startTime === MIDNIGHT && endTime === MIDNIGHT && length >= 1);
  // All day keeps the times a control reveals at their defaults.
  const times = allDay ? {} : { startTime, endTime };

  if (periodicityType === Periodicity.Once) {
    const day = selectedDate ?? startDate ?? defaultDate;
    const getEndDate = () => {
      if (!allDay) return addDaysToDate(day, length);

      // All day ends on its last whole day: 00:00 lengthDays later is the end of the day before.
      return isLegacyAllDay ? day : addDaysToDate(day, length - 1);
    };

    return { ...model, ...times, allDay, startDate: day, endDate: getEndDate() };
  }

  const repeatUnit = getRepeatUnit(periodicityType);
  const periodStart = startDate ?? selectedDate ?? defaultDate;
  const getOver24 = () => {
    if (allDay) return !isLegacyAllDay && length >= 2;

    return length >= 2 || (length === 1 && getMinutes(endTime) > getMinutes(startTime));
  };
  const over24 = getOver24();
  const getDaysAfter = () => {
    if (!over24) return null;

    // All day runs to the end of the day daysAfter days later: 00:00 the day after that.
    return allDay ? length - 1 : length;
  };

  return {
    ...model,
    ...times,
    recurring: true,
    allDay,
    startDate: periodStart,
    noEndDate: !endDate,
    endDate: endDate ?? periodStart,
    repeatEvery: repeatUnit === 'month' ? 1 : interval,
    repeatUnit,
    weekdays: repeatUnit === 'week' ? (weekdays ?? []) : [],
    over24,
    daysAfter: getDaysAfter(),
  };
};

/** The most "Days after start" a window can take: all day runs one day further, to the end of that day. */
export const getMaxDaysAfter = (allDay: boolean) =>
  allDay ? SCHEDULE_MAX_LENGTH_DAYS - 1 : SCHEDULE_MAX_LENGTH_DAYS;

/** Whether the form shows "Greater than 24-hour window": always in Iteration 4; in 3, only to turn a stored one off. */
export const getIsOver24Available = (over24: boolean, iteration: 3 | 4 = SCHEDULE_FORM_ITERATION) =>
  iteration === 4 || over24;

/** The problems that stop the form saving, in the order the prototype lists them. */
export const getScheduleErrors = (model: ScheduleFormModel): ScheduleError[] => {
  const { recurring, allDay, startDate, endDate, startTime, endTime } = model;
  const errors: ScheduleError[] = [];
  const max = SCHEDULE_MAX_LENGTH_DAYS;

  if (!recurring) {
    const days = getDaysBetween(startDate, endDate);
    if (allDay) {
      if (days < 0) errors.push({ field: 'endDate', key: 'scheduleEndDateBeforeStartDate' });
      else if (days + 1 > max) {
        errors.push({ field: 'endDate', key: 'scheduleWindowTooLong', values: { max } });
      }

      return errors;
    }
    if (days * MINUTES_IN_DAY + getMinutes(endTime) - getMinutes(startTime) <= 0) {
      errors.push({ field: days < 0 ? 'endDate' : 'endTime', key: 'scheduleEndsBeforeStarts' });
    } else if (days > max) {
      errors.push({ field: 'endDate', key: 'scheduleWindowTooLong', values: { max } });
    }

    return errors;
  }

  if (!model.noEndDate && getDaysBetween(startDate, endDate) < 0) {
    errors.push({ field: 'endDate', key: 'scheduleEndDateBeforeStartDate' });
  }
  if (
    model.repeatUnit !== 'month' &&
    (!Number.isInteger(model.repeatEvery) || model.repeatEvery < 1)
  ) {
    errors.push({ field: 'repeatEvery', key: 'scheduleRepeatEveryInvalid' });
  }
  if (model.repeatUnit === 'week' && !model.weekdays.length) {
    errors.push({ field: 'weekdays', key: 'scheduleChooseWeekday' });
  }
  if (model.over24) {
    const { daysAfter } = model;
    const maxDaysAfter = getMaxDaysAfter(allDay);
    if (
      daysAfter === null ||
      !Number.isInteger(daysAfter) ||
      daysAfter < 1 ||
      daysAfter > maxDaysAfter
    ) {
      errors.push({
        field: 'daysAfter',
        key: 'scheduleDaysAfterInvalid',
        values: { max: maxDaysAfter },
      });
    } else if (!allDay && daysAfter === 1 && getMinutes(endTime) <= getMinutes(startTime)) {
      errors.push({ field: 'daysAfter', key: 'scheduleOver24TooShort' });
    }
  }

  return errors;
};

/** A recurring window's open time, close time and lengthDays. */
const getRecurringWindow = ({
  allDay,
  startTime,
  endTime,
  over24,
  daysAfter,
}: ScheduleFormModel) => {
  if (allDay) {
    return {
      startTime: MIDNIGHT,
      endTime: MIDNIGHT,
      lengthDays: over24 ? Number(daysAfter) + 1 : 1,
    };
  }
  if (over24) return { startTime, endTime, lengthDays: Number(daysAfter) };

  // An earlier or equal end time is on the next day: at most 24 hours.
  return { startTime, endTime, lengthDays: getMinutes(endTime) <= getMinutes(startTime) ? 1 : 0 };
};

/** The first day a weekly rule opens: on a chosen weekday, in the start date's week or every interval-th week after. */
const getFirstWeeklyDate = (startDate: DateString, weekdays: number[], interval: number) => {
  const mondayOfStart = getDayNumber(startDate) - (getIsoWeekday(startDate) - 1);
  for (let offset = 0; offset < 7 * interval; offset++) {
    const date = addDaysToDate(startDate, offset);
    const week = Math.floor((getDayNumber(date) - mondayOfStart) / 7);
    if (week % interval === 0 && weekdays.includes(getIsoWeekday(date))) return date;
  }

  return startDate;
};

/**
 * The backend fields for valid form values. Not recurring is ONCE on startDate, closing lengthDays later; all day is
 * 00:00 to 00:00, a whole number of days. Recurring is DAILY, WEEKLY or MONTHLY over the period; Monday to Friday
 * every week is WEEKDAYS, and a weekly rule's selectedDate is its first day, so a reader of the original model, which
 * takes the weekday from selectedDate, finds a day the rule opens on. weekdays, interval and lengthDays are always
 * sent: an update that leaves them out is read as the original model's shape.
 */
export const getSchedulePayload = (model: ScheduleFormModel): SchedulePayload => {
  if (!model.recurring) {
    const days = getDaysBetween(model.startDate, model.endDate);

    return {
      periodicity: {
        type: Periodicity.Once,
        selectedDate: model.startDate,
        weekdays: null,
        interval: 1,
      },
      startTime: toApiTime(model.allDay ? MIDNIGHT : model.startTime),
      endTime: toApiTime(model.allDay ? MIDNIGHT : model.endTime),
      lengthDays: model.allDay ? days + 1 : days,
    };
  }

  const window = getRecurringWindow(model);
  const times = {
    startTime: toApiTime(window.startTime),
    endTime: toApiTime(window.endTime),
    lengthDays: window.lengthDays,
  };
  const period = {
    startDate: model.startDate,
    ...(!model.noEndDate && { endDate: model.endDate }),
  };

  if (model.repeatUnit === 'day') {
    return {
      periodicity: {
        type: Periodicity.Daily,
        ...period,
        weekdays: null,
        interval: model.repeatEvery,
      },
      ...times,
    };
  }
  if (model.repeatUnit === 'month') {
    return {
      periodicity: {
        type: Periodicity.Monthly,
        ...period,
        selectedDate: model.startDate,
        weekdays: null,
        interval: 1,
      },
      ...times,
    };
  }

  const weekdays = [...new Set(model.weekdays)].sort((a, b) => a - b);
  if (model.repeatEvery === 1 && weekdays.join() === WORKING_DAYS.join()) {
    return {
      periodicity: { type: Periodicity.Weekdays, ...period, weekdays, interval: 1 },
      ...times,
    };
  }

  return {
    periodicity: {
      type: Periodicity.Weekly,
      ...period,
      selectedDate: getFirstWeeklyDate(model.startDate, weekdays, model.repeatEvery),
      weekdays,
      interval: model.repeatEvery,
    },
    ...times,
  };
};

/** The prototype's build4: the errors, or the payload when there are none. */
export const buildSchedule = (model: ScheduleFormModel): BuiltSchedule => {
  const errors = getScheduleErrors(model);

  return { errors, payload: errors.length ? null : getSchedulePayload(model) };
};

/**
 * Whether every window covers every time of day (24 hours or more), as the backend reads it: then any notification
 * or reminder time falls inside a window.
 */
export const getScheduleCoversWholeDay = ({ lengthDays, startTime, endTime }: SchedulePayload) =>
  lengthDays > 1 || (lengthDays === 1 && getMinutes(endTime) >= getMinutes(startTime));

/** The always-available event's fields, as the form sends them today. */
const ALWAYS_START_TIME = toApiTime(DEFAULT_START_TIME);
const ALWAYS_END_TIME = toApiTime(DEFAULT_END_TIME);

/**
 * The availability part of an event body: always available as today (ALWAYS from `alwaysDate`, the day the form was
 * opened on, with no window), or the schedule's fields. Timers, notifications and the activity are added by the form.
 */
export const getAvailabilityPayload = ({
  alwaysAvailable,
  oneTimeCompletion,
  accessBeforeSchedule,
  alwaysDate,
  model,
}: GetAvailabilityPayload): AvailabilityPayload => {
  if (alwaysAvailable) {
    return {
      oneTimeCompletion,
      periodicity: { type: Periodicity.Always, selectedDate: alwaysDate },
      startTime: ALWAYS_START_TIME,
      endTime: ALWAYS_END_TIME,
    };
  }

  // Access before the start means nothing for a window that opens at midnight.
  const opensAtMidnight = model.allDay || model.startTime === MIDNIGHT;

  return {
    accessBeforeSchedule: accessBeforeSchedule && !opensAtMidnight,
    ...getSchedulePayload(model),
  };
};

/**
 * "Mon 07:30–Wed 08:00; Thu 07:30–Sat 08:00": each chosen day's window, as the prototype's weekly summary reads.
 * `weekdayLabels` are the short names of Monday to Sunday.
 */
export const getWeeklySummary = (model: ScheduleFormModel, weekdayLabels: string[]) => {
  const { startTime, endTime, lengthDays } = getRecurringWindow(model);

  return [...new Set(model.weekdays)]
    .sort((a, b) => a - b)
    .map((day) => {
      const label = weekdayLabels[day - 1];
      if (lengthDays === 0) return `${label} ${startTime}–${endTime}`;

      return `${label} ${startTime}–${weekdayLabels[(day - 1 + lengthDays) % 7]} ${endTime}`;
    })
    .join('; ');
};
