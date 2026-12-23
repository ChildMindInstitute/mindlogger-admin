import { format } from 'date-fns';

import { Svg } from 'shared/components/Svg';
import { DateFormats } from 'shared/consts';

import { EXAMPLE_ROW_PREFIX } from '../ImportSchedulePopup/ImportSchedule.const';
import { ScheduleExportCsv } from '../Schedule.types';
import { SCHEDULE_MODEL_COLUMNS } from '../ScheduleModelColumns.utils';

export const ScheduleOptions = {
  DefaultSchedule: 'defaultSchedule',
  IndividualSchedule: 'individualSchedule',
} as const;

export const scheduleOptions = [
  {
    labelKey: ScheduleOptions.DefaultSchedule,
    value: ScheduleOptions.DefaultSchedule,
    icon: <Svg id="calendar" />,
    groupKey: 'selectScheduleType',
    'data-testid': 'dashboard-calendar-schedule-default',
  },
  {
    labelKey: ScheduleOptions.IndividualSchedule,
    value: ScheduleOptions.IndividualSchedule,
    icon: <Svg id="user-calendar" />,
    groupKey: 'selectScheduleType',
    'data-testid': 'dashboard-calendar-schedule-individual',
  },
];

export const enum ExpandedListTypes {
  Scheduled = 'scheduled',
  AlwaysAvailable = 'always-available',
  Deactivated = 'deactivated',
}

export const defaultExportHeader = [
  'activityName',
  'date',
  'startTime',
  'endTime',
  'notificationTime',
  'frequency',
  'oneTimeCompletion',
];

/** With enableScheduleModel: the default columns, then weekdays, interval and lengthDays. */
export const scheduleModelExportHeader = [...defaultExportHeader, ...SCHEDULE_MODEL_COLUMNS];

// Template-only rows that show the formats; import ignores them
export const getScheduleTemplateExampleRows = (isScheduleModel = false): ScheduleExportCsv => {
  const date = format(new Date(), DateFormats.DayMonthYear);

  if (isScheduleModel) {
    return [
      {
        activityName: `${EXAMPLE_ROW_PREFIX} Example: Daily with 2 notifications`,
        date,
        startTime: '09:00',
        endTime: '17:00',
        notificationTime: '09:00;13:30',
        frequency: 'Daily',
        oneTimeCompletion: '-',
        weekdays: '-',
        interval: '1',
        lengthDays: '0',
      },
      {
        activityName: `${EXAMPLE_ROW_PREFIX} Example: Every 2 weeks on Mon and Thu, 22:00 to 06:00 the next day`,
        date,
        startTime: '22:00',
        endTime: '06:00',
        notificationTime: '-',
        frequency: 'Weekly',
        oneTimeCompletion: '-',
        weekdays: 'Mon;Thu',
        interval: '2',
        lengthDays: '1',
      },
      {
        activityName: `${EXAMPLE_ROW_PREFIX} Example: Always available`,
        date,
        startTime: '-',
        endTime: '-',
        notificationTime: '-',
        frequency: 'Always',
        oneTimeCompletion: 'TRUE',
        weekdays: '-',
        interval: '-',
        lengthDays: '-',
      },
    ];
  }

  return [
    {
      activityName: `${EXAMPLE_ROW_PREFIX} Example: Daily with 2 notifications`,
      date,
      startTime: '09:00',
      endTime: '17:00',
      notificationTime: '09:00;13:30',
      frequency: 'Daily',
      oneTimeCompletion: '-',
    },
    {
      activityName: `${EXAMPLE_ROW_PREFIX} Example: Always available`,
      date,
      startTime: '-',
      endTime: '-',
      notificationTime: '-',
      frequency: 'Always',
      oneTimeCompletion: 'TRUE',
    },
  ];
};
