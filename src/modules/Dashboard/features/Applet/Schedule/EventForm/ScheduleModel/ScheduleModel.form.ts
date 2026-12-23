// The schedule model (ScheduleModel.ts) as the event form holds it: dates as Dates, as the date pickers keep them, and
// numbers as the number inputs give them (a number, or '' when empty).
import { parseISO } from 'date-fns';

import { Periodicity } from 'modules/Dashboard/api';

import { convertDateToYearMonthDay } from '../../Schedule.utils';
import type { EventFormValues } from '../EventForm.types';
import {
  getDefaultScheduleFormModel,
  getScheduleCoversWholeDay,
  getSchedulePayload,
} from './ScheduleModel';
import { ScheduleFormModel } from './ScheduleModel.types';

/** The submission limit the form opens with and sends nothing for: the apps' one submission per window. */
export const SUBMISSION_LIMIT_ONCE_PER_WINDOW = 'oncePerWindow';

/** The form fields the schedule model owns. startTime and endTime are the window's; startDate and endDate its dates. */
export type ScheduleFormFields = Pick<
  EventFormValues,
  | 'recurring'
  | 'allDay'
  | 'noEndDate'
  | 'repeatEvery'
  | 'repeatUnit'
  | 'weekdays'
  | 'over24'
  | 'daysAfter'
  | 'submissionLimit'
  | 'startTime'
  | 'endTime'
  | 'startDate'
  | 'endDate'
  | 'periodicity'
>;

const toDateString = (date: Date | string | null | undefined, fallback: string) =>
  date ? convertDateToYearMonthDay(date) : fallback;
const toNumberOrNull = (value: unknown) =>
  value === '' || value === null || value === undefined ? null : Number(value);

/** Form values as the schedule model. */
export const getScheduleFormModelFromValues = (
  values: Partial<EventFormValues>,
): ScheduleFormModel => {
  const defaults = getDefaultScheduleFormModel(convertDateToYearMonthDay(new Date()));
  const startDate = toDateString(values.startDate, defaults.startDate);

  return {
    recurring: !!values.recurring,
    allDay: !!values.allDay,
    startDate,
    startTime: values.startTime || defaults.startTime,
    noEndDate: !!values.noEndDate,
    endDate: toDateString(values.endDate, startDate),
    endTime: values.endTime || defaults.endTime,
    repeatEvery: Number(values.repeatEvery ?? defaults.repeatEvery),
    repeatUnit: values.repeatUnit ?? defaults.repeatUnit,
    weekdays: values.weekdays ?? defaults.weekdays,
    over24: !!values.over24,
    daysAfter: toNumberOrNull(values.daysAfter),
  };
};

/** The schedule model as form values. periodicity is the type the payload will have, for the other tabs' checks. */
export const getScheduleFormFields = (model: ScheduleFormModel): ScheduleFormFields => ({
  recurring: model.recurring,
  allDay: model.allDay,
  noEndDate: model.noEndDate,
  repeatEvery: model.repeatEvery,
  repeatUnit: model.repeatUnit,
  weekdays: model.weekdays,
  over24: model.over24,
  daysAfter: model.daysAfter,
  submissionLimit: SUBMISSION_LIMIT_ONCE_PER_WINDOW,
  startTime: model.startTime,
  endTime: model.endTime,
  startDate: parseISO(model.startDate),
  endDate: parseISO(model.endDate),
  periodicity: getSchedulePayload(model).periodicity.type,
});

/** Whether the values are the schedule model's form (enableScheduleModel): only it has `recurring`. */
export const getIsScheduleModelValues = (values?: Partial<EventFormValues>) =>
  typeof values?.recurring === 'boolean';

/** The period's last day as the reminder checks read it: null with no end date, when the hidden end date means nothing. */
export const getPeriodEndDate = (values: Partial<EventFormValues> = {}) =>
  getIsScheduleModelValues(values) && values.recurring && values.noEndDate ? null : values.endDate;

/**
 * Whether any time of day is inside an open window, so notification and reminder times needn't be checked against the
 * window's times: always available, or windows of 24 hours or more (the backend skips the check for those too). Only
 * for the schedule model's form; false for the original form, whose checks are unchanged.
 */
export const getIsAnyTimeInWindow = (values?: Partial<EventFormValues>) => {
  if (!values || !getIsScheduleModelValues(values)) return false;
  if (values.alwaysAvailable) return true;

  return getScheduleCoversWholeDay(getSchedulePayload(getScheduleFormModelFromValues(values)));
};

/**
 * Whether the schedule model's form holds a shape the original model can't (every N, several weekdays, a window over
 * a day): the original form's day-by-day checks don't apply to it. False for the original form and always available.
 */
export const getIsScheduleBeyondOriginalModel = (values?: Partial<EventFormValues>) => {
  if (!values || !getIsScheduleModelValues(values) || values.alwaysAvailable) return false;
  const { periodicity, lengthDays } = getSchedulePayload(getScheduleFormModelFromValues(values));

  return (
    (periodicity.interval ?? 1) > 1 ||
    (periodicity.type === Periodicity.Weekly && (periodicity.weekdays ?? []).length > 1) ||
    lengthDays > 1
  );
};
