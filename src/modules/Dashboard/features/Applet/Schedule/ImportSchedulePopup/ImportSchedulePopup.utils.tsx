import { Trans } from 'react-i18next';
import { endOfYear, format } from 'date-fns';
import { Box } from '@mui/material';

import { SingleApplet } from 'shared/state';
import { NotificationType, Periodicity, TimerType } from 'modules/Dashboard/api';
import { getFirstWeeklyDate } from 'modules/Dashboard/state/CalendarEvents/CalendarEvents.utils';
import { DateFormats, DEFAULT_API_START_TIME, DEFAULT_API_END_TIME } from 'shared/consts';

import { convertDateToYearMonthDay } from '../Schedule.utils';
import { ScheduleExportCsv } from '../Schedule.types';
import { defaultExportHeader, scheduleModelExportHeader } from '../Legend/Legend.const';
import {
  getScheduleModelCellErrors,
  getScheduleModelImportFields,
  getUploadedCoversWholeDay,
  SCHEDULE_MODEL_COLUMNS,
  ScheduleModelCells,
} from '../ScheduleModelColumns.utils';
import {
  addSecondsToHourMinutes,
  getBetweenStartEndNextDaySingleComparison,
} from '../EventForm/EventForm.utils';
import {
  dateValidationRegex,
  frequencyArray,
  timeValidationRegex,
  EMPTY_TIME,
  NOTIFICATION_TIME_SEPARATOR,
  EXAMPLE_ROW_PREFIX,
  ALWAYS_FREQUENCY,
  ONE_TIME_COMPLETION_VALUES,
  commonErrorBoxProps,
} from './ImportSchedule.const';
import {
  CheckFields,
  ImportScheduleErrors,
  ScheduleModelCheckFields,
  UploadedEvent,
} from './ImportSchedulePopup.types';

export const getInvalidActivitiesError = (activityNames: string[], appletName: string) =>
  activityNames.length === 1 ? (
    <Trans i18nKey="importScheduleErrors.invalidActivityName">
      Activity
      <strong>
        <>{{ activityName: activityNames[0] || '' }}</>
      </strong>
      does not exist in Applet
      <strong>
        <>{{ appletName }}</>
      </strong>
      . Please enter a valid Activity name and reupload the file.
    </Trans>
  ) : (
    <Trans i18nKey="importScheduleErrors.invalidActivityNames">
      Activities
      <strong>
        <>{{ activityNames: activityNames.join(', ') || '' }}</>
      </strong>
      do not exist in Applet
      <strong>
        <>{{ appletName }}</>
      </strong>
      . Please enter a valid Activity name and reupload the file.
    </Trans>
  );

export const getDuplicateAlwaysAvailableError = (activityNames: string[]) => (
  <Box {...commonErrorBoxProps}>
    <Trans i18nKey="importScheduleErrors.duplicateAlwaysAvailable">
      Always available activities can only have one row:
      <strong>
        <>{{ activityNames: activityNames.join(', ') }}</>
      </strong>
      . To add more notifications, separate the times with ; (e.g. 09:00;09:30) and reupload the
      file.
    </Trans>
  </Box>
);

export const getInvalidColumnsError = (columns: string[], validColumns = defaultExportHeader) => (
  <Box {...commonErrorBoxProps}>
    <Trans i18nKey="importScheduleErrors.invalidColumns">
      Unknown columns:
      <strong>
        <>{{ columns: columns.join(', ') }}</>
      </strong>
      . Valid columns:
      <strong>
        <>{{ validColumns: validColumns.join(', ') }}</>
      </strong>
      .
    </Trans>
  </Box>
);

