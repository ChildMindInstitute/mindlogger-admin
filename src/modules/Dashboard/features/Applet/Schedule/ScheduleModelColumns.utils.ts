// The schedule CSV's weekdays, interval and lengthDays columns (M2-11276). Export writes them with enableScheduleModel,
// and without it when an event in the schedule needs them (needsScheduleModelColumns), so with the flag off an export of
// schedules the original columns can describe is unchanged. Import reads them whenever a file has them, and a file
// without them imports exactly as before (the backend derives the three from the original columns).
//
// Formats:
// - date (of a Weekly row): with weekdays, the start date, and selectedDate is the first of the weekdays from it on.
//   Without the columns it is both dates, as before.
// - weekdays: the days a Weekly row opens on, separated by ; (as notificationTime separates times). Export writes
//   English three-letter names, e.g. "Mon;Thu". Import also takes , as the separator, full English names in any case,
//   and ISO numbers (1 = Monday ... 7 = Sunday), e.g. "1;4". Weekdays rows take only Mon;Tue;Wed;Thu;Fri. - or empty:
//   not set (Weekly: the weekday of the date).
// - interval: every N days (Daily) or weeks (Weekly), 1 to 32767; more than 1 only for Daily and Weekly.
//   - or empty: 1.
// - lengthDays: the window closes this many days after the day it opens, at the end time, 0 to 30. 0 needs the end
//   time after the start time; 1 or more allows any end time, equal included. - for Always available; - or empty for
//   a scheduled row: 1 when the end time is before the start time, else 0.
import { Periodicity } from 'modules/Dashboard/api';
import { CreateEventsData } from 'modules/Dashboard/state';
import {
  getEffectiveLengthDays,
  getEffectiveWeekdays,
} from 'modules/Dashboard/state/CalendarEvents/CalendarEvents.utils';

export const SCHEDULE_MODEL_COLUMNS = ['weekdays', 'interval', 'lengthDays'] as const;
export type ScheduleModelColumn = (typeof SCHEDULE_MODEL_COLUMNS)[number];
export type ScheduleModelCells = Partial<Record<ScheduleModelColumn, string | number>>;

const WEEKDAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const WEEKDAY_FULL_NAMES = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
];
const WORKING_DAYS = '1,2,3,4,5';
const NOT_SET = '-';
const MAX_LENGTH_DAYS = 30;
// The largest interval the backend stores.
const MAX_INTERVAL = 32767;

const isEmptyCell = (value?: string | number | null) =>
  value === undefined || value === null || ['', NOT_SET].includes(String(value).trim());

/** The weekdays a cell names, sorted; null when the cell is empty; undefined when it isn't valid. */
export const parseWeekdaysCell = (value?: string | number | null): number[] | null | undefined => {
  if (isEmptyCell(value)) return null;
  const days = String(value)
    .split(/[;,]/)
    .map((token) => token.trim().toLowerCase())
    .filter(Boolean)
    .map((token) => {
      if (/^[1-7]$/.test(token)) return Number(token);
      const index = WEEKDAY_NAMES.findIndex((name) => name.toLowerCase() === token);

      return (index >= 0 ? index : WEEKDAY_FULL_NAMES.indexOf(token)) + 1;
    });
  if (!days.length || days.some((day) => day < 1)) return undefined;

  return [...new Set(days)].sort((a, b) => a - b);
};

/** A whole number in a cell; null when the cell is empty; undefined when it isn't a whole number. */
export const parseWholeNumberCell = (value?: string | number | null): number | null | undefined => {
  if (isEmptyCell(value)) return null;
  const text = String(value).trim();

  return /^\d+$/.test(text) ? Number(text) : undefined;
};

const toMinutes = (time: string) => {
  const [hours, minutes] = time.split(':').map(Number);

  return hours * 60 + minutes;
};

type ExportedEvent = Pick<
  CreateEventsData,
  | 'periodicityType'
  | 'selectedDate'
  | 'startTime'
  | 'endTime'
  | 'weekdays'
  | 'interval'
  | 'lengthDays'
>;

/** The three columns for an exported event: the backend's values, derived as its backfill does for an older row. */
export const getScheduleModelExportCells = (
  event: ExportedEvent,
): Record<ScheduleModelColumn, string> => {
  const { periodicityType, interval } = event;
  if (periodicityType === Periodicity.Always) {
    return { weekdays: NOT_SET, interval: NOT_SET, lengthDays: NOT_SET };
  }
  const hasWeekdays =
    periodicityType === Periodicity.Weekly || periodicityType === Periodicity.Weekdays;
  const weekdays = hasWeekdays ? getEffectiveWeekdays(event) : [];

  return {
    weekdays: weekdays.length ? weekdays.map((day) => WEEKDAY_NAMES[day - 1]).join(';') : NOT_SET,
    interval: String(interval ?? 1),
    lengthDays: String(getEffectiveLengthDays(event)),
  };
};

