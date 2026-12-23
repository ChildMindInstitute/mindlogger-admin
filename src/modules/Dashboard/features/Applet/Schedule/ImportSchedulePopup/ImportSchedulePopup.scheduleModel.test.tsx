// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-nocheck
// The schedule CSV's weekdays, interval and lengthDays columns (M2-11276): import with and without them.
import { renderWithProviders } from 'shared/utils/renderWithProviders';
import { Periodicity } from 'modules/Dashboard/api';

import { getScheduleTemplateExampleRows } from '../Legend/Legend.const';
import {
  getScheduleModelExportCells,
  getScheduleModelImportFields,
  parseWeekdaysCell,
} from '../ScheduleModelColumns.utils';
import {
  getFieldsToCheck,
  getScheduleModelColumnsErrors,
  getUploadedScheduleErrors,
  prepareImportPayload,
} from './ImportSchedulePopup.utils';

const currentSchedule = [
  {
    activityName: 'Activity 1',
    date: '06 Mar 2024',
    startTime: '10:00',
    endTime: '11:00',
    notificationTime: '-',
    frequency: 'Daily',
    oneTimeCompletion: '-',
  },
];
const appletData = { activities: [{ id: 'activity-1', name: 'Activity 1' }], activityFlows: [] };
const row = (fields = {}) => ({
  activityName: 'Activity 1',
  date: '06 Mar 2024',
  startTime: '22:00',
  endTime: '06:00',
  notificationTime: '-',
  frequency: 'Weekly',
  oneTimeCompletion: '-',
  ...fields,
});
const errorsOf = (rows) => getUploadedScheduleErrors(currentSchedule, rows);
const renderedErrors = (rows) => {
  const { invalidWeekdays, invalidInterval, invalidLengthDays } = errorsOf(rows);

  return [invalidWeekdays.data, invalidInterval.data, invalidLengthDays.data].map((data) =>
    data ? renderWithProviders(<>{data}</>).container.textContent : null,
  );
};

describe('a file without the new columns', () => {
  test('is checked and imported exactly as before: no new errors, no new fields', () => {
    const rows = [row({ frequency: 'Daily' })];
    const errors = errorsOf(rows);
    expect(errors.hasInvalidData).toBe(false);
    expect(Object.keys(errors)).not.toEqual(expect.arrayContaining(['invalidWeekdays']));
    expect(errors).not.toHaveProperty('invalidInterval');
    const [payload] = prepareImportPayload(rows, appletData);
    expect(payload).not.toHaveProperty('lengthDays');
    expect(payload.periodicity).not.toHaveProperty('weekdays');
    expect(payload.periodicity).not.toHaveProperty('interval');
    // Equal times are still refused without lengthDays.
    expect(
      errorsOf([row({ startTime: '09:00', endTime: '09:00' })]).invalidStartEndTime.data,
    ).not.toBeNull();
  });
});