export const getInvalidError = (type: ImportScheduleErrors) => {
  switch (type) {
    case ImportScheduleErrors.StartTime:
      return (
        <Box {...commonErrorBoxProps}>
          <Trans
            i18nKey={`importScheduleErrors.${ImportScheduleErrors.StartTime}`}
            components={{ 2: <strong /> }}
          >
            <strong>Activity Start Time</strong>. Valid data format:{' '}
            <strong>HH:mm for Scheduled activity and - for Always available activity</strong>.
          </Trans>
        </Box>
      );
    case ImportScheduleErrors.EndTime:
      return (
        <Box {...commonErrorBoxProps}>
          <Trans
            i18nKey={`importScheduleErrors.${ImportScheduleErrors.EndTime}`}
            components={{ 2: <strong /> }}
          >
            <strong>Activity End Time</strong>. Valid data format:{' '}
            <strong>HH:mm for Scheduled activity and - for Always available activity</strong>.
          </Trans>
        </Box>
      );
    case ImportScheduleErrors.NotificationTime:
      return (
        <Box {...commonErrorBoxProps}>
          <Trans
            i18nKey={`importScheduleErrors.${ImportScheduleErrors.NotificationTime}`}
            components={{ 2: <strong /> }}
          >
            <strong>Notification Time</strong>. Valid data format:{' '}
            <strong>HH:mm, HH:mm;HH:mm for multiple times, or -</strong>.
          </Trans>
        </Box>
      );
    case ImportScheduleErrors.Frequency:
      return (
        <Box {...commonErrorBoxProps}>
          <Trans
            i18nKey={`importScheduleErrors.${ImportScheduleErrors.Frequency}`}
            components={{ 2: <strong /> }}
          >
            <strong>Frequency</strong>. Valid data format:{' '}
            <strong>Always, Once, Daily, Weekly, Monthly, Weekdays</strong>.
          </Trans>
        </Box>
      );
    case ImportScheduleErrors.Date:
      return (
        <Box {...commonErrorBoxProps}>
          <Trans
            i18nKey={`importScheduleErrors.${ImportScheduleErrors.Date}`}
            components={{ 2: <strong /> }}
          >
            <strong>Date</strong>. Valid data format: <strong>DD Month YYYY</strong>.
          </Trans>
        </Box>
      );
    case ImportScheduleErrors.StartEndTime:
      return (
        <Box {...commonErrorBoxProps}>
          <Trans
            i18nKey={`importScheduleErrors.${ImportScheduleErrors.StartEndTime}`}
            components={{ 2: <strong /> }}
          >
            <strong>Activity End Time</strong> should not be equal to{' '}
            <strong>Activity Start Time</strong>.
          </Trans>
        </Box>
      );
    case ImportScheduleErrors.BetweenStartEndTime:
      return (
        <Box {...commonErrorBoxProps}>
          <Trans
            i18nKey={`importScheduleErrors.${ImportScheduleErrors.BetweenStartEndTime}`}
            components={{ 2: <strong /> }}
          >
            <strong>Notification Time</strong> should be between{' '}
            <strong>Activity Start Time</strong> and <strong>Activity End Time</strong>.
          </Trans>
        </Box>
      );
    case ImportScheduleErrors.OneTimeCompletion:
      return (
        <Box {...commonErrorBoxProps}>
          <Trans
            i18nKey={`importScheduleErrors.${ImportScheduleErrors.OneTimeCompletion}`}
            components={{ 2: <strong /> }}
          >
            <strong>One-Time Completion</strong>. Valid data format:{' '}
            <strong>
              TRUE, FALSE or - for Always available activity and - for Scheduled activity
            </strong>
            .
          </Trans>
        </Box>
      );
    case ImportScheduleErrors.Weekdays:
    case ImportScheduleErrors.Interval:
    case ImportScheduleErrors.LengthDays:
      return (
        <Box {...commonErrorBoxProps}>
          <Trans i18nKey={`importScheduleErrors.${type}`} components={{ 2: <strong /> }} />
        </Box>
      );
    default:
      return null;
  }
};

export const getUploadedDate = (date: string | Date) => {
  if (date instanceof Date) {
    return date;
  }
  if (dateValidationRegex.test(date)) {
    return new Date(date);
  }

  return date;
};

export const getUploadedTime = (time: string | Date) => {
  if (time instanceof Date) {
    return format(time, DateFormats.Time);
  }

  //if the time format is H:mm getStartEndComparison makes invalid date
  return time.replace(/^[0-9]:/, (match) => `0${match}`);
};

// A blank cell means no notification, same as -
export const hasNoNotificationTime = (notificationTime: string | Date) =>
  !(notificationTime instanceof Date) &&
  ['', EMPTY_TIME].includes(String(notificationTime ?? '').trim());

