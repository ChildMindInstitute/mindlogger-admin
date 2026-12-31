import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FormProvider, useForm } from 'react-hook-form';

import { renderWithProviders } from 'shared/utils/renderWithProviders';
import { useFeatureFlags } from 'shared/hooks/useFeatureFlags';
import { NotificationType, Periodicity } from 'modules/Dashboard/api';

import { NotificationsTab } from './NotificationsTab';

const dataTestid = 'notifications-tab';
const mockUseFeatureFlags = useFeatureFlags as vi.Mock;

const FormWrapper = ({ defaultValues }: { defaultValues?: Record<string, unknown> }) => {
  const methods = useForm({
    mode: 'onChange',
    defaultValues,
  });

  return (
    <FormProvider {...methods}>
      <NotificationsTab data-testid={dataTestid} />
    </FormProvider>
  );
};

describe('NotificationsTab component', () => {
  afterAll(() => {
    vi.clearAllMocks();
  });

  test('shows helper text for notifications and reminders', () => {
    mockUseFeatureFlags.mockReturnValue({ featureFlags: { enableReminders: true } });
    renderWithProviders(<FormWrapper />);

    expect(screen.getByText(/Any number of push notifications can be sent/)).toBeInTheDocument();
    expect(screen.getByText(/only one reminder may be sent/)).toBeInTheDocument();
  });

  test('hides notifications helper text for always available events', () => {
    mockUseFeatureFlags.mockReturnValue({ featureFlags: { enableReminders: true } });
    renderWithProviders(<FormWrapper defaultValues={{ periodicity: Periodicity.Always }} />);

    expect(
      screen.queryByText(/Any number of push notifications can be sent/),
    ).not.toBeInTheDocument();
    expect(screen.getByText(/only one reminder may be sent/)).toBeInTheDocument();
  });

  test('render NotificationsTab component, test Notification', async () => {
    renderWithProviders(<FormWrapper />);

    expect(screen.getByText('Send Notifications')).toBeInTheDocument();
    const addNotification = screen.getByTestId(`${dataTestid}-add-notification`);
    expect(addNotification).toBeInTheDocument();
    expect(addNotification).toHaveTextContent('Add Notification');

    await userEvent.click(addNotification);

    const notification = screen.getByTestId(`${dataTestid}-notification-0`);
    expect(notification).toBeInTheDocument();
    expect(within(notification).getByText('Notification 1')).toBeInTheDocument();

    const removeButton = screen.getByTestId(`${dataTestid}-notification-0-remove`);
    expect(removeButton).toBeInTheDocument();

    const notificationType = screen.getByTestId(`${dataTestid}-notification-0-type`);
    expect(notificationType).toBeInTheDocument();

    const fixedType = within(notificationType).getByTestId(`${dataTestid}-notification-0-type-0`);
    expect(fixedType).toBeInTheDocument();
    expect(fixedType).toHaveValue(NotificationType.Fixed);
    expect(fixedType).toHaveTextContent('Fixed');
    expect(fixedType).toHaveAttribute('aria-pressed', 'true');
    expect(
      document.querySelector(`[data-testid="${dataTestid}-notification-0-type-0"] .svg-check`),
    ).toBeTruthy();

    const randomType = within(notificationType).getByTestId(`${dataTestid}-notification-0-type-1`);
    expect(randomType).toBeInTheDocument();
    expect(randomType).toHaveValue(NotificationType.Random);
    expect(randomType).toHaveTextContent('Random');
    expect(randomType).toHaveAttribute('aria-pressed', 'false');
    expect(
      document.querySelector(`[data-testid="${dataTestid}-notification-0-type-1"] .svg-check`),
    ).toBeFalsy();

    await userEvent.click(randomType);

    expect(fixedType).toHaveAttribute('aria-pressed', 'false');
    expect(
      document.querySelector(`[data-testid="${dataTestid}-notification-0-type-0"] .svg-check`),
    ).toBeFalsy();
    expect(randomType).toHaveAttribute('aria-pressed', 'true');
    expect(
      document.querySelector(`[data-testid="${dataTestid}-notification-0-type-1"] .svg-check`),
    ).toBeTruthy();

    await userEvent.click(removeButton);

    expect(screen.queryByTestId(`${dataTestid}-notification-0`)).not.toBeInTheDocument();
  });

  test('render NotificationsTab component, test Reminder', async () => {
    mockUseFeatureFlags.mockReturnValue({ featureFlags: { enableReminders: true } });
    renderWithProviders(<FormWrapper />);

    expect(screen.getByText('Send Reminder')).toBeInTheDocument();
    const addReminder = screen.getByTestId(`${dataTestid}-add-reminder`);
    expect(addReminder).toBeInTheDocument();
    expect(addReminder).toHaveTextContent('Add Reminder');

    await userEvent.click(addReminder);

    expect(screen.queryByTestId(`${dataTestid}-add-reminder`)).not.toBeInTheDocument();

    const reminder = screen.getByTestId(`${dataTestid}-reminder`);
    expect(reminder).toBeInTheDocument();
    expect(within(reminder).getByText('Reminder')).toBeInTheDocument();

    const removeButton = screen.getByTestId(`${dataTestid}-reminder-remove`);
    expect(removeButton).toBeInTheDocument();

    await userEvent.click(removeButton);

    expect(screen.queryByTestId(`${dataTestid}-reminder`)).not.toBeInTheDocument();
  });

  test('hides the reminder section when enableReminders is off', () => {
    mockUseFeatureFlags.mockReturnValue({ featureFlags: { enableReminders: false } });
    renderWithProviders(<FormWrapper />);

    expect(screen.queryByText('Send Reminder')).not.toBeInTheDocument();
    expect(screen.queryByTestId(`${dataTestid}-add-reminder`)).not.toBeInTheDocument();
  });

  test('keeps an existing reminder editable when enableReminders is off', async () => {
    mockUseFeatureFlags.mockReturnValue({ featureFlags: { enableReminders: false } });
    renderWithProviders(
      <FormWrapper
        defaultValues={{ reminder: { activityIncomplete: 0, reminderTime: '08:00' } }}
      />,
    );

    expect(screen.getByTestId(`${dataTestid}-reminder`)).toBeInTheDocument();

    await userEvent.click(screen.getByTestId(`${dataTestid}-reminder-remove`));

    expect(screen.queryByTestId(`${dataTestid}-reminder`)).not.toBeInTheDocument();
    expect(screen.queryByTestId(`${dataTestid}-add-reminder`)).not.toBeInTheDocument();
  });
});