describe('a file with the new columns', () => {
  test('accepts them as known columns and imports their values', () => {
    const rows = [
      row({ weekdays: 'Mon;Thu', interval: '2', lengthDays: '1' }),
      row({ weekdays: '1,4', interval: 2, lengthDays: 1 }),
      row({
        frequency: 'Weekdays',
        weekdays: 'mon; tue; wed; thu; fri',
        interval: '-',
        lengthDays: '',
      }),
      row({
        frequency: 'Daily',
        startTime: '07:30',
        endTime: '08:00',
        weekdays: '-',
        interval: '3',
        lengthDays: '2',
      }),
      row({
        frequency: 'Always',
        startTime: '-',
        endTime: '-',
        oneTimeCompletion: 'TRUE',
        weekdays: '-',
        interval: '-',
        lengthDays: '-',
      }),
    ];
    const errors = errorsOf(rows);
    expect([errors.hasInvalidData, errors.invalidColumns.data]).toEqual([false, null]);
    expect([
      errors.invalidWeekdays.data,
      errors.invalidInterval.data,
      errors.invalidLengthDays.data,
    ]).toEqual([null, null, null]);

    const payload = prepareImportPayload(rows, appletData);
    expect([payload[0].periodicity, payload[0].lengthDays]).toEqual([
      expect.objectContaining({
        type: 'WEEKLY',
        startDate: '2024-03-06',
        // The first Monday or Thursday from the start date, a Wednesday.
        selectedDate: '2024-03-07',
        weekdays: [1, 4],
        interval: 2,
      }),
      1,
    ]);
    expect([
      payload[1].periodicity.weekdays,
      payload[1].periodicity.interval,
      payload[1].lengthDays,
    ]).toEqual([[1, 4], 2, 1]);
    // Empty cells are left for the backend to derive.
    expect(payload[2].periodicity.weekdays).toEqual([1, 2, 3, 4, 5]);
    expect(payload[2].periodicity).not.toHaveProperty('interval');
    expect(payload[2]).not.toHaveProperty('lengthDays');
    expect([payload[3].periodicity.interval, payload[3].lengthDays]).toEqual([3, 2]);
    expect(payload[4]).not.toHaveProperty('lengthDays');
    expect(payload[4].periodicity).toEqual(expect.objectContaining({ type: 'ALWAYS' }));
  });

  test('all day, 00:00 to 00:00 with lengthDays 1, is a window and takes any notification time', () => {
    const errors = errorsOf([
      row({
        frequency: 'Daily',
        startTime: '00:00',
        endTime: '00:00',
        notificationTime: '23:30',
        lengthDays: '1',
      }),
    ]);
    expect(errors.hasInvalidData).toBe(false);
    // Without lengthDays a notification outside the times is still refused.
    expect(
      errorsOf([
        row({
          frequency: 'Daily',
          startTime: '09:00',
          endTime: '17:00',
          notificationTime: '18:00',
        }),
      ]).invalidNotificationTime.data,
    ).not.toBeNull();
  });

  test.each`
    fields                                                                    | invalid
    ${{ weekdays: 'Mon;Xyz' }}                                                | ${[true, false, false]}
    ${{ weekdays: '8' }}                                                      | ${[true, false, false]}
    ${{ frequency: 'Daily', weekdays: 'Mon' }}                                | ${[true, false, false]}
    ${{ frequency: 'Weekdays', weekdays: 'Mon;Thu' }}                         | ${[true, false, false]}
    ${{ interval: '0' }}                                                      | ${[false, true, false]}
    ${{ interval: '32768' }}                                                  | ${[false, true, false]}
    ${{ interval: 'two' }}                                                    | ${[false, true, false]}
    ${{ frequency: 'Monthly', interval: '2' }}                                | ${[false, true, false]}
    ${{ lengthDays: '31' }}                                                   | ${[false, false, true]}
    ${{ lengthDays: '-1' }}                                                   | ${[false, false, true]}
    ${{ lengthDays: '0' }}                                                    | ${[false, false, true]}
    ${{ frequency: 'Always', startTime: '-', endTime: '-', lengthDays: '1' }} | ${[false, false, true]}
  `('refuses $fields', ({ fields, invalid }) => {
    const errors = errorsOf([row(fields)]);
    expect(errors.hasInvalidData).toBe(true);
    expect([
      !!errors.invalidWeekdays.data,
      !!errors.invalidInterval.data,
      !!errors.invalidLengthDays.data,
    ]).toEqual(invalid);
  });

  test('says what each cell takes', () => {
    expect(renderedErrors([row({ weekdays: 'x', interval: '0', lengthDays: '31' })])).toEqual([
      'Weekdays. Valid data format: days separated by ; as Mon;Thu or ISO numbers 1;4 (1 = Monday, 7 = Sunday) for Weekly, Mon;Tue;Wed;Thu;Fri for Weekdays, or -.',
      'Interval. Valid data format: a whole number from 1 to 32767 (more than 1 only for Daily and Weekly), or -.',
      'Length Days. Valid data format: a whole number from 0 to 30 (0 only when Activity End Time is after Activity Start Time) for Scheduled activity, - for Always available activity.',
    ]);
  });

  test('the unknown-columns error lists the new columns with the flag on', () => {
    const rows = [row({ weekday: 'Mon' })];
    const text = (isScheduleModel) =>
      renderWithProviders(
        <>
          {getUploadedScheduleErrors(currentSchedule, rows, isScheduleModel).invalidColumns.data}
        </>,
      ).container.textContent;
    expect(text(false)).toBe(
      'Unknown columns: weekday. Valid columns: activityName, date, startTime, endTime, notificationTime, frequency, oneTimeCompletion.',
    );
    expect(text(true)).toBe(
      'Unknown columns: weekday. Valid columns: activityName, date, startTime, endTime, notificationTime, frequency, oneTimeCompletion, weekdays, interval, lengthDays.',
    );
  });
});