/**
 * Whether the original columns can't describe an event, so importing them alone would make a different schedule: it
 * repeats every N, on weekdays other than selectedDate's, or its window lasts 24 hours or more.
 */
export const needsScheduleModelColumns = (event: ExportedEvent) => {
  const { periodicityType, interval, startTime, endTime } = event;
  if (periodicityType === Periodicity.Always) return false;
  if ((interval ?? 1) > 1) return true;
  if (
    periodicityType === Periodicity.Weekly &&
    getEffectiveWeekdays(event).join() !== getEffectiveWeekdays({ ...event, weekdays: null }).join()
  ) {
    return true;
  }
  const lengthDays = getEffectiveLengthDays(event);

  return (
    lengthDays > 1 ||
    (lengthDays === 1 && !!startTime && !!endTime && toMinutes(endTime) >= toMinutes(startTime))
  );
};

export type ScheduleModelCellErrors = Record<ScheduleModelColumn, boolean>;

/**
 * Which of a row's three cells the backend would refuse (EventRequest's rules), given its frequency and times (HH:mm).
 * Empty cells are always valid: they are derived.
 */
export const getScheduleModelCellErrors = ({
  frequency,
  startTime,
  endTime,
  cells,
}: {
  frequency: string;
  startTime: string;
  endTime: string;
  cells: ScheduleModelCells;
}): ScheduleModelCellErrors => {
  const type = frequency.toUpperCase();
  const weekdays = parseWeekdaysCell(cells.weekdays);
  const interval = parseWholeNumberCell(cells.interval);
  const lengthDays = parseWholeNumberCell(cells.lengthDays);
  const isTimed = /^\d{2}:\d{2}$/.test(startTime) && /^\d{2}:\d{2}$/.test(endTime);

  const isWeekdaysInvalid =
    weekdays === undefined ||
    (weekdays !== null &&
      !(
        type === Periodicity.Weekly ||
        (type === Periodicity.Weekdays && weekdays.join() === WORKING_DAYS)
      ));
  const isIntervalInvalid =
    interval === undefined ||
    (interval !== null &&
      (interval < 1 ||
        interval > MAX_INTERVAL ||
        (interval > 1 && type !== Periodicity.Daily && type !== Periodicity.Weekly)));
  const isLengthDaysInvalid =
    lengthDays === undefined ||
    (lengthDays !== null &&
      (type === Periodicity.Always ||
        lengthDays > MAX_LENGTH_DAYS ||
        (lengthDays === 0 && isTimed && toMinutes(endTime) <= toMinutes(startTime))));

  return {
    weekdays: isWeekdaysInvalid,
    interval: isIntervalInvalid,
    lengthDays: isLengthDaysInvalid,
  };
};

/** lengthDays from a row's cell, when it has a valid one. */
export const getUploadedLengthDays = (cells: ScheduleModelCells) =>
  parseWholeNumberCell(cells.lengthDays) ?? null;

/**
 * Whether a row's window covers every time of day (lengthDays 2 or more, or 1 with an end time not before the start):
 * then its start and end times may be equal and any notification time is inside it. False without a lengthDays cell.
 */
export const getUploadedCoversWholeDay = (
  cells: ScheduleModelCells,
  startTime: string,
  endTime: string,
) => {
  const lengthDays = getUploadedLengthDays(cells);
  if (lengthDays === null || lengthDays === undefined) return false;

  return lengthDays > 1 || (lengthDays === 1 && toMinutes(endTime) >= toMinutes(startTime));
};

/** The event fields a row's three cells set, for the import payload; none for empty cells. */
export const getScheduleModelImportFields = (cells: ScheduleModelCells) => {
  const weekdays = parseWeekdaysCell(cells.weekdays);
  const interval = parseWholeNumberCell(cells.interval);
  const lengthDays = parseWholeNumberCell(cells.lengthDays);

  return {
    periodicity: {
      ...(weekdays && { weekdays }),
      ...(typeof interval === 'number' && { interval }),
    },
    ...(typeof lengthDays === 'number' && { lengthDays }),
  };
};
