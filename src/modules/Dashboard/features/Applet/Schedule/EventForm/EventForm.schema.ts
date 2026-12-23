import * as yup from 'yup';

import i18n from 'i18n';
import { NotificationType } from 'modules/Dashboard/api';

import {
  getTimeComparison,
  getNotificationsValidation,
  getTimerDurationCheck,
  getActivityIncompleteValidation,
  getReminderTimeValidation,
  scheduleFieldTest,
} from './EventForm.utils';

/** With isScheduleModel (enableScheduleModel), the Iteration 3/4 form's checks replace the start/end time check. */
export const EventFormSchema = ({
  isScheduleModel = false,
}: { isScheduleModel?: boolean } = {}) => {
  const { t } = i18n;
  const activityRequired = t('activityRequired');
  const selectValidPeriod = t('selectValidPeriod');

  const notificationSchema = yup.object().shape({
    atTime: getNotificationsValidation({
      field: 'atTime',
      notificationType: NotificationType.Fixed,
      showValidPeriodMessage: false,
      isSingleTime: true,
    }),
    fromTime: getNotificationsValidation({
      field: 'fromTime',
      notificationType: NotificationType.Random,
      showValidPeriodMessage: true,
      isSingleTime: false,
    }),
    toTime: getNotificationsValidation({
      field: 'toTime',
      notificationType: NotificationType.Random,
      showValidPeriodMessage: false,
      isSingleTime: false,
    }),
  });

  return yup
    .object({
      activityOrFlowId: yup.string().required(activityRequired),
      timerDuration: getTimerDurationCheck(),
      idleTime: getTimerDurationCheck(),
      ...(isScheduleModel
        ? {
            endDate: yup
              .mixed()
              .nullable()
              .test({ name: 'schedule', test: scheduleFieldTest('endDate') }),
            endTime: yup.string().test({ name: 'schedule', test: scheduleFieldTest('endTime') }),
            repeatEvery: yup
              .mixed()
              .nullable()
              .test({ name: 'schedule', test: scheduleFieldTest('repeatEvery') }),
            weekdays: yup.array().test({ name: 'schedule', test: scheduleFieldTest('weekdays') }),
            daysAfter: yup
              .mixed()
              .nullable()
              .test({ name: 'schedule', test: scheduleFieldTest('daysAfter') }),
          }
        : {
            startTime: getTimeComparison(selectValidPeriod),
            endTime: getTimeComparison(''),
          }),
      notifications: yup.array().of(notificationSchema),
      reminder: yup.object().nullable().shape({
        activityIncomplete: getActivityIncompleteValidation(),
        reminderTime: getReminderTimeValidation(),
      }),
    })
    .required();
};
