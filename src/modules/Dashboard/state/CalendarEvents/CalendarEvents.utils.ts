import uniqueId from 'lodash.uniqueid';
import {
  addDays,
  eachDayOfInterval,
  eachMonthOfInterval,
  endOfYear,
  getDate,
  getDay,
  isWeekend,
  setHours,
  setMinutes,
  setSeconds,
  startOfDay,
  startOfYear,
} from 'date-fns';

import { Periodicity } from 'modules/Dashboard/api';
import { formatToWeekYear, formatToYearMonthDate } from 'shared/utils/dateFormat';
import { getNormalizedTimezoneDate } from 'shared/utils/dateTimezone';
import { DEFAULT_API_START_TIME, DEFAULT_API_END_TIME } from 'shared/consts';

import {
  CalendarEvent,
  CreateEventsData,
  AllDayEventsSortedByDaysItem,
  GetDaysInMonthlyPeriodicity,
  GetDateFromDateStringTimeString,
  GetEventStartDateTime,
  GetEventEndDateTime,
  GetEventsArrayFromDates,
  GetCalendarRange,
  GetEventsFromSpans,
  GetAlwaysAvailableEvents,
  NaiveDateTime,
  NaiveSpan,
  NaiveWindow,
  ScheduleExpansion,
  ScheduleRule,
} from './CalendarEvents.schema';

