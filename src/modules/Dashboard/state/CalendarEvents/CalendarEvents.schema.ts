import { Periodicity } from 'modules/Dashboard/api';
import { BaseSchema } from 'shared/state';
import { Event } from 'modules/Dashboard/state';

export type CalendarEvent = {
  id: string;
  activityOrFlowId: string;
  eventId: string;
  title: string;
  start: Date;
  end: Date;
  backgroundColor: string;
  alwaysAvailable: boolean;
  isHidden: boolean;
  isHiddenInTimeView?: boolean;
  scheduledColor?: string;
  scheduledBackground?: string;
  allDay?: boolean;
  startFlowIcon?: boolean;
  endAlertIcon?: boolean;
  isOffRange?: boolean;
  eventSpanBefore?: boolean;
  eventSpanAfter?: boolean;
  /** A day segment of a window longer than 24 hours: month and year views show every day such a window covers. */
  isMultiDay?: boolean;
  periodicity: Periodicity;
  eventStart: Date;
  eventEnd: Date | null;
  eventCurrentDate?: string;
  startTime: string | null;
  endTime: string | null;
} & Pick<
  Event,
  'oneTimeCompletion' | 'accessBeforeSchedule' | 'timerType' | 'timer' | 'notification'
>;

export type CreateEventsData = {
  activityOrFlowId: string;
  eventId: string;
  activityOrFlowName: string;
  periodicityType: Periodicity;
  selectedDate: string | null;
  startDate: string | null;
  endDate: string | null;
  isAlwaysAvailable: boolean;
  colors: string[];
  nextYearDateString: string | null;
  currentYear: number;
  /** Absent or null on events from older backends: derived from the old fields (see expandSchedule). */
  weekdays?: Event['periodicity']['weekdays'];
  interval?: Event['periodicity']['interval'];
  lengthDays?: Event['lengthDays'];
} & Pick<
  Event,
  | 'flowId'
  | 'startTime'
  | 'endTime'
  | 'oneTimeCompletion'
  | 'accessBeforeSchedule'
  | 'timerType'
  | 'timer'
  | 'notification'
>;

export type AllDayEventsSortedByDaysItem = {
  date: string;
  week: string;
  eventsIds: { id: string; isHiddenInTimeView: boolean }[];
};

export type GetDaysInMonthlyPeriodicity = {
  chosenDate: number;
  eventEnd: Date;
  eventStart: Date;
};

export type CalendarEventsSchema = {
  events: BaseSchema<CalendarEvent[] | null>;
  alwaysAvailableVisible: BaseSchema<boolean>;
  scheduledVisible: BaseSchema<boolean>;
  createEventsData: BaseSchema<CreateEventsData[] | null>;
  calendarCurrentYear: BaseSchema<number | null>;
  processedEvents: BaseSchema<{
    eventsToShow: CalendarEvent[] | null;
    allDayEventsSortedByDays: AllDayEventsSortedByDaysItem[] | null;
    hiddenEventsIds: string[] | null;
  } | null>;
};

export type GetDateFromDateStringTimeString = { date: string | null; time: string | null };

export type GetEventStartDateTime = {
  periodicity: Periodicity;
  selectedDate: string | null;
  startDate: string | null;
  startTime: string | null;
  nextYearDateString: string | null;
};

export type GetEventEndDateTime = {
  periodicity: Periodicity;
  selectedDate: string | null;
  endDate: string | null;
  endTime: string | null;
  currentYear: number;
  eventStart: Date;
  isCrossDayEvent: boolean;
};

export type GetEventsArrayFromDates = {
  dates: Date[];
  commonProps: Omit<CalendarEvent, 'id' | 'start' | 'end'>;
  startTime?: string | null;
  endTime?: string | null;
  isCrossDayEvent: boolean;
};

/** A naive local date-time ("2026-12-21T07:30", no zone) as milliseconds read as if UTC: wall-clock arithmetic. */
export type NaiveDateTime = number;

export type NaiveSpan = { start: NaiveDateTime; end: NaiveDateTime };

/** When an activity can be started. A null start or end is unbounded (an always-available event with no dates). */
export type NaiveWindow = { start: NaiveDateTime | null; end: NaiveDateTime | null };

export type ScheduleExpansion = {
  /** One per window, whole: cut only at the period's end. */
  occurrences: NaiveSpan[];
  /** Occurrences, from 00:00 with access before the start, merged where they overlap. */
  windows: NaiveWindow[];
};

export type ScheduleRule = Pick<
  CreateEventsData,
  | 'periodicityType'
  | 'selectedDate'
  | 'startDate'
  | 'endDate'
  | 'startTime'
  | 'endTime'
  | 'isAlwaysAvailable'
  | 'accessBeforeSchedule'
  | 'weekdays'
  | 'interval'
  | 'lengthDays'
>;

export type GetCalendarRange = Pick<
  CreateEventsData,
  'selectedDate' | 'startDate' | 'nextYearDateString' | 'currentYear'
>;

export type GetEventsFromSpans = {
  spans: NaiveSpan[];
  commonProps: Omit<CalendarEvent, 'id' | 'start' | 'end'>;
};

export type GetAlwaysAvailableEvents = {
  window: NaiveWindow;
  /** Where a window with no start (no startDate) is drawn from. */
  fallbackStart: NaiveDateTime;
  rangeFrom: NaiveDateTime;
  rangeTo: NaiveDateTime;
  commonProps: Omit<CalendarEvent, 'id' | 'start' | 'end'>;
};
