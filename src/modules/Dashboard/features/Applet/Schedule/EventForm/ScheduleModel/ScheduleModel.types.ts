import { CreateEventType, Periodicity } from 'modules/Dashboard/api';

/** A calendar date as YYYY-MM-DD, read as a naive local date. */
export type DateString = string;
/** A time of day as HH:mm. */
export type TimeString = string;

export type ScheduleRepeatUnit = 'day' | 'week' | 'month';

/**
 * What the schedule form holds when it is not always available (M2-11276, the prototype's Form4 adapted to the
 * backend: the period of a recurring schedule is whole days, from 00:00 on its start date to the end of its end date,
 * and its first window opens on the start date).
 */
export type ScheduleFormModel = {
  /** Not recurring: one window, from startDate (at startTime) to endDate (at endTime). */
  recurring: boolean;
  /**
   * All day. Not recurring: from the start of startDate to the end of endDate. Recurring: each window opens at 00:00
   * and runs 24 hours, or to the end of the day daysAfter days later with over24 on.
   */
  allDay: boolean;
  /** Not recurring: the day the window opens. Recurring: the first day of the availability period. */
  startDate: DateString;
  /** When each window opens (unless all day). */
  startTime: TimeString;
  /** Recurring only: the availability period has no end date. */
  noEndDate: boolean;
  /** Not recurring: the day the window closes (its last day when all day). Recurring: the period's last day. */
  endDate: DateString;
  /** When each window closes (unless all day). Recurring, over24 off: an earlier or equal time is the next day. */
  endTime: TimeString;
  /** Every N days or weeks; always 1 for month. */
  repeatEvery: number;
  repeatUnit: ScheduleRepeatUnit;
  /** ISO weekdays (1 = Monday ... 7 = Sunday) a weekly window opens on. */
  weekdays: number[];
  /** Recurring: "Greater than 24-hour window". */
  over24: boolean;
  /** Recurring with over24 on: the window closes this many days after the day it opens. */
  daysAfter: number | null;
};

/** A stored event, as the events endpoint returns it (the fields the schedule reads). */
export type StoredSchedule = {
  periodicityType: Periodicity;
  selectedDate: DateString | null;
  startDate: DateString | null;
  endDate: DateString | null;
  startTime: string | null;
  endTime: string | null;
  weekdays?: number[] | null;
  interval?: number | null;
  lengthDays?: number | null;
};

/** The backend's derived fields for a row: as sent, or as its backfill fills them for a legacy row. */
export type BackfilledScheduleFields = {
  weekdays: number[] | null;
  interval: number;
  lengthDays: number | null;
};

/** A scheduled event's window fields: times as HH:mm:ss, and lengthDays always set. */
export type SchedulePayload = {
  periodicity: NonNullable<CreateEventType['body']['periodicity']>;
  startTime: string;
  endTime: string;
  lengthDays: number;
};

export type ScheduleErrorField = 'endDate' | 'endTime' | 'repeatEvery' | 'weekdays' | 'daysAfter';

/** A reason the form can't save: an i18n key (namespace app) and its values, on the field it belongs to. */
export type ScheduleError = {
  field: ScheduleErrorField;
  key: string;
  values?: Record<string, number>;
};

export type BuiltSchedule = {
  errors: ScheduleError[];
  payload: SchedulePayload | null;
};

export type GetAvailabilityPayload = {
  alwaysAvailable: boolean;
  oneTimeCompletion: boolean;
  accessBeforeSchedule: boolean;
  /** The day an always-available event is sent with: the day the form was opened on. */
  alwaysDate: DateString;
  model: ScheduleFormModel;
  /** The edited event's stored schedule; none for a new event. */
  stored?: StoredSchedule;
};

export type AvailabilityPayload = Pick<
  CreateEventType['body'],
  'startTime' | 'endTime' | 'lengthDays' | 'oneTimeCompletion' | 'accessBeforeSchedule'
> & {
  periodicity: NonNullable<CreateEventType['body']['periodicity']>;
};