export const getUploadedNotificationTimes = (notificationTime: string | Date) =>
  notificationTime instanceof Date
    ? [getUploadedTime(notificationTime)]
    : notificationTime
        .split(NOTIFICATION_TIME_SEPARATOR)
        .map((time) => getUploadedTime(time.trim()));

// Old files have no oneTimeCompletion column, so treat missing as empty
export const getUploadedOneTimeCompletion = (value?: string) =>
  String(value ?? '')
    .trim()
    .toUpperCase();

export const getFieldsToCheck = (data: ScheduleExportCsv, isUploadedSchedule: boolean) =>
  data.reduce(
    (
      acc: CheckFields,
      {
        activityName,
        frequency,
        startTime,
        endTime,
        notificationTime,
        date,
        oneTimeCompletion,
        ...row
      },
    ) => {
      acc.activityNames.push(activityName);

      if (isUploadedSchedule) {
        const isAlwaysFrequency = frequency === ALWAYS_FREQUENCY;
        // A lengthDays cell of a whole day or more: equal times are a 24-hour window,
        // and any notification time is inside one. Without the cell, false: the checks are as before.
        const coversWholeDay =
          !isAlwaysFrequency &&
          getUploadedCoversWholeDay(
            row as ScheduleModelCells,
            getUploadedTime(startTime),
            getUploadedTime(endTime),
          );
        const uploadedOneTimeCompletion = getUploadedOneTimeCompletion(oneTimeCompletion);
        if (
          (isAlwaysFrequency && startTime !== EMPTY_TIME) ||
          (!isAlwaysFrequency && !timeValidationRegex.test(getUploadedTime(startTime)))
        ) {
          acc.invalidStartTimeField.data = getInvalidError(ImportScheduleErrors.StartTime);
          acc.hasInvalidData = true;
        }

        if (
          (isAlwaysFrequency && endTime !== EMPTY_TIME) ||
          (!isAlwaysFrequency && !timeValidationRegex.test(getUploadedTime(endTime)))
        ) {
          acc.invalidEndTimeField.data = getInvalidError(ImportScheduleErrors.EndTime);
          acc.hasInvalidData = true;
        }

        if (
          !hasNoNotificationTime(notificationTime) &&
          !getUploadedNotificationTimes(notificationTime).every((time) =>
            timeValidationRegex.test(time),
          )
        ) {
          acc.invalidNotification.data = getInvalidError(ImportScheduleErrors.NotificationTime);
          acc.hasInvalidData = true;
        }

        if (!frequencyArray.includes(frequency)) {
          acc.invalidFrequency.data = getInvalidError(ImportScheduleErrors.Frequency);
          acc.hasInvalidData = true;
        }

        if (!(getUploadedDate(date) instanceof Date)) {
          acc.invalidDate.data = getInvalidError(ImportScheduleErrors.Date);
          acc.hasInvalidData = true;
        }

        if (!isAlwaysFrequency && startTime === endTime && !coversWholeDay) {
          acc.invalidStartEndTime.data = getInvalidError(ImportScheduleErrors.StartEndTime);
          acc.hasInvalidData = true;
        }

        if (
          !isAlwaysFrequency &&
          !coversWholeDay &&
          !hasNoNotificationTime(notificationTime) &&
          startTime !== endTime &&
          !getUploadedNotificationTimes(notificationTime).every((time) =>
            getBetweenStartEndNextDaySingleComparison({
              time,
              rangeStartTime: getUploadedTime(startTime),
              rangeEndTime: getUploadedTime(endTime),
            }),
          )
        ) {
          acc.invalidNotificationTime.data = getInvalidError(
            ImportScheduleErrors.BetweenStartEndTime,
          );
          acc.hasInvalidData = true;
        }

        if (
          (isAlwaysFrequency &&
            !['', EMPTY_TIME, ...ONE_TIME_COMPLETION_VALUES].includes(uploadedOneTimeCompletion)) ||
          (!isAlwaysFrequency && !['', EMPTY_TIME].includes(uploadedOneTimeCompletion))
        ) {
          acc.invalidOneTimeCompletion.data = getInvalidError(
            ImportScheduleErrors.OneTimeCompletion,
          );
          acc.hasInvalidData = true;
        }
      }

      return acc;
    },
    {
      activityNames: [],
      invalidStartTimeField: { data: null, id: 'invalid-start-time' },
      invalidEndTimeField: { data: null, id: 'invalid-end-time' },
      invalidNotification: { data: null, id: 'invalid-notification' },
      invalidFrequency: { data: null, id: 'invalid-frequency' },
      invalidDate: { data: null, id: 'invalid-date' },
      invalidStartEndTime: { data: null, id: 'invalid-start-end-time' },
      invalidNotificationTime: { data: null, id: 'invalid-notification-time' },
      invalidOneTimeCompletion: { data: null, id: 'invalid-one-time-completion' },
      hasInvalidData: false,
    },
  );

