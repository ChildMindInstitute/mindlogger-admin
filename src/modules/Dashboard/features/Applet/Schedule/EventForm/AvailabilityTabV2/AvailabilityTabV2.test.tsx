// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-nocheck
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FormProvider, useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';

import { renderWithProviders } from 'shared/utils/renderWithProviders';

import { EventFormSchema } from '../EventForm.schema';
import { getDefaultValues } from '../EventForm.utils';
import { AvailabilityTabV2 } from './AvailabilityTabV2';

const dataTestid = 'availability-tab';
const defaultStartDate = new Date(2026, 11, 16);
/** A new event's values with enableScheduleModel, switched to scheduled access, with `values` over them. */
const scheduled = (values = {}) => ({
  ...getDefaultValues(defaultStartDate, undefined, { storedSchedule: null }),
  alwaysAvailable: false,
  ...values,
});

let formMethods;
const FormWrapper = ({ defaultValues, iteration }) => {
  const methods = useForm({
    mode: 'onChange',
    defaultValues,
    resolver: yupResolver(EventFormSchema({ isScheduleModel: true })),
  });
  formMethods = methods;

  return (
    <FormProvider {...methods}>
      <AvailabilityTabV2 hasAlwaysAvailableOption data-testid={dataTestid} iteration={iteration} />
    </FormProvider>
  );
};
const renderTab = (defaultValues, iteration = 4) =>
  renderWithProviders(<FormWrapper defaultValues={defaultValues} iteration={iteration} />);

const toggle = (name) =>
  userEvent.click(within(screen.getByTestId(`${dataTestid}-${name}`)).getByRole('checkbox'));
const switchInput = (name) =>
  within(screen.getByTestId(`${dataTestid}-${name}`)).getByRole('checkbox');
const chooseUnit = async (label) => {
  await userEvent.click(
    screen.getByTestId(`${dataTestid}-repeat-unit`).querySelector('.MuiSelect-select'),
  );
  await userEvent.click(within(await screen.findByRole('listbox')).getByText(label));
};