const LENGTH_TO_SET_ID_IS_HIDDEN = 2;
const LENGTH_TO_FILTER_DAYS_EVENTS = 3;
const timeRegex = /^(0[0-9]|1[0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9]$/;

export const getPreparedEvents = (
  events: CalendarEvent[],
  isAlwaysAvailableHidden: boolean,
  isScheduledHidden: boolean,
) =>
  events.map((item) => ({
    ...item,
    isHidden: item.alwaysAvailable ? isAlwaysAvailableHidden : isScheduledHidden,
  }));

export const getNotHiddenEvents = (events: CalendarEvent[]) =>
  events.filter((event) => !event.isHidden);

export const getEventsWithHiddenInTimeView = (notHiddenEvents: CalendarEvent[]) => {
  const allDayEventsSortedByDaysMap = notHiddenEvents.reduce(
    (acc: Map<string, AllDayEventsSortedByDaysItem>, calendarEvent) => {
      const currentEventStartDate = formatToYearMonthDate(calendarEvent.start);
      const currentEventWeek = formatToWeekYear(calendarEvent.start);
      const eventsIds = acc.get(currentEventStartDate)?.eventsIds;

      if (calendarEvent.allDay || calendarEvent.alwaysAvailable) {
        acc.set(currentEventStartDate, {
          eventsIds:
            eventsIds && acc.has(currentEventStartDate)
              ? [
                  ...eventsIds,
                  {
                    id: calendarEvent.id,
                    isHiddenInTimeView: eventsIds.length > LENGTH_TO_SET_ID_IS_HIDDEN,
                  },
                ]
              : [{ id: calendarEvent.id, isHiddenInTimeView: false }],
          week: currentEventWeek,
          date: currentEventStartDate,
        });
      }

      return acc;
    },
    new Map(),
  );

  const allDayEventsSortedByDays = Array.from(allDayEventsSortedByDaysMap.values()).filter(
    (item) => item.eventsIds.length > LENGTH_TO_FILTER_DAYS_EVENTS,
  );

  const hiddenEventsIds = allDayEventsSortedByDays.reduce((acc: string[], item) => {
    item.eventsIds.forEach(
      (event: { id: string; isHiddenInTimeView: boolean }) =>
        event.isHiddenInTimeView && acc.push(event.id),
    );

    return acc;
  }, []);

  const eventsToShow = notHiddenEvents.map((event) => ({
    ...event,
    isHiddenInTimeView: hiddenEventsIds.some((id) => id === event.id),
  }));

  return {
    eventsToShow,
    allDayEventsSortedByDays,
    hiddenEventsIds,
  };
};

export const getStartOfYearDateTime = (year: number) => startOfYear(new Date(year, 0, 1));
export const getEndOfYearDateTime = (year: number) => endOfYear(new Date(year, 0, 1));

export const getDateFromDateTimeString = (date: Date, time: string) => {
  if (!timeRegex.test(time)) return date;

  const [hours, minutes, seconds] = time.split(':');

  return setSeconds(setMinutes(setHours(date, Number(hours)), Number(minutes)), Number(seconds));
};

export const getDateFromDateStringTimeString = ({
  date,
  time,
}: GetDateFromDateStringTimeString) => {
  if (!date) return null;

  return new Date(`${date}T${time ?? DEFAULT_API_START_TIME}`);
};

export const getEventStartDateTime = ({
  periodicity,
  selectedDate,
  startDate,
  startTime,
  nextYearDateString,
}: GetEventStartDateTime) => {
  const nextYearDate =
    nextYearDateString &&
    getDateFromDateStringTimeString({ date: nextYearDateString, time: DEFAULT_API_START_TIME });

  const nextYearDateWithTime =
    nextYearDateString &&
    getDateFromDateStringTimeString({ date: nextYearDateString, time: startTime });

  const selectedDateToDate = getDateFromDateStringTimeString({
    date: selectedDate,
    time: DEFAULT_API_START_TIME,
  });
  const selectedDateToDateWithTime = getDateFromDateStringTimeString({
    date: selectedDate,
    time: startTime,
  });
  const startDateToDateWithTime = getDateFromDateStringTimeString({
    date: startDate,
    time: startTime,
  });

  const dateAlways =
    nextYearDate &&
    selectedDateToDate &&
    nextYearDate.getFullYear() > selectedDateToDate.getFullYear()
      ? nextYearDate
      : selectedDateToDate;

  const dateScheduled =
    nextYearDateWithTime &&
    selectedDateToDateWithTime &&
    nextYearDateWithTime.getFullYear() > selectedDateToDateWithTime.getFullYear()
      ? nextYearDateWithTime
      : selectedDateToDateWithTime;

  const dateDailyWeekdays =
    nextYearDateWithTime &&
    startDateToDateWithTime &&
    nextYearDateWithTime.getFullYear() > startDateToDateWithTime.getFullYear()
      ? nextYearDateWithTime
      : startDateToDateWithTime;

  switch (periodicity) {
    case Periodicity.Always:
      return dateAlways;
    case Periodicity.Once:
    case Periodicity.Weekly:
    case Periodicity.Monthly:
      return dateScheduled;
    case Periodicity.Daily:
    case Periodicity.Weekdays:
      return dateDailyWeekdays;
  }
};

export const getEventEndDateTime = ({
  periodicity,
  selectedDate,
  endDate,
  endTime,
  currentYear,
  eventStart,
  isCrossDayEvent,
}: GetEventEndDateTime) => {
  const endOfYearDateTime = getEndOfYearDateTime(currentYear);
  const calculatedEndDate = eventStart > endOfYearDateTime ? eventStart : endOfYearDateTime;
  const time = isCrossDayEvent ? DEFAULT_API_END_TIME : endTime;

  switch (periodicity) {
    case Periodicity.Always:
      return calculatedEndDate;
    case Periodicity.Once:
      return getDateFromDateStringTimeString({
        date: selectedDate,
        time,
      });
    case Periodicity.Daily:
    case Periodicity.Weekly:
    case Periodicity.Weekdays:
    case Periodicity.Monthly:
      return endDate
        ? getDateFromDateStringTimeString({
            date: endDate,
            time,
          })
        : calculatedEndDate;
  }
};

export const getEventsArrayFromDates = ({
  dates,
  commonProps,
  startTime,
  endTime,
  isCrossDayEvent,
}: GetEventsArrayFromDates) =>
  dates.flatMap((date) => {
    const nextDay = addDays(date, 1);

    if (isCrossDayEvent) {
      return [
        {
          ...commonProps,
          id: uniqueId('event-'),
          start: getDateFromDateTimeString(date, startTime || DEFAULT_API_START_TIME),
          end: getDateFromDateTimeString(date, DEFAULT_API_END_TIME),
          eventCurrentDate: formatToYearMonthDate(date),
          eventSpanAfter: true,
        },
        {
          ...commonProps,
          id: uniqueId('event-'),
          start: getDateFromDateTimeString(nextDay, DEFAULT_API_START_TIME),
          end: getDateFromDateTimeString(nextDay, endTime || DEFAULT_API_END_TIME),
          eventCurrentDate: formatToYearMonthDate(nextDay),
          eventSpanBefore: true,
        },
      ];
    } else {
      return [
        {
          ...commonProps,
          id: uniqueId('event-'),
          start: getDateFromDateTimeString(date, startTime || DEFAULT_API_START_TIME),
          end: getDateFromDateTimeString(date, endTime || DEFAULT_API_END_TIME),
          eventCurrentDate: formatToYearMonthDate(date),
        },
      ];
    }
  });

/*
 * Schedule expansion, a port of the backend's reference expander (src/apps/schedule/domain/schedule/occurrences.py in
 * mindlogger-backend-refactor), checked against its shared test vectors (__fixtures__/schedule-vectors.json):
 * - A window opens on day D at startTime and closes lengthDays days later at endTime.
 * - DAILY opens every `interval` days counted from startDate. WEEKLY and WEEKDAYS open on their weekdays, in every
 *   `interval`-th Monday-start week counted from the week holding startDate. MONTHLY opens on selectedDate's day of
 *   the month, clamped to the month's last day. ONCE opens on selectedDate.
 * - A window must open inside the period (00:00 on startDate to the end of endDate) and is cut at its end.
 * - With access before the start, a window can be started from 00:00 of the day it opens, and an always-available event
 *   with a start date opens at 00:00 of it instead of at startTime.
 * - Windows that overlap merge; windows that only touch stay apart.
 * Missing weekdays, interval and lengthDays (older backends) are derived from the old fields, as the backend does.
 * All arithmetic is on naive local date-times, so the result never depends on the time zone.
 */
const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * MINUTE_MS;
const WORKING_DAYS = [1, 2, 3, 4, 5];
// How far before a range to look for a window that opened earlier and is still open: the longest window, plus a day
// for the time of day, plus a month so MONTHLY's clamp is found from the month before.
const LOOKBACK_DAYS = 30 + 1 + 31;

/** Days since 1970-01-01 of a YYYY-MM-DD date. */
const getNaiveDay = (date: string) => {
  const [year, month, day] = date.split('-').map(Number);

  return Date.UTC(year, month - 1, day) / DAY_MS;
};

/** Minutes after midnight of an HH:mm or HH:mm:ss time; 00:00 when there is none. */
const getNaiveMinutes = (time?: string | null) => {
  if (!time) return 0;
  const [hours, minutes] = time.split(':').map(Number);

  return hours * 60 + minutes;
};

/** "2026-12-21T07:30" (or a bare date, read as 00:00) as a NaiveDateTime. */
export const parseNaiveDateTime = (value: string): NaiveDateTime => {
  const [date, time] = value.split('T');

  return getNaiveDay(date) * DAY_MS + getNaiveMinutes(time) * MINUTE_MS;
};

/** A NaiveDateTime as "2026-12-21T07:30". */
export const formatNaiveDateTime = (value: NaiveDateTime) =>
  new Date(value).toISOString().slice(0, 16);

/** The local Date showing the same wall-clock time (a time in a skipped DST hour moves, as `new Date()` moves it). */
export const getLocalDateFromNaive = (value: NaiveDateTime) => {
  const date = new Date(value);

  return new Date(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate(),
    date.getUTCHours(),
    date.getUTCMinutes(),
  );
};

/** ISO weekday of a day number: 1 = Monday ... 7 = Sunday. */
const getIsoWeekday = (day: number) => new Date(day * DAY_MS).getUTCDay() || 7;

const getMonday = (day: number) => day - (getIsoWeekday(day) - 1);

const getPositiveModulo = (value: number, divisor: number) =>
  ((value % divisor) + divisor) % divisor;

/** The selected day's day of the month in the given month, clamped to the month's last day. */
const getMonthlyDay = (selectedDay: number, year: number, month: number) => {
  const lastDayOfMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const dayOfMonth = Math.min(new Date(selectedDay * DAY_MS).getUTCDate(), lastDayOfMonth);

  return Date.UTC(year, month, dayOfMonth) / DAY_MS;
};

/** lengthDays as sent, or derived as for a legacy row: 1 when the end time is before the start time, else 0. */
export const getEffectiveLengthDays = ({
  lengthDays,
  startTime,
  endTime,
}: Pick<ScheduleRule, 'lengthDays' | 'startTime' | 'endTime'>) => {
  if (lengthDays !== null && lengthDays !== undefined) return lengthDays;

  return getNaiveMinutes(endTime) < getNaiveMinutes(startTime) ? 1 : 0;
};

/** The ISO weekdays a WEEKLY or WEEKDAYS rule opens on: as sent, or derived as for a legacy row. */
export const getEffectiveWeekdays = ({
  weekdays,
  periodicityType,
  selectedDate,
}: Pick<ScheduleRule, 'weekdays' | 'periodicityType' | 'selectedDate'>) => {
  if (weekdays) return [...new Set(weekdays)].sort((a, b) => a - b);
  if (periodicityType === Periodicity.Weekdays) return WORKING_DAYS;
  if (selectedDate) return [getIsoWeekday(getNaiveDay(selectedDate))];

  return [];
};

/**
 * The first day a weekly schedule opens, YYYY-MM-DD: on one of its weekdays (sorted), in the week of startDate or
 * `interval` weeks later.
 */
export const getFirstWeeklyDate = (startDate: string, weekdays: number[], interval = 1) => {
  const startDay = getNaiveDay(startDate);
  const inFirstWeek = weekdays.find((weekday) => weekday >= getIsoWeekday(startDay));
  const day =
    getMonday(startDay) + (inFirstWeek ? inFirstWeek - 1 : 7 * interval + weekdays[0] - 1);

  return formatNaiveDateTime(day * DAY_MS).slice(0, 10);
};

/** Merges spans that overlap. Spans that only touch stay apart. */
export const mergeNaiveSpans = (spans: NaiveSpan[]): NaiveSpan[] =>
  [...spans]
    .sort((a, b) => a.start - b.start)
    .reduce((merged: NaiveSpan[], span) => {
      const last = merged[merged.length - 1];
      if (last && span.start < last.end) {
        last.end = Math.max(last.end, span.end);
      } else {
        merged.push({ ...span });
      }

      return merged;
    }, []);

/** The occurrences and windows of a schedule that overlap [rangeFrom, rangeTo). */
export const expandSchedule = (
  rule: ScheduleRule,
  rangeFrom: NaiveDateTime,
  rangeTo: NaiveDateTime,
): ScheduleExpansion => {
  const { periodicityType, selectedDate, startDate, endDate, isAlwaysAvailable } = rule;
  const startDay = startDate ? getNaiveDay(startDate) : null;
  const endDay = endDate ? getNaiveDay(endDate) : null;
  const selectedDay = selectedDate ? getNaiveDay(selectedDate) : null;
  const timeFrom = getNaiveMinutes(rule.startTime) * MINUTE_MS;
  const timeTo = getNaiveMinutes(rule.endTime) * MINUTE_MS;
  const periodStart = startDay === null ? null : startDay * DAY_MS;
  const periodEnd = endDay === null ? null : (endDay + 1) * DAY_MS;

  if (isAlwaysAvailable || periodicityType === Periodicity.Always) {
    const opensAt = rule.accessBeforeSchedule ? 0 : timeFrom;
    const opens = periodStart === null ? null : periodStart + opensAt;
    const overlaps =
      (periodEnd === null || periodEnd > rangeFrom) && (opens === null || opens < rangeTo);

    return { occurrences: [], windows: overlaps ? [{ start: opens, end: periodEnd }] : [] };
  }

  const lengthDays = getEffectiveLengthDays(rule);
  const weekdays = getEffectiveWeekdays(rule);
  const interval = Math.max(rule.interval || 1, 1);

  const opensOn = (day: number) => {
    switch (periodicityType) {
      case Periodicity.Once:
        return day === selectedDay;
      case Periodicity.Daily:
        return startDay === null || getPositiveModulo(day - startDay, interval) === 0;
      case Periodicity.Weekly:
      case Periodicity.Weekdays:
        if (!weekdays.includes(getIsoWeekday(day))) return false;
        if (startDay === null) return true;

        return (
          getPositiveModulo(Math.floor((getMonday(day) - getMonday(startDay)) / 7), interval) === 0
        );
      case Periodicity.Monthly: {
        if (selectedDay === null || day < selectedDay) return false;
        const date = new Date(day * DAY_MS);

        return day === getMonthlyDay(selectedDay, date.getUTCFullYear(), date.getUTCMonth());
      }
      default:
        return false;
    }
  };

  const occurrences: NaiveSpan[] = [];
  const windows: NaiveSpan[] = [];
  const lastDay = Math.floor(rangeTo / DAY_MS) + 1;
  for (let day = Math.floor(rangeFrom / DAY_MS) - LOOKBACK_DAYS; day < lastDay; day++) {
    const isInPeriod = (startDay === null || day >= startDay) && (endDay === null || day <= endDay);
    if (!isInPeriod || !opensOn(day)) continue;

    const opens = day * DAY_MS + timeFrom;
    const closes = Math.min((day + lengthDays) * DAY_MS + timeTo, periodEnd ?? Infinity);
    if (closes <= opens || closes <= rangeFrom) continue;

    const starts = Math.max(
      rule.accessBeforeSchedule ? day * DAY_MS : opens,
      periodStart ?? -Infinity,
    );
    if (opens < rangeTo) occurrences.push({ start: opens, end: closes });
    if (starts < rangeTo) windows.push({ start: starts, end: closes });
  }

  return { occurrences, windows: mergeNaiveSpans(windows) as NaiveWindow[] };
};

/**
 * The range a calendar year's events are expanded over: from January 1 of the year being viewed (or from the start of
 * the schedule, for the current year) to the end of that year. A window that opens inside the range is drawn whole,
 * so one opened on December 31 runs on into January; nothing that opens after the year is drawn in it.
 */
export const getCalendarRange = ({
  selectedDate,
  startDate,
  nextYearDateString,
  currentYear,
}: GetCalendarRange) => {
  const anchors = [startDate, selectedDate].flatMap((date) => (date ? [getNaiveDay(date)] : []));
  let rangeFrom = Date.UTC(currentYear, 0, 1);
  if (nextYearDateString) {
    rangeFrom = parseNaiveDateTime(nextYearDateString);
  } else if (anchors.length) {
    rangeFrom = Math.min(...anchors) * DAY_MS;
  }

  return { rangeFrom, rangeTo: Date.UTC(currentYear + 1, 0, 1) };
};

/**
 * Calendar entries for windows, one per day each window covers: the first segment has eventSpanAfter, the last
 * eventSpanBefore, and those in between both, as the two halves of an overnight window always have. A segment that
 * runs to midnight ends at 23:59, as those halves do. Segments of a window longer than 24 hours are marked isMultiDay.
 */
export const getEventsFromSpans = ({ spans, commonProps }: GetEventsFromSpans): CalendarEvent[] =>
  spans.flatMap(({ start, end }) => {
    const segments: { start: Date; end: Date }[] = [];
    for (let day = Math.floor(start / DAY_MS); day * DAY_MS < end; day++) {
      const dayEnd = (day + 1) * DAY_MS;
      const segmentEnd =
        end < dayEnd ? end : day * DAY_MS + getNaiveMinutes(DEFAULT_API_END_TIME) * MINUTE_MS;
      segments.push({
        start: getLocalDateFromNaive(Math.max(start, day * DAY_MS)),
        end: getLocalDateFromNaive(segmentEnd),
      });
    }

    return segments.map((segment, index) => ({
      ...commonProps,
      id: uniqueId('event-'),
      start: segment.start,
      end: segment.end,
      eventCurrentDate: formatToYearMonthDate(segment.start),
      ...(index < segments.length - 1 && { eventSpanAfter: true }),
      ...(index > 0 && { eventSpanBefore: true }),
      ...(end - start > DAY_MS && { isMultiDay: true }),
    }));
  });

/**
 * Calendar entries for an always-available window: one all-day entry per day, from the window's start (startDate at
 * startTime; with no startDate, 00:00 on `fallbackStart`, the activity's creation date) to the end of endDate, cut to
 * the range. A day that runs to midnight ends at 23:59, as before.
 */
export const getAlwaysAvailableEvents = ({
  window,
  fallbackStart,
  rangeFrom,
  rangeTo,
  commonProps,
}: GetAlwaysAvailableEvents): CalendarEvent[] => {
  const from = Math.max(window.start ?? fallbackStart, rangeFrom);
  const to = Math.min(window.end ?? rangeTo, rangeTo);
  const events: CalendarEvent[] = [];
  for (let day = Math.floor(from / DAY_MS); day * DAY_MS < to; day++) {
    const dayEnd = (day + 1) * DAY_MS;
    const start = getLocalDateFromNaive(Math.max(from, day * DAY_MS));
    events.push({
      ...commonProps,
      id: uniqueId('event-'),
      start,
      end: getLocalDateFromNaive(
        to < dayEnd ? to : day * DAY_MS + getNaiveMinutes(DEFAULT_API_END_TIME) * MINUTE_MS,
      ),
      eventCurrentDate: formatToYearMonthDate(start),
    });
  }

  return events;
};

export const createEvents = ({
  activityOrFlowId,
  eventId,
  activityOrFlowName,
  periodicityType,
  selectedDate,
  startDate,
  endDate,
  startTime,
  endTime,
  isAlwaysAvailable,
  colors,
  flowId,
  nextYearDateString,
  currentYear,
  oneTimeCompletion,
  accessBeforeSchedule,
  timerType,
  timer,
  notification,
  weekdays,
  interval,
  lengthDays,
}: CreateEventsData): CalendarEvent[] => {
  const newDate = new Date();
  // Events that carry the new fields are expanded by expandSchedule; events from older backends keep the code below.
  const hasScheduleFields =
    !isAlwaysAvailable &&
    ((lengthDays !== null && lengthDays !== undefined) ||
      (weekdays !== null && weekdays !== undefined) ||
      (interval ?? 1) > 1);
  const isCrossDayEvent =
    !!startTime &&
    !!endTime &&
    getNextDayComparison(removeSecondsFromTime(startTime)!, removeSecondsFromTime(endTime)!);
  const eventStart =
    getEventStartDateTime({
      periodicity: periodicityType,
      selectedDate,
      startDate,
      startTime,
      nextYearDateString,
    }) || newDate;
  const eventEnd =
    getEventEndDateTime({
      periodicity: periodicityType,
      selectedDate,
      endDate,
      endTime,
      currentYear,
      eventStart,
      isCrossDayEvent,
    }) || newDate;
  const isAllDayEvent =
    isAlwaysAvailable ||
    (startTime === DEFAULT_API_START_TIME && endTime === DEFAULT_API_END_TIME) ||
    (hasScheduleFields &&
      startTime === DEFAULT_API_START_TIME &&
      endTime === DEFAULT_API_START_TIME &&
      getEffectiveLengthDays({ lengthDays, startTime, endTime }) > 0);

  const getBgColor = () => {
    if (isAlwaysAvailable) return colors[0];
    if (isAllDayEvent) return colors[1];

    return 'transparent';
  };

  const commonProps = {
    activityOrFlowId,
    eventId,
    title: activityOrFlowName,
    alwaysAvailable: isAlwaysAvailable,
    startFlowIcon: !!flowId,
    isHidden: false,
    backgroundColor: getBgColor(),
    periodicity: periodicityType,
    eventStart:
      getDateFromDateStringTimeString({
        date: startDate || selectedDate,
        time: startTime || DEFAULT_API_START_TIME,
      }) || newDate,
    eventEnd: endDate === null ? null : eventEnd,
    oneTimeCompletion,
    accessBeforeSchedule,
    timerType,
    timer,
    notification,
    endAlertIcon: !!notification,
    allDay: isAllDayEvent,
    ...(!isAlwaysAvailable && {
      scheduledColor: colors[0],
      scheduledBackground: colors[1],
    }),
    startTime: removeSecondsFromTime(startTime),
    endTime: removeSecondsFromTime(endTime),
  };

  if (hasScheduleFields || isAlwaysAvailable) {
    const { rangeFrom, rangeTo } = getCalendarRange({
      selectedDate,
      startDate,
      nextYearDateString,
      currentYear,
    });
    const { occurrences, windows } = expandSchedule(
      {
        periodicityType,
        selectedDate,
        startDate,
        endDate,
        startTime,
        endTime,
        isAlwaysAvailable,
        accessBeforeSchedule,
        weekdays,
        interval,
        lengthDays,
      },
      rangeFrom,
      rangeTo,
    );

    if (isAlwaysAvailable) {
      // As the apps: open from startDate at startTime (or, with no startDate, from the creation date the caller
      // passes as selectedDate) to the end of endDate.
      return windows.flatMap((window) =>
        getAlwaysAvailableEvents({
          window,
          fallbackStart: selectedDate ? parseNaiveDateTime(selectedDate) : rangeFrom,
          rangeFrom,
          rangeTo,
          commonProps,
        }),
      );
    }

    // One continuous window per run of overlapping occurrences, as the schedule prototype draws them.
    return getEventsFromSpans({ spans: mergeNaiveSpans(occurrences), commonProps });
  }

  if (periodicityType === Periodicity.Once) {
    const nextDay = addDays(eventStart, 1);

    return isCrossDayEvent
      ? [
          {
            ...commonProps,
            id: uniqueId('event-'),
            start: eventStart,
            end: getDateFromDateStringTimeString({
              date: selectedDate,
              time: DEFAULT_API_END_TIME,
            }) as Date,
            eventCurrentDate: formatToYearMonthDate(eventStart),
            eventSpanAfter: true,
          },
          {
            ...commonProps,
            id: uniqueId('event-'),
            start: startOfDay(nextDay),
            end: getDateFromDateTimeString(nextDay, endTime),
            eventCurrentDate: formatToYearMonthDate(nextDay),
            eventSpanBefore: true,
          },
        ]
      : [
          {
            ...commonProps,
            id: uniqueId('event-'),
            start: eventStart,
            end: eventEnd,
            eventCurrentDate: formatToYearMonthDate(eventStart),
          },
        ];
  }

  const daysInPeriod =
    eventEnd && eventStart && eventEnd >= eventStart
      ? eachDayOfInterval({ start: eventStart, end: eventEnd })
      : [];

  if (periodicityType === Periodicity.Always || periodicityType === Periodicity.Daily) {
    return getEventsArrayFromDates({
      dates: daysInPeriod,
      commonProps,
      startTime,
      endTime,
      isCrossDayEvent,
    });
  }

  if (periodicityType === Periodicity.Weekly && selectedDate) {
    const dayOfWeek = getDay(getNormalizedTimezoneDate(selectedDate));
    const weeklyDays = daysInPeriod.filter((date) => getDay(date) === dayOfWeek);

    return getEventsArrayFromDates({
      dates: weeklyDays,
      commonProps,
      startTime,
      endTime,
      isCrossDayEvent,
    });
  }

  if (periodicityType === Periodicity.Weekdays) {
    const weekDays = daysInPeriod.filter((date) => !isWeekend(date));

    return getEventsArrayFromDates({
      dates: weekDays,
      commonProps,
      startTime,
      endTime,
      isCrossDayEvent,
    });
  }

  if (periodicityType === Periodicity.Monthly && selectedDate) {
    const chosenDate = getDate(getNormalizedTimezoneDate(selectedDate));
    const daysOfMonth = getDaysInMonthlyPeriodicity({
      chosenDate,
      eventStart,
      eventEnd,
    }) as Date[];

    return getEventsArrayFromDates({
      dates: daysOfMonth,
      commonProps,
      startTime,
      endTime,
      isCrossDayEvent,
    });
  }

  return [];
};

export const getDaysInMonthlyPeriodicity = ({
  chosenDate,
  eventEnd,
  eventStart,
}: GetDaysInMonthlyPeriodicity) => {
  const endDate = getDate(eventEnd);
  const end =
    chosenDate <= endDate ? eventEnd : new Date(eventEnd.getFullYear(), eventEnd.getMonth(), 0);
  const monthsBetween =
    end && eventStart && end > eventStart
      ? eachMonthOfInterval({
          start: eventStart,
          end,
        })
      : [];

  return monthsBetween.map((month) => {
    const lastDayOfMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0);
    const dayOfMonth = Math.min(chosenDate, lastDayOfMonth.getDate());

    return new Date(month.getFullYear(), month.getMonth(), dayOfMonth);
  });
};

export const getStartEndComparison = (startTime: string, endTime: string) => {
  const startDate = new Date(`2000-01-01T${startTime}:00`);
  const endDate = new Date(`2000-01-01T${endTime}:00`);

  return startDate < endDate;
};

export const getNextDayComparison = (startTime: string, endTime: string) =>
  !getStartEndComparison(startTime, endTime) && startTime !== endTime;

export const removeSecondsFromTime = (time?: string | null) => {
  if (!time || !timeRegex.test(time)) return null;
  const [hours, minutes] = time.split(':');

  return `${hours}:${minutes}`;
};