test('the unknown-columns error lists the new columns when the file has one of them', () => {
  const text = (fields) =>
    renderWithProviders(<>{errorsOf([row(fields)]).invalidColumns.data}</>).container.textContent;
  const original =
    'activityName, date, startTime, endTime, notificationTime, frequency, oneTimeCompletion';
  expect(text({ weekday: 'Mon' })).toBe(`Unknown columns: weekday. Valid columns: ${original}.`);
  expect(text({ weekday: 'Mon', interval: '2' })).toBe(
    `Unknown columns: weekday. Valid columns: ${original}, weekdays, interval, lengthDays.`,
  );
});

describe('export and import agree', () => {
  test('the cells exported for each stored event import as the backend’s values', () => {
    const events = [
      {
        periodicityType: Periodicity.Weekly,
        selectedDate: '2026-12-20',
        startTime: '22:00:00',
        endTime: '06:00:00',
      },
      {
        periodicityType: Periodicity.Weekdays,
        selectedDate: null,
        startTime: '09:00:00',
        endTime: '17:00:00',
      },
      {
        periodicityType: Periodicity.Weekly,
        selectedDate: '2026-12-17',
        startTime: '07:30:00',
        endTime: '08:00:00',
        weekdays: [4, 1],
        interval: 2,
        lengthDays: 2,
      },
      {
        periodicityType: Periodicity.Once,
        selectedDate: '2026-12-16',
        startTime: '00:00:00',
        endTime: '00:00:00',
        lengthDays: 3,
      },
    ].map((event) => ({ startDate: null, endDate: null, ...event }));
    expect(events.map(getScheduleModelExportCells)).toEqual([
      { weekdays: 'Sun', interval: '1', lengthDays: '1' },
      { weekdays: 'Mon;Tue;Wed;Thu;Fri', interval: '1', lengthDays: '0' },
      { weekdays: 'Mon;Thu', interval: '2', lengthDays: '2' },
      { weekdays: '-', interval: '1', lengthDays: '3' },
    ]);
    expect(getScheduleModelExportCells({ periodicityType: Periodicity.Always })).toEqual({
      weekdays: '-',
      interval: '-',
      lengthDays: '-',
    });
    expect(getScheduleModelImportFields(getScheduleModelExportCells(events[2]))).toEqual({
      periodicity: { weekdays: [1, 4], interval: 2 },
      lengthDays: 2,
    });
    expect(parseWeekdaysCell('Sunday;7;sun')).toEqual([7]);
  });

  test('the template’s example rows show the new columns with the flag on, in valid formats', () => {
    expect(getScheduleTemplateExampleRows().every((example) => !('weekdays' in example))).toBe(
      true,
    );
    const examples = getScheduleTemplateExampleRows(true);
    expect(
      examples.map(({ weekdays, interval, lengthDays }) => [weekdays, interval, lengthDays]),
    ).toEqual([
      ['-', '1', '0'],
      ['Mon;Thu', '2', '1'],
      ['-', '-', '-'],
    ]);
    expect(getScheduleModelColumnsErrors(examples).hasInvalidData).toBe(false);
    expect(getFieldsToCheck(examples, true).hasInvalidData).toBe(false);
  });
});