// Template example rows start with ## and are not imported
export const removeExampleRows = (data: Record<string, string | number>[]) =>
  data.filter(
    (row) =>
      !String(row.activityName ?? '')
        .trim()
        .startsWith(EXAMPLE_ROW_PREFIX),
  );

/** The weekdays, interval and lengthDays cells' errors (see ScheduleModelColumns.utils.ts for the formats). */
export const getScheduleModelColumnsErrors = (uploadedSchedule: ScheduleExportCsv) =>
  uploadedSchedule.reduce(
    (acc: ScheduleModelCheckFields, { frequency, startTime, endTime, ...cells }) => {
      const errors = getScheduleModelCellErrors({
        frequency: String(frequency ?? ''),
        startTime: getUploadedTime(startTime ?? ''),
        endTime: getUploadedTime(endTime ?? ''),
        cells: cells as ScheduleModelCells,
      });
      if (errors.weekdays)
        acc.invalidWeekdays.data = getInvalidError(ImportScheduleErrors.Weekdays);
      if (errors.interval)
        acc.invalidInterval.data = getInvalidError(ImportScheduleErrors.Interval);
      if (errors.lengthDays) {
        acc.invalidLengthDays.data = getInvalidError(ImportScheduleErrors.LengthDays);
      }
      acc.hasInvalidData ||= errors.weekdays || errors.interval || errors.lengthDays;

      return acc;
    },
    {
      invalidWeekdays: { data: null, id: 'invalid-weekdays' },
      invalidInterval: { data: null, id: 'invalid-interval' },
      invalidLengthDays: { data: null, id: 'invalid-length-days' },
      hasInvalidData: false,
    },
  );

const isScheduleModelColumn = (column: string) =>
  (SCHEDULE_MODEL_COLUMNS as readonly string[]).includes(column);

/**
 * The uploaded file's errors. weekdays, interval and lengthDays are known columns; their checks and errors, and their
 * names among the valid columns, are added only when the file has them, so a file without them is checked exactly as
 * before. With `isScheduleModel` (enableScheduleModel) the valid columns always name them.
 */
export const getUploadedScheduleErrors = (
  currentSchedule: ScheduleExportCsv,
  uploadedSchedule?: Record<string, string | number>[],
  isScheduleModel = false,
) => {
  if (!uploadedSchedule) return null;

  const { activityNames: importedActivityNames, ...props } = getFieldsToCheck(
    uploadedSchedule as ScheduleExportCsv,
    true,
  );

  const importedActivities = new Set(importedActivityNames);
  const availableActivities = new Set(getFieldsToCheck(currentSchedule, false).activityNames);
  const notExistentActivities = [...importedActivities].filter(
    (item) => !availableActivities.has(item),
  );
  const columns = [...new Set(uploadedSchedule.flatMap((row) => Object.keys(row)))];
  const unknownColumns = columns.filter(
    (column) => !defaultExportHeader.includes(column) && !isScheduleModelColumn(column),
  );
  const hasScheduleModelColumns = columns.some(isScheduleModelColumn);
  const { hasInvalidData: hasInvalidScheduleModelData, ...scheduleModelErrors } =
    hasScheduleModelColumns
      ? getScheduleModelColumnsErrors(uploadedSchedule as ScheduleExportCsv)
      : { hasInvalidData: false };
  // An Always available activity can only have one row
  const duplicateAlwaysAvailableActivities = [
    ...new Set(
      (uploadedSchedule as ScheduleExportCsv)
        .filter(({ frequency }) => frequency === ALWAYS_FREQUENCY)
        .map(({ activityName }) => activityName)
        .filter((name) => importedActivityNames.filter((item) => item === name).length > 1),
    ),
  ];

  return {
    invalidColumns: {
      data: unknownColumns.length
        ? getInvalidColumnsError(
            unknownColumns,
            hasScheduleModelColumns || isScheduleModel
              ? scheduleModelExportHeader
              : defaultExportHeader,
          )
        : null,
      id: 'invalid-columns',
    },
    ...props,
    ...scheduleModelErrors,
    hasInvalidData: props.hasInvalidData || hasInvalidScheduleModelData || !!unknownColumns.length,
    notExistentActivities,
    duplicateAlwaysAvailableActivities,
  };
};

