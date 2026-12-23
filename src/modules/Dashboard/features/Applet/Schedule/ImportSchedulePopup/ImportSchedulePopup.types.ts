import { ScheduleExportCsv, ScheduleExportItem } from '../Schedule.types';

export type ImportSchedulePopupProps = {
  isIndividual?: boolean;
  appletName: string;
  respondentId?: string;
  respondentName?: string;
  open: boolean;
  onClose: () => void;
  onDownloadTemplate: () => void;
  scheduleExportData: ScheduleExportCsv;
  'data-testid'?: string;
};

type InvalidField = {
  data: null | JSX.Element;
  id: string;
};

export type CheckFields = {
  activityNames: string[];
  invalidStartTimeField: InvalidField;
  invalidEndTimeField: InvalidField;
  invalidNotification: InvalidField;
  invalidFrequency: InvalidField;
  invalidDate: InvalidField;
  invalidStartEndTime: InvalidField;
  invalidNotificationTime: InvalidField;
  invalidOneTimeCompletion: InvalidField;
  hasInvalidData: boolean;
};

/** The weekdays, interval and lengthDays cells' errors: in the result only when the file has those columns. */
export type ScheduleModelCheckFields = {
  invalidWeekdays: InvalidField;
  invalidInterval: InvalidField;
  invalidLengthDays: InvalidField;
  hasInvalidData: boolean;
};

export type ImportScheduleHookProps = {
  appletName: string;
  scheduleExportData: ScheduleExportCsv;
};

export type UploadedEvent = Omit<ScheduleExportItem, 'date' | 'oneTimeCompletion'> & {
  date: string | Date;
  oneTimeCompletion?: string;
};

export enum ImportScheduleErrors {
  StartTime = 'startTime',
  EndTime = 'endTime',
  NotificationTime = 'notificationTime',
  Frequency = 'frequency',
  Date = 'date',
  StartEndTime = 'startEndTime',
  BetweenStartEndTime = 'betweenStartEndTime',
  OneTimeCompletion = 'oneTimeCompletion',
  Weekdays = 'weekdays',
  Interval = 'interval',
  LengthDays = 'lengthDays',
}

export type Steps = 0 | 1 | 2;
