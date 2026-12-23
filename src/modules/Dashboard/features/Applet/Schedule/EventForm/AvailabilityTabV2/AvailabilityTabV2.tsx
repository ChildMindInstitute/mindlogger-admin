// The Availability tab of the Iteration 3/4 schedule form (M2-11276), shown instead of AvailabilityTab when
// enableScheduleModel is on. Laid out and worded as the schedule prototype's Form4 (hotavocado/schedule-modal-proto
// at d3df03c), built from the admin's own components; ScheduleModel holds the rules.
import { useEffect, useMemo } from 'react';
import { Controller, useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { addDays, format } from 'date-fns';
import { fr } from 'date-fns/locale';
import {
  FormHelperText,
  ToggleButton,
  ToggleButtonGroup as MuiToggleButtonGroup,
} from '@mui/material';

import {
  CheckboxController,
  InputController,
  SelectController,
  Switch,
} from 'shared/components/FormComponents';
import { DatePicker, TimePicker, ToggleButtonGroup } from 'shared/components';
import {
  StyledBodyLarge,
  StyledBodyMedium,
  StyledTitleSmall,
  theme,
  variables,
} from 'shared/styles';
import { Periodicity } from 'modules/Dashboard/api';
import { SelectEvent } from 'shared/types';
import { DEFAULT_END_TIME, DEFAULT_START_TIME } from 'shared/consts';

import { EventFormValues } from '../EventForm.types';
import {
  DEFAULT_ACTIVITY_INCOMPLETE_VALUE,
  SCHEDULE_FORM_ITERATION,
  SCHEDULE_MAX_INTERVAL,
} from '../EventForm.const';
import { getAvailabilityOptions } from '../AvailabilityTab/AvailabilityTab.utils';
import { StyledButtonsTitle, StyledWrapper } from '../AvailabilityTab/AvailabilityTab.styles';
import {
  getIsOver24Available,
  getMaxDaysAfter,
  getScheduleFormModelFromValues,
  getSchedulePayload,
  getWeeklySummary,
  ScheduleFormModel,
  ScheduleRepeatUnit,
} from '../ScheduleModel';
import {
  FIRST_MONDAY,
  Recurrence,
  recurrenceButtons,
  repeatUnitOptions,
} from './AvailabilityTabV2.const';
import {
  StyledHelper,
  StyledRow,
  StyledSection,
  StyledSectionTitle,
  StyledSubtitle,
} from './AvailabilityTabV2.styles';
import { AvailabilityTabV2Props } from './AvailabilityTabV2.types';
import { getSubmissionLimitOptions } from './AvailabilityTabV2.utils';

/** The fields whose checks read other fields: re-checked whenever the schedule changes. */
const CROSS_CHECKED_FIELDS = [
  'endDate',
  'endTime',
  'repeatEvery',
  'weekdays',
  'daysAfter',
  'notifications',
  'reminder',
] as const;

const getPeriodHelperKey = ({ recurring, allDay }: ScheduleFormModel) => {
  if (recurring) return 'schedulePeriodHelper';

  return allDay ? 'scheduleOnceHelperAllDay' : 'scheduleOnceHelper';
};

const getWindowHelperKey = (
  { allDay, over24, repeatUnit }: ScheduleFormModel,
  iteration: 3 | 4,
) => {
  if (over24)
    return repeatUnit === 'week'
      ? 'scheduleWindowHelperOver24Weekly'
      : 'scheduleWindowHelperOver24';
  if (allDay)
    return repeatUnit === 'week'
      ? 'scheduleWindowHelperAllDayWeekly'
      : 'scheduleWindowHelperAllDay';

  return iteration === 3 ? 'scheduleWindowHelperIteration3' : 'scheduleWindowHelperNextDay';
};

export const AvailabilityTabV2 = ({
  hasAlwaysAvailableOption,
  'data-testid': dataTestid,
  removeWarnings,
  iteration = SCHEDULE_FORM_ITERATION,
}: AvailabilityTabV2Props) => {
  const { t, i18n } = useTranslation('app');
  const { control, setValue, trigger, formState, getValues } = useFormContext<EventFormValues>();
  const values = useWatch({ control }) as Partial<EventFormValues>;
  const { alwaysAvailable, reminder } = values;
  const model = getScheduleFormModelFromValues(values);
  const { recurring, allDay, noEndDate, over24, repeatUnit, startTime, endTime } = model;
  const isWeekly = recurring && repeatUnit === 'week';
  const isOver24Available = getIsOver24Available(over24, iteration);
  const opensAtMidnight = allDay || startTime === DEFAULT_START_TIME;
  const isNextDay = recurring && !allDay && !over24 && endTime <= startTime;
  const scheduleKey = JSON.stringify(model);

  const weekdayLabels = useMemo(
    () =>
      [0, 1, 2, 3, 4, 5, 6].map((offset) =>
        format(addDays(FIRST_MONDAY, offset), 'EEE', {
          locale: i18n.language === 'fr' ? fr : undefined,
        }),
      ),
    [i18n.language],
  );

  // Keep periodicity as the payload's type, for the Notifications tab's checks, and re-check the fields whose checks
  // read others. A change of type resets the reminder's day, as choosing another periodicity always has.
  useEffect(() => {
    if (alwaysAvailable) return;
    const periodicity = getSchedulePayload(model).periodicity.type;
    if (getValues('periodicity') !== periodicity) {
      setValue('periodicity', periodicity);
      if (getValues('reminder')) {
        setValue('reminder.activityIncomplete', DEFAULT_ACTIVITY_INCOMPLETE_VALUE, {
          shouldDirty: true,
        });
      }
    }
    trigger([...CROSS_CHECKED_FIELDS]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scheduleKey, alwaysAvailable]);

  useEffect(() => {
    if (opensAtMidnight) setValue('accessBeforeSchedule', false);
  }, [opensAtMidnight, setValue]);

  const handleAvailabilityCustomChange = (event: SelectEvent) => {
    const { defaultValues } = formState;

    if (event.target.value) {
      setValue('periodicity', Periodicity.Always);
      if (reminder) {
        setValue('reminder.activityIncomplete', DEFAULT_ACTIVITY_INCOMPLETE_VALUE, {
          shouldDirty: true,
        });
      }

      return;
    }

    setValue('periodicity', getSchedulePayload(model).periodicity.type);
    setValue('accessBeforeSchedule', defaultValues?.accessBeforeSchedule ?? false);
    setValue('oneTimeCompletion', defaultValues?.oneTimeCompletion ?? false);
  };

  const handleSetRecurrence = (value: string | number) => {
    setValue('recurring', value === Recurrence.Recurring, { shouldDirty: true });
  };

  const handleRepeatUnitChange = (event: SelectEvent) => {
    // Monthly repeats every month: the backend takes no interval for it.
    if ((event.target.value as ScheduleRepeatUnit) === 'month') {
      setValue('repeatEvery', 1, { shouldDirty: true });
    }
  };

  const onCloseStartDateCallback = () => {
    const { startDate, endDate } = getValues();
    if (!(startDate instanceof Date) || !(endDate instanceof Date)) return;
    if (endDate < startDate) setValue('endDate', startDate, { shouldDirty: true });
  };

  const startTimePicker = (
    <TimePicker
      name="startTime"
      control={control}
      label={t('scheduleStartTime')}
      data-testid={`${dataTestid}-start-time`}
      defaultTime={DEFAULT_START_TIME}
    />
  );
  const endTimePicker = (
    <TimePicker
      name="endTime"
      control={control}
      label={t('scheduleEndTime')}
      data-testid={`${dataTestid}-end-time`}
      defaultTime={DEFAULT_END_TIME}
    />
  );

  const periodSection = (
    <StyledSection data-testid={`${dataTestid}-period`}>
      <StyledSectionTitle>
        {t(recurring ? 'scheduleAvailabilityPeriod' : 'scheduleAvailability')}
      </StyledSectionTitle>
      {!recurring && (
        <Switch
          name="allDay"
          control={control}
          label={t('scheduleAllDayFirstToLast')}
          data-testid={`${dataTestid}-all-day`}
        />
      )}
      <StyledSubtitle>{t('scheduleStarts')}</StyledSubtitle>
      <StyledRow>
        <DatePicker
          name="startDate"
          control={control}
          label={t('startDate')}
          onCloseCallback={onCloseStartDateCallback}
          data-testid={`${dataTestid}-start-date`}
        />
        {!recurring && !allDay && startTimePicker}
      </StyledRow>
      <StyledSubtitle>{t('scheduleEnds')}</StyledSubtitle>
      {recurring && (
        <Switch
          name="noEndDate"
          control={control}
          label={t('scheduleNoEndDate')}
          data-testid={`${dataTestid}-no-end-date`}
        />
      )}
      {(!recurring || !noEndDate) && (
        <StyledRow>
          <DatePicker
            name="endDate"
            control={control}
            minDate={values.startDate as Date}
            label={t('endDate')}
            data-testid={`${dataTestid}-end-date`}
          />
          {!recurring && !allDay && endTimePicker}
        </StyledRow>
      )}
      <StyledHelper>{t(getPeriodHelperKey(model))}</StyledHelper>
    </StyledSection>
  );

  const windowSection = (
    <StyledSection data-testid={`${dataTestid}-window`}>
      <StyledSectionTitle>{t('scheduleAvailabilityWindow')}</StyledSectionTitle>
      <Switch
        name="allDay"
        control={control}
        label={t(over24 ? 'scheduleAllDayFirstToLast' : 'scheduleAllDay')}
        data-testid={`${dataTestid}-all-day`}
      />
      {!allDay && (
        <>
          <StyledSubtitle>{t('scheduleWindowStarts')}</StyledSubtitle>
          <StyledRow>{startTimePicker}</StyledRow>
        </>
      )}
      {(isOver24Available || !allDay) && <StyledSubtitle>{t('scheduleWindowEnds')}</StyledSubtitle>}
      {isOver24Available && (
        <Switch
          name="over24"
          control={control}
          label={t('scheduleOver24')}
          data-testid={`${dataTestid}-over-24`}
        />
      )}
      {(over24 || !allDay) && (
        <StyledRow>
          {over24 && (
            <InputController
              name="daysAfter"
              control={control}
              type="number"
              label={t('scheduleDaysAfterStart')}
              inputProps={{ min: 1, max: getMaxDaysAfter(allDay) }}
              data-testid={`${dataTestid}-days-after`}
            />
          )}
          {!allDay && endTimePicker}
        </StyledRow>
      )}
      {isNextDay && (
        <StyledTitleSmall data-testid={`${dataTestid}-next-day`}>{t('nextDay')}</StyledTitleSmall>
      )}
      <StyledHelper>{t(getWindowHelperKey(model, iteration))}</StyledHelper>
    </StyledSection>
  );

  const repeatSection = (
    <StyledSection data-testid={`${dataTestid}-repeat`}>
      <StyledSectionTitle>{t('scheduleRepeatWindow')}</StyledSectionTitle>
      <StyledRow>
        <InputController
          name="repeatEvery"
          control={control}
          type="number"
          label={t('scheduleRepeatEvery')}
          inputProps={{ min: 1, max: SCHEDULE_MAX_INTERVAL }}
          disabled={repeatUnit === 'month'}
          data-testid={`${dataTestid}-repeat-every`}
        />
        <SelectController
          name="repeatUnit"
          control={control}
          options={repeatUnitOptions}
          label={t('scheduleUnit')}
          customChange={handleRepeatUnitChange}
          data-testid={`${dataTestid}-repeat-unit`}
        />
      </StyledRow>
      {repeatUnit === 'month' && <StyledHelper>{t('scheduleMonthlyHelper')}</StyledHelper>}
      {isWeekly && (
        <>
          <StyledSubtitle>{t('scheduleWindowStartsOn')}</StyledSubtitle>
          <Controller
            name="weekdays"
            control={control}
            render={({ field: { value, onChange }, fieldState: { error } }) => (
              <>
                <MuiToggleButtonGroup
                  fullWidth
                  value={value ?? []}
                  onChange={(_, days: number[]) => onChange([...days].sort((a, b) => a - b))}
                  aria-label={t('scheduleWindowStartsOn')}
                  data-testid={`${dataTestid}-weekdays`}
                >
                  {weekdayLabels.map((label, index) => (
                    <ToggleButton
                      key={label}
                      value={index + 1}
                      data-testid={`${dataTestid}-weekday-${index + 1}`}
                    >
                      {label}
                    </ToggleButton>
                  ))}
                </MuiToggleButtonGroup>
                {error && <FormHelperText error>{error.message}</FormHelperText>}
              </>
            )}
          />
          {model.weekdays.length > 0 && (!over24 || Number.isFinite(model.daysAfter)) && (
            <StyledBodyLarge data-testid={`${dataTestid}-weekly-summary`}>
              {getWeeklySummary(model, weekdayLabels)}
            </StyledBodyLarge>
          )}
        </>
      )}
    </StyledSection>
  );

  return (
    <>
      <SelectController
        name="alwaysAvailable"
        fullWidth
        options={getAvailabilityOptions(hasAlwaysAvailableOption)}
        control={control}
        customChange={handleAvailabilityCustomChange}
        data-testid={`${dataTestid}-always-available`}
      />
      {Object.keys(removeWarnings ?? {}).length !== 0 && (
        <StyledBodyMedium sx={{ marginLeft: theme.spacing(1.6) }} color={variables.palette.primary}>
          {removeWarnings?.showRemoveAlwaysAvailable && t('scheduledAccessWarning')}
          {removeWarnings?.showRemoveAllScheduled && t('alwaysAvailableWarning')}
        </StyledBodyMedium>
      )}
      {alwaysAvailable ? (
        <StyledWrapper>
          <CheckboxController
            name="oneTimeCompletion"
            control={control}
            label={<StyledBodyMedium>{t('oneTimeCompletion')}</StyledBodyMedium>}
            data-testid={`${dataTestid}-one-time-completion`}
          />
        </StyledWrapper>
      ) : (
        <>
          <StyledWrapper>
            <StyledButtonsTitle>{t('scheduleThisEventIs')}</StyledButtonsTitle>
            <ToggleButtonGroup
              toggleButtons={recurrenceButtons}
              activeButton={recurring ? Recurrence.Recurring : Recurrence.NotRecurring}
              setActiveButton={handleSetRecurrence}
              data-testid={`${dataTestid}-recurring`}
            />
          </StyledWrapper>
          {periodSection}
          {recurring && windowSection}
          {recurring && repeatSection}
          <StyledWrapper isCheckboxDisabled={opensAtMidnight}>
            <CheckboxController
              name="accessBeforeSchedule"
              control={control}
              label={<StyledBodyMedium>{t('scheduleAllowAccessBeforeStart')}</StyledBodyMedium>}
              data-testid={`${dataTestid}-access-before-schedule`}
            />
          </StyledWrapper>
          <StyledSection data-testid={`${dataTestid}-submission-limit-section`}>
            <StyledSubtitle>{t('scheduleSubmissionLimitLead')}</StyledSubtitle>
            <SelectController
              name="submissionLimit"
              control={control}
              fullWidth
              options={getSubmissionLimitOptions()}
              label={t('scheduleSubmissionLimit')}
              data-testid={`${dataTestid}-submission-limit`}
            />
          </StyledSection>
        </>
      )}
    </>
  );
};
