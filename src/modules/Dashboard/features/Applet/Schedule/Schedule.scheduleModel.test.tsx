// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-nocheck
// The schedule CSV export's weekdays, interval and lengthDays columns: written only when an event needs them.
import { ReactNode } from 'react';
import { renderHook } from '@testing-library/react';
import { Provider } from 'react-redux';

import { initialStateData } from 'shared/state';
import { setupStore } from 'redux/store';
import { mockedAppletData } from 'shared/mock';
import * as reduxHooks from 'redux/store/hooks';

import { defaultExportHeader } from './Legend/Legend.const';
import { usePreparedEvents } from './Schedule.hooks';
import { needsScheduleModelColumns, SCHEDULE_MODEL_COLUMNS } from './ScheduleModelColumns.utils';

const activity = (id: string, name: string) => ({
  ...mockedAppletData.activities?.[0],
  id,
  name,
  isHidden: false,
  createdAt: '2026-01-01T00:00:00',
});
const appletData = {
  ...mockedAppletData,
  activities: [activity('a1', 'Weekly'), activity('a2', 'Every 3 days'), activity('a3', 'Always')],
  activityFlows: [],
};
const event = (id: string, activityId: string, fields) => ({
  id,
  activityId,
  flowId: null,
  respondentId: null,
  oneTimeCompletion: false,
  accessBeforeSchedule: false,
  timerType: 'NOT_SET',
  timer: null,
  notification: null,
  ...fields,
});
const events = [
  // A legacy row from an older backend: no weekdays, interval or lengthDays.
  event('e1', 'a1', {
    periodicity: {
      type: 'WEEKLY',
      selectedDate: '2026-12-20',
      startDate: '2026-12-20',
      endDate: null,
    },
    startTime: '22:00:00',
    endTime: '06:00:00',
  }),
  event('e2', 'a2', {
    periodicity: {
      type: 'DAILY',
      selectedDate: null,
      startDate: '2026-12-16',
      endDate: '2026-12-31',
      weekdays: null,
      interval: 3,
    },
    startTime: '07:30:00',
    endTime: '08:00:00',
    lengthDays: 2,
  }),
  event('e3', 'a3', {
    periodicity: { type: 'ALWAYS', selectedDate: null, startDate: null, endDate: null },
    startTime: '00:00:00',
    endTime: '23:59:00',
    oneTimeCompletion: true,
    lengthDays: null,
  }),
];

const exportRows = (storedEvents) => {
  const store = setupStore({
    applets: {
      events: {
        ...initialStateData,
        data: { result: storedEvents, count: storedEvents.length },
      },
    },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <Provider store={store}>{children}</Provider>
  );

  return renderHook(() => usePreparedEvents(appletData), { wrapper }).result.current
    .scheduleExportCsv;
};
const [weekly, everyThreeDays, always] = events;
// The same weekly row as the backend serves it once its backfill has run.
const backfilledWeekly = {
  ...weekly,
  periodicity: { ...weekly.periodicity, weekdays: [7], interval: 1 },
  lengthDays: 1,
};

describe('schedule CSV export', () => {
  beforeEach(() => {
    vi.spyOn(reduxHooks, 'useAppDispatch').mockReturnValue(vi.fn(() => Promise.resolve()));
  });

  test('schedules the original columns can describe export as before, backfilled or not', () => {
    const rows = exportRows([weekly, always]);
    expect(rows).toHaveLength(2);
    rows.forEach((row) => expect(Object.keys(row)).toEqual(defaultExportHeader));
    expect(exportRows([backfilledWeekly, always])).toEqual(rows);
  });

  test('one event that needs them adds weekdays, interval and lengthDays to every row', () => {
    const rows = exportRows([weekly, everyThreeDays, always]);
    rows.forEach((row) =>
      expect(Object.keys(row)).toEqual([...defaultExportHeader, ...SCHEDULE_MODEL_COLUMNS]),
    );
    expect(
      rows.map(({ activityName, weekdays, interval, lengthDays }) => [
        activityName,
        weekdays,
        interval,
        lengthDays,
      ]),
    ).toEqual([
      ['Weekly', 'Sun', '1', '1'],
      ['Every 3 days', '-', '3', '2'],
      ['Always', '-', '-', '-'],
    ]);
  });

  const day = { selectedDate: '2026-12-17', startTime: '09:00:00', endTime: '17:00:00' };
  test.each`
    description                    | isNeeded | event
    ${'daily'}                     | ${false} | ${{ periodicityType: 'DAILY', interval: 1, lengthDays: 0 }}
    ${'overnight'}                 | ${false} | ${{ periodicityType: 'DAILY', startTime: '22:00:00', endTime: '06:00:00', lengthDays: 1 }}
    ${'weekly on its own weekday'} | ${false} | ${{ periodicityType: 'WEEKLY', weekdays: [4], interval: 1, lengthDays: 0 }}
    ${'weekdays'}                  | ${false} | ${{ periodicityType: 'WEEKDAYS', weekdays: [1, 2, 3, 4, 5], interval: 1, lengthDays: 0 }}
    ${'always available'}          | ${false} | ${{ periodicityType: 'ALWAYS', interval: 1, lengthDays: null }}
    ${'every 2 days'}              | ${true}  | ${{ periodicityType: 'DAILY', interval: 2, lengthDays: 0 }}
    ${'several weekdays'}          | ${true}  | ${{ periodicityType: 'WEEKLY', weekdays: [1, 4], interval: 1, lengthDays: 0 }}
    ${'another weekday'}           | ${true}  | ${{ periodicityType: 'WEEKLY', weekdays: [1], interval: 1, lengthDays: 0 }}
    ${'exactly 24 hours'}          | ${true}  | ${{ periodicityType: 'DAILY', startTime: '00:00:00', endTime: '00:00:00', lengthDays: 1 }}
    ${'2 days'}                    | ${true}  | ${{ periodicityType: 'ONCE', lengthDays: 2 }}
  `('$description: the columns are needed: $isNeeded', ({ event: fields, isNeeded }) => {
    expect(needsScheduleModelColumns({ ...day, ...fields })).toBe(isNeeded);
  });
});