export const getEndOfYearDate = (uploadedDate: Date) =>
  endOfYear(uploadedDate < new Date() ? new Date() : uploadedDate);

export const prepareImportPayload = (
  uploadedEvents: UploadedEvent[],
  appletData?: SingleApplet,
  respondentId?: string,
) =>
  uploadedEvents?.map((uploadedEvent) => {
    const {
      date,
      endTime,
      startTime,
      notificationTime,
      frequency,
      activityName,
      oneTimeCompletion,
      ...cells
    } = uploadedEvent;
    const periodicityType = frequency.toUpperCase() as Periodicity;
    const activity = appletData?.activities?.find((activity) => activity.name === activityName);
    const flow = appletData?.activityFlows?.find((flow) => flow.name === activityName);
    const activityId = activity?.id;
    const flowId = flow?.id;
    const uploadedDate = getUploadedDate(date);
    // The weekdays, interval and lengthDays cells, when the file has them; none for an older file.
    const { periodicity: scheduleModelPeriodicity, ...scheduleModelFields } =
      getScheduleModelImportFields(cells as ScheduleModelCells);
    // With a weekdays cell a Weekly row's date is its start date, and selectedDate the first day it opens.
    const firstWeeklyDate =
      periodicityType === Periodicity.Weekly &&
      scheduleModelPeriodicity.weekdays &&
      uploadedDate instanceof Date
        ? getFirstWeeklyDate(
            convertDateToYearMonthDay(uploadedDate),
            scheduleModelPeriodicity.weekdays,
            scheduleModelPeriodicity.interval,
          )
        : null;

    return {
      startTime:
        startTime === EMPTY_TIME
          ? DEFAULT_API_START_TIME
          : addSecondsToHourMinutes(getUploadedTime(startTime)) || undefined,
      endTime:
        endTime === EMPTY_TIME
          ? DEFAULT_API_END_TIME
          : addSecondsToHourMinutes(getUploadedTime(endTime)) || undefined,
      accessBeforeSchedule: periodicityType === Periodicity.Always ? undefined : false,
      oneTimeCompletion:
        periodicityType === Periodicity.Always
          ? getUploadedOneTimeCompletion(oneTimeCompletion) === 'TRUE'
          : undefined,
      timerType: TimerType.NotSet,
      respondentId,
      periodicity: {
        type: periodicityType,
        ...(uploadedDate instanceof Date && {
          selectedDate:
            periodicityType === Periodicity.Once ||
            periodicityType === Periodicity.Weekly ||
            periodicityType === Periodicity.Monthly
              ? convertDateToYearMonthDay(uploadedDate)
              : undefined,
          startDate:
            periodicityType === Periodicity.Once
              ? undefined
              : convertDateToYearMonthDay(uploadedDate),
          endDate:
            periodicityType === Periodicity.Once
              ? undefined
              : convertDateToYearMonthDay(getEndOfYearDate(uploadedDate)),
        }),
        ...scheduleModelPeriodicity,
        ...(firstWeeklyDate && { selectedDate: firstWeeklyDate }),
      },
      ...scheduleModelFields,
      activityId,
      flowId,
      notification: hasNoNotificationTime(notificationTime)
        ? null
        : {
            notifications: getUploadedNotificationTimes(notificationTime).map((time) => ({
              triggerType: NotificationType.Fixed,
              atTime: addSecondsToHourMinutes(time),
            })),
            reminder: null,
          },
    };
  });
