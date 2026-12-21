import { BaseSchema } from 'shared/state/Base';
import { Periodicity, TimerType, EventNotifications, EventReminder } from 'api';

export type Event = {
  startTime: string | null;
  endTime: string | null;
  accessBeforeSchedule: boolean | null;
  oneTimeCompletion: boolean | null;
  timer: number | null;
  timerType: TimerType;
  id: string;
  periodicity: {
    type: Periodicity;
    startDate: string | null;
    endDate: string | null;
    selectedDate: string | null;
    /** ISO weekdays (1 = Monday ... 7 = Sunday) a WEEKLY or WEEKDAYS event opens on. Absent from older backends. */
    weekdays?: number[] | null;
    /** Every N days (DAILY) or weeks (WEEKLY), counted from startDate. Absent from older backends: 1. */
    interval?: number | null;
  };
  /**
   * The window closes lengthDays days after the day it opens, at endTime (0 to 30). Null for ALWAYS; absent from
   * older backends, where it is 1 if endTime is before startTime, else 0.
   */
  lengthDays?: number | null;
  respondentId: string | null;
  activityId: string | null;
  flowId: string | null;
  notification: {
    notifications: EventNotifications;
    reminder: EventReminder;
  } | null;
};

export type AppletsSchema = {
  events: BaseSchema<{ result: Event[]; count: number } | null>;
};
