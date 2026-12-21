import i18n from 'i18n';

import { SubmissionLimit } from './AvailabilityTabV2.const';

const { t } = i18n;

/**
 * The submission limit while a window is open. Only once per window is offered: the apps allow one submission per
 * scheduled window today, so unlimited submissions show disabled with a tooltip until a later change brings them
 * (design decision 4, M2-11276). Disabled with a tooltip as a deactivated activity is in the activity list.
 */
export const getSubmissionLimitOptions = () => [
  { value: SubmissionLimit.OncePerWindow, labelKey: 'scheduleOncePerWindow' },
  {
    value: SubmissionLimit.Unlimited,
    labelKey: 'scheduleUnlimited',
    disabled: true,
    tooltip: t('scheduleUnlimitedComingLater'),
  },
];
