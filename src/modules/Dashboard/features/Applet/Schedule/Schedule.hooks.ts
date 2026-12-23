import { useEffect } from 'react';
import { getYear } from 'date-fns';

import { Activity, ActivityFlow, SingleApplet } from 'shared/state';
import { applets, calendarEvents } from 'modules/Dashboard/state';
import { Periodicity } from 'modules/Dashboard/api';
import { getTableCell } from 'shared/utils';
import { useAppDispatch } from 'redux/store';
import { useFeatureFlags } from 'shared/hooks/useFeatureFlags';
import {
  createEvents,
  removeSecondsFromTime,
} from 'modules/Dashboard/state/CalendarEvents/CalendarEvents.utils';

import { AddEventsToCategories, EventsData, LegendEvent, PreparedEvents } from './Schedule.types';
import {
  getNextColor,
  getFrequencyString,
  getCount,
  convertDateToYearMonthDay,
  getEventStartDMYString,
} from './Schedule.utils';
import { NOTIFICATION_TIME_SEPARATOR } from './ImportSchedulePopup/ImportSchedule.const';
import {
  getScheduleModelExportCells,
  needsScheduleModelColumns,
} from './ScheduleModelColumns.utils';

export const usePreparedEvents = (appletData?: SingleApplet): PreparedEvents | null => {
  const dispatch = useAppDispatch();
  const { result: events } = applets.useEventsData() ?? {};
  const calendarCurrentYear = calendarEvents.useCalendarCurrentYearData();
  const currentYear = getYear(new Date());
  const alwaysAvailableEvents: LegendEvent[] = [];
  const scheduledEvents: LegendEvent[] = [];
  const deactivatedEvents: LegendEvent[] = [];
  let eventsData: EventsData | undefined;
  // M2-11276: with the flag on, the CSV export always has the weekdays, interval and lengthDays columns.
  let hasScheduleModelColumns = !!useFeatureFlags()?.featureFlags?.enableScheduleModel;
  // Each CSV row's date when the file has weekdays, interval and lengthDays.
  const scheduleModelDates: string[] = [];

  if (appletData) {
    const { activities = [], activityFlows = [] } = appletData;
    const activitiesAndFlows = [...activities, ...activityFlows].map((item, index) => ({
      ...item,
      colors: getNextColor(index),
    }));

    if (events?.length) {
      eventsData = events?.reduce(
        (
          acc: EventsData,
          {
            periodicity,
            activityId,
            flowId,
            startTime: startTimeFull,
            endTime: endTimeFull,
            oneTimeCompletion,
            accessBeforeSchedule,
            timerType,
            timer,
            id: eventId,
            notification,
            lengthDays,
          },
        ) => {
          const activityOrFlowId = activityId || flowId || '';
          const currentActivityOrFlow = activitiesAndFlows.find(
            (item) => item.id === activityOrFlowId,
          );

          if (currentActivityOrFlow && !currentActivityOrFlow?.isHidden) {
            const {
              type: periodicityType,
              selectedDate,
              startDate,
              endDate,
              weekdays,
              interval,
            } = periodicity;
            const activityOrFlowName = currentActivityOrFlow?.name || '';
            const activityOrFlowCreatedAt = convertDateToYearMonthDay(
              currentActivityOrFlow?.createdAt
                ? new Date(currentActivityOrFlow.createdAt)
                : new Date(),
            );
            const isAlwaysAvailable = periodicityType === Periodicity.Always;
            const date = getEventStartDMYString(
              isAlwaysAvailable,
              isAlwaysAvailable ? currentActivityOrFlow?.createdAt : selectedDate || startDate,
            );
            const startTime = isAlwaysAvailable ? '-' : removeSecondsFromTime(startTimeFull) || '';
            const endTime = isAlwaysAvailable ? '-' : removeSecondsFromTime(endTimeFull) || '';
            const notificationTime =
              notification?.notifications
                ?.map(({ atTime, fromTime }) => removeSecondsFromTime(atTime || fromTime))
                .filter(Boolean)
                .join(NOTIFICATION_TIME_SEPARATOR) || '-';
            const frequency = getFrequencyString(periodicityType);
            const oneTimeCompletionText = isAlwaysAvailable
              ? String(!!oneTimeCompletion).toUpperCase()
              : '-';
            const activityOrFlowColors = currentActivityOrFlow?.colors || ['', ''];

            acc.scheduleExportTableData.push({
              activityName: getTableCell(activityOrFlowName),
              date: getTableCell(date),
              startTime: getTableCell(startTime),
              endTime: getTableCell(endTime),
              notificationTime: getTableCell(notificationTime),
              frequency: getTableCell(frequency),
              oneTimeCompletion: getTableCell(oneTimeCompletionText),
            });

            const exportedSchedule = {
              periodicityType,
              selectedDate,
              startTime: startTimeFull,
              endTime: endTimeFull,
              weekdays,
              interval,
              lengthDays,
            };
            acc.scheduleExportCsv.push({
              activityName: activityOrFlowName,
              date,
              startTime,
              endTime,
              notificationTime,
              frequency,
              oneTimeCompletion: oneTimeCompletionText,
              ...getScheduleModelExportCells(exportedSchedule),
            });
            hasScheduleModelColumns ||= needsScheduleModelColumns(exportedSchedule);
            // The weekdays column holds the days, so a Weekly row's date can be its start date.
            scheduleModelDates.push(
              periodicityType === Periodicity.Weekly && startDate
                ? getEventStartDMYString(false, startDate)
                : date,
            );

            const dataToCreateEvent = {
              activityOrFlowId,
              eventId,
              activityOrFlowName,
              periodicityType,
              selectedDate: isAlwaysAvailable ? activityOrFlowCreatedAt : selectedDate,
              startDate,
              endDate,
              startTime: startTimeFull,
              endTime: endTimeFull,
              isAlwaysAvailable,
              colors: activityOrFlowColors,
              flowId,
              nextYearDateString: null,
              currentYear,
              oneTimeCompletion,
              accessBeforeSchedule,
              timerType,
              timer,
              notification,
              weekdays,
              interval,
              lengthDays,
            };

            if (dataToCreateEvent) {
              acc.eventsDataArr.push(dataToCreateEvent);
            }

            const calendarEvents = createEvents(dataToCreateEvent);

            if (calendarEvents) {
              acc.calendarEventsArr.push(...calendarEvents);
            }

            if (periodicityType === Periodicity.Always) {
              acc.alwaysActivitiesFlows.push({
                color: [activityOrFlowColors[0], activityOrFlowColors[0]],
                id: activityOrFlowId,
              });
            } else {
              acc.scheduledActivitiesFlows.push({
                color: activityOrFlowColors,
                id: activityOrFlowId,
              });
            }
          }

          return acc;
        },
        {
          scheduleExportTableData: [],
          scheduleExportCsv: [],
          scheduledActivitiesFlows: [],
          alwaysActivitiesFlows: [],
          calendarEventsArr: [],
          eventsDataArr: [],
        },
      );
    }

    if (eventsData) {
      eventsData.scheduleExportCsv = hasScheduleModelColumns
        ? eventsData.scheduleExportCsv.map((row, index) => ({
            ...row,
            date: scheduleModelDates[index],
          }))
        : eventsData.scheduleExportCsv.map(
            ({ weekdays: _weekdays, interval: _interval, lengthDays: _lengthDays, ...row }) => row,
          );
    }

    const { scheduledActivitiesFlows = [], alwaysActivitiesFlows = [] } = eventsData ?? {};

    const addEventsToCategories = ({ id, name, isFlow, isHidden }: AddEventsToCategories) => {
      const event = { id, name, isFlow };
      if (isHidden) return deactivatedEvents.push(event);

      const scheduledActivityFlow = scheduledActivitiesFlows.find((item) => item.id === id);
      if (scheduledActivityFlow) {
        const colors = scheduledActivityFlow.color;

        return scheduledEvents.push({
          ...event,
          count: getCount(scheduledActivitiesFlows, id),
          colors,
        });
      }

      const alwaysActivityFlow = alwaysActivitiesFlows.find((flow) => flow.id === id);
      const colors = alwaysActivityFlow?.color || [];

      alwaysAvailableEvents.push({
        ...event,
        colors: [colors[0], colors[0]],
      });
    };

    activitiesAndFlows.forEach(
      ({
        id,
        name,
        isHidden,
        activityIds,
      }: ActivityFlow | (Activity & { activityIds?: string[] })) =>
        id && addEventsToCategories({ id, name, isFlow: !!activityIds, isHidden }),
    );
  }

  const {
    scheduleExportTableData = [],
    scheduleExportCsv = [],
    calendarEventsArr = [],
    eventsDataArr = [],
  } = eventsData ?? {};

  useEffect(() => {
    const conditionToCreateCalendarEvents =
      !!calendarEventsArr?.length && calendarCurrentYear && calendarCurrentYear === currentYear;
    if (!conditionToCreateCalendarEvents) return;

    dispatch(calendarEvents.actions.createCalendarEvents({ events: calendarEventsArr }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [calendarEventsArr]);

  useEffect(() => {
    (async () => {
      if (!eventsDataArr?.length) return;

      await dispatch(calendarEvents.actions.setCreateEventsData(eventsDataArr));

      if (calendarCurrentYear && calendarCurrentYear !== currentYear) {
        dispatch(
          calendarEvents.actions.createNextYearEvents({
            yearToCreateEvents: calendarCurrentYear,
          }),
        );
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventsDataArr]);

  return {
    alwaysAvailableEvents,
    scheduledEvents,
    deactivatedEvents,
    scheduleExportTableData,
    scheduleExportCsv,
  };
};
