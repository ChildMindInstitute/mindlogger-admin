export const DEFAULT_REMINDER_TIME = '10:00';
export const DEFAULT_TIMER_DURATION = '01:00';
export const DEFAULT_IDLE_TIME = '00:01';
export const SECONDS_TO_MILLISECONDS_MULTIPLIER = 1000;
export const DEFAULT_ACTIVITY_INCOMPLETE_VALUE = 0;
export const ONCE_ACTIVITY_INCOMPLETE_LIMITATION = 2;
export const YEARS_TO_ADD_IF_NO_END_DATE = 10;

/**
 * Which schedule form enableScheduleModel shows (M2-11276). Iteration 3 is a subset of Iteration 4: the same form
 * without the "Greater than 24-hour window" control, so a window is at most 24 hours. Picking one is this constant.
 */
export const SCHEDULE_FORM_ITERATION: 3 | 4 = 4;
/** The longest window, in days after the day it opens: the backend's MAX_LENGTH_DAYS. */
export const SCHEDULE_MAX_LENGTH_DAYS = 30;
/** The largest "repeat every": the backend's MAX_INTERVAL. */
export const SCHEDULE_MAX_INTERVAL = 32767;
