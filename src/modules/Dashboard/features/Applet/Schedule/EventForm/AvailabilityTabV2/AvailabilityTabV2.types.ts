import { AvailabilityTabProps } from '../AvailabilityTab/AvailabilityTab.types';

export type AvailabilityTabV2Props = AvailabilityTabProps & {
  /** Which iteration's form: SCHEDULE_FORM_ITERATION unless a test picks one. */
  iteration?: 3 | 4;
};