describe('AvailabilityTabV2', () => {
  test('a new event opens Always available; scheduled access opens Not recurring and all day', async () => {
    renderTab(getDefaultValues(defaultStartDate, undefined, { storedSchedule: null }));
    expect(screen.getByTestId(`${dataTestid}-always-available`).querySelector('input')).toHaveValue(
      'true',
    );
    expect(screen.getByTestId(`${dataTestid}-one-time-completion`)).toBeInTheDocument();
    expect(screen.queryByText('This event is:')).not.toBeInTheDocument();

    await userEvent.click(
      screen.getByTestId(`${dataTestid}-always-available`).querySelector('.MuiSelect-select'),
    );
    await userEvent.click(within(await screen.findByRole('listbox')).getByText('Scheduled access'));

    expect(screen.getByText('This event is:')).toBeInTheDocument();
    expect(screen.getByTestId(`${dataTestid}-recurring-0`)).toHaveTextContent('Recurring');
    expect(screen.getByTestId(`${dataTestid}-recurring-1`)).toHaveTextContent('Not recurring');
    expect(screen.getByTestId(`${dataTestid}-recurring-1`)).toHaveAttribute('aria-pressed', 'true');
    const period = screen.getByTestId(`${dataTestid}-period`);
    expect(within(period).getByText('Availability')).toBeInTheDocument();
    expect(switchInput('all-day')).toBeChecked();
    expect(screen.getByTestId(`${dataTestid}-start-date`)).toBeInTheDocument();
    expect(screen.getByTestId(`${dataTestid}-end-date`)).toBeInTheDocument();
    expect(screen.queryByTestId(`${dataTestid}-start-time`)).not.toBeInTheDocument();
    expect(screen.queryByTestId(`${dataTestid}-no-end-date`)).not.toBeInTheDocument();
    expect(
      within(period).getByText('Available continuously from the first day through the last day.'),
    ).toBeInTheDocument();
    expect(formMethods.getValues('periodicity')).toBe('ONCE');

    // All day off reveals the times.
    await toggle('all-day');
    expect(screen.getByTestId(`${dataTestid}-start-time`)).toBeInTheDocument();
    expect(screen.getByTestId(`${dataTestid}-end-time`)).toBeInTheDocument();
    expect(
      within(period).getByText('Available continuously from start to end.'),
    ).toBeInTheDocument();
  });

  test('a one-off window that ends before it starts says so', async () => {
    renderTab(scheduled({ allDay: false, startTime: '09:00', endTime: '08:00' }));
    expect(await screen.findByText('Ends must be after Starts.')).toBeInTheDocument();
  });

  test('recurring opens every 1 day, all day, with no end date; the Unit dropdown reads day(s), week(s), month(s)', async () => {
    renderTab(scheduled());
    await userEvent.click(screen.getByTestId(`${dataTestid}-recurring-0`));

    const period = screen.getByTestId(`${dataTestid}-period`);
    expect(within(period).getByText('Availability period')).toBeInTheDocument();
    expect(switchInput('no-end-date')).toBeChecked();
    expect(screen.queryByTestId(`${dataTestid}-end-date`)).not.toBeInTheDocument();
    expect(
      within(period).getByText(
        'Recurring windows are limited to this period: a window still open at the end of the end date closes then.',
      ),
    ).toBeInTheDocument();
    const window = screen.getByTestId(`${dataTestid}-window`);
    expect(within(window).getByText('Availability window')).toBeInTheDocument();
    expect(within(window).getByRole('checkbox', { name: 'All day' })).toBeChecked();
    expect(
      within(window).getByRole('checkbox', { name: 'Greater than 24-hour window' }),
    ).not.toBeChecked();
    expect(screen.getByTestId(`${dataTestid}-repeat-every`).querySelector('input')).toHaveValue(1);
    expect(screen.getByTestId(`${dataTestid}-repeat-unit`).querySelector('input')).toHaveValue(
      'day',
    );
    expect(screen.queryByTestId(`${dataTestid}-weekdays`)).not.toBeInTheDocument();
    expect(formMethods.getValues('periodicity')).toBe('DAILY');

    // Ported from the prototype: the Unit dropdown reads day(s) and week(s) while its values stay day and week.
    await userEvent.click(
      screen.getByTestId(`${dataTestid}-repeat-unit`).querySelector('.MuiSelect-select'),
    );
    const options = within(await screen.findByRole('listbox')).getAllByRole('option');
    expect(
      options.map((option) => [option.getAttribute('data-value'), option.textContent]),
    ).toEqual([
      ['day', 'day(s)'],
      ['week', 'week(s)'],
      ['month', 'month(s)'],
    ]);
  });

  test('weekly asks for a day, then shows each window', async () => {
    renderTab(scheduled({ recurring: true }));
    await chooseUnit('week(s)');

    expect(
      await screen.findByText('Choose at least one day for the window to start on.'),
    ).toBeInTheDocument();
    const days = screen.getAllByTestId(new RegExp(`^${dataTestid}-weekday-\\d$`));
    expect(days.map((day) => day.textContent)).toEqual([
      'Mon',
      'Tue',
      'Wed',
      'Thu',
      'Fri',
      'Sat',
      'Sun',
    ]);

    await userEvent.click(screen.getByTestId(`${dataTestid}-weekday-4`));
    await userEvent.click(screen.getByTestId(`${dataTestid}-weekday-1`));
    expect(screen.getByTestId(`${dataTestid}-weekday-1`)).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId(`${dataTestid}-weekday-2`)).toHaveAttribute('aria-pressed', 'false');
    expect(formMethods.getValues('weekdays')).toEqual([1, 4]);
    await waitFor(() =>
      expect(
        screen.queryByText('Choose at least one day for the window to start on.'),
      ).not.toBeInTheDocument(),
    );
    expect(screen.getByTestId(`${dataTestid}-weekly-summary`)).toHaveTextContent(
      'Mon 00:00–Tue 00:00; Thu 00:00–Fri 00:00',
    );
    expect(formMethods.getValues('periodicity')).toBe('WEEKLY');
  });

  test('over 24 hours asks for Days after start, 1 to 29 when all day', async () => {
    renderTab(scheduled({ recurring: true, repeatUnit: 'week', weekdays: [1, 4] }));
    await toggle('over-24');
    expect(
      screen.getByRole('checkbox', { name: 'All day (start of first day to end of last day)' }),
    ).toBeChecked();
    expect(
      await screen.findByText('Days after start must be a whole number from 1 to 29.'),
    ).toBeInTheDocument();
    expect(screen.queryByTestId(`${dataTestid}-weekly-summary`)).not.toBeInTheDocument();

    await userEvent.type(
      screen.getByTestId(`${dataTestid}-days-after`).querySelector('input'),
      '2',
    );
    await waitFor(() =>
      expect(
        screen.queryByText('Days after start must be a whole number from 1 to 29.'),
      ).not.toBeInTheDocument(),
    );
    expect(screen.getByTestId(`${dataTestid}-weekly-summary`)).toHaveTextContent(
      'Mon 00:00–Thu 00:00; Thu 00:00–Sun 00:00',
    );
    expect(
      screen.getByText('Each selected day starts a window. Overlaps stay available.'),
    ).toBeInTheDocument();
  });

  test('a timed window over 24 hours must end more than 24 hours after it starts', async () => {
    renderTab(
      scheduled({
        recurring: true,
        repeatUnit: 'week',
        weekdays: [1],
        allDay: false,
        startTime: '07:30',
        endTime: '07:00',
        over24: true,
        daysAfter: 1,
      }),
    );
    expect(
      await screen.findByText(/must end more than 24 hours after it starts/),
    ).toBeInTheDocument();
  });

  test('a timed window that ends earlier ends the next day', async () => {
    renderTab(scheduled({ recurring: true, allDay: false, startTime: '22:00', endTime: '06:00' }));
    expect(screen.getByTestId(`${dataTestid}-next-day`)).toHaveTextContent('Next day');
    expect(screen.getByText('An earlier end time is on the next day.')).toBeInTheDocument();
  });

  test('monthly repeats every month', async () => {
    renderTab(scheduled({ recurring: true, repeatEvery: 3 }));
    await chooseUnit('month(s)');
    expect(screen.getByTestId(`${dataTestid}-repeat-every`).querySelector('input')).toBeDisabled();
    expect(formMethods.getValues('repeatEvery')).toBe(1);
    expect(
      screen.getByText(
        'Repeats on the start date’s day of the month; in a shorter month, on its last day.',
      ),
    ).toBeInTheDocument();
    expect(formMethods.getValues('periodicity')).toBe('MONTHLY');
  });

  test('Iteration 3 has no window over 24 hours, unless an event already has one', async () => {
    const { unmount } = renderTab(
      scheduled({ recurring: true, allDay: false, startTime: '09:00', endTime: '17:00' }),
      3,
    );
    expect(screen.queryByTestId(`${dataTestid}-over-24`)).not.toBeInTheDocument();
    expect(
      screen.getByText(
        'Recurring events cannot be longer than 24 hours. An earlier end time is on the next day.',
      ),
    ).toBeInTheDocument();
    unmount();

    renderTab(scheduled({ recurring: true, over24: true, daysAfter: 2 }), 3);
    expect(switchInput('over-24')).toBeChecked();
  });

  test('access before the start is off and disabled for a window that opens at midnight', async () => {
    renderTab(scheduled({ recurring: true, accessBeforeSchedule: true }));
    await waitFor(() => expect(formMethods.getValues('accessBeforeSchedule')).toBe(false));
    expect(
      screen.getByText('Allow access before the window starts (from 00:00 that day)'),
    ).toBeInTheDocument();
  });

  test('the submission limit is once per window; as many times as they want is disabled, coming later', async () => {
    renderTab(scheduled());
    const limit = screen.getByTestId(`${dataTestid}-submission-limit`);
    expect(
      screen.getByText('While the activity is available, the user can submit it:'),
    ).toBeInTheDocument();
    expect(limit.querySelector('input')).toHaveValue('oncePerWindow');
    expect(limit).toHaveTextContent('Once per window');

    await userEvent.click(limit.querySelector('.MuiSelect-select'));
    const listbox = await screen.findByRole('listbox');
    const [once, unlimited] = within(listbox).getAllByRole('option');
    expect(once).toHaveTextContent('Once per window');
    expect(once).not.toHaveAttribute('aria-disabled');
    expect(unlimited).toHaveTextContent('As many times as they want');
    expect(unlimited).toHaveAttribute('aria-disabled', 'true');

    await userEvent.hover(unlimited.parentElement);
    expect(
      await screen.findByText(
        'The apps allow one submission per scheduled window today. Unlimited submissions will come later.',
      ),
    ).toBeInTheDocument();
    // It can't be chosen: the pointer can't reach it, and the value stays once per window.
    await expect(userEvent.click(unlimited)).rejects.toThrow(/pointer-events: none/);
    expect(formMethods.getValues('submissionLimit')).toBe('oncePerWindow');
  });
});
