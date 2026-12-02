import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axios from 'axios';

import { page } from 'resources';
import { renderWithProviders } from 'shared/utils/renderWithProviders';

import { CopyActivityModal } from './CopyActivityModal';

const dataTestid = 'copy-activity-modal';
const ownerId = 'owner-id';

const getApplet = (id: string) => ({
  id,
  displayName: `Applet ${id}`,
  image: '',
  role: 'editor',
  type: 'applet',
});

describe('CopyActivityModal', () => {
  test('allows picking one applet before copying', async () => {
    vi.mocked(axios.get).mockResolvedValueOnce({
      data: { result: [getApplet('current'), getApplet('one'), getApplet('two')], count: 3 },
    });
    vi.mocked(axios.get).mockResolvedValueOnce({
      data: { result: { current: ['owner'], one: ['editor'], two: ['editor'] } },
    });

    renderWithProviders(
      <CopyActivityModal
        isOpen
        activityName="Activity 1"
        onClose={vi.fn()}
        onSubmit={vi.fn()}
        data-testid={dataTestid}
      />,
      {
        route: '/builder/current/activities',
        routePath: page.builderAppletActivities,
        preloadedState: { workspaces: { currentWorkspace: { data: { ownerId } } } },
      },
    );

    expect(screen.getByText('Choose where to copy “Activity 1”')).toBeInTheDocument();

    // The current applet is not listed
    await waitFor(() => expect(screen.getByText('Applet one')).toBeInTheDocument());
    expect(screen.queryByText('Applet current')).not.toBeInTheDocument();

    const copyButton = screen.getByRole('button', { name: 'Copy' });
    expect(copyButton).toBeDisabled();

    const [first, second] = screen.getAllByRole('radio');
    await userEvent.click(first);

    expect(copyButton).toBeEnabled();
    expect(first).toBeChecked();

    // Picking another applet moves the pick
    await userEvent.click(screen.getByText('Applet two'));

    expect(second).toBeChecked();
    expect(first).not.toBeChecked();
    expect(copyButton).toBeEnabled();
  });

  test.each`
    count | isShown
    ${1}  | ${false}
    ${2}  | ${true}
  `('shows the workspace select with $count workspace(s): $isShown', ({ count, isShown }) => {
    vi.mocked(axios.get).mockResolvedValueOnce({ data: { result: [], count: 0 } });
    vi.mocked(axios.get).mockResolvedValueOnce({ data: { result: {} } });
    const result = [
      { ownerId, workspaceName: 'Mine' },
      { ownerId: 'other-id', workspaceName: 'Other' },
    ].slice(0, count);

    renderWithProviders(
      <CopyActivityModal
        isOpen
        activityName="Activity 1"
        onClose={vi.fn()}
        onSubmit={vi.fn()}
        data-testid={dataTestid}
      />,
      {
        route: '/builder/current/activities',
        routePath: page.builderAppletActivities,
        preloadedState: {
          workspaces: { currentWorkspace: { data: { ownerId } }, workspaces: { data: { result } } },
        },
      },
    );

    expect(!!screen.queryByTestId(`${dataTestid}-workspace`)).toBe(isShown);
  });

  test('shows an error when applets fail to load', async () => {
    vi.mocked(axios.get).mockRejectedValueOnce(new Error('Load failed'));

    renderWithProviders(
      <CopyActivityModal
        isOpen
        activityName="Activity 1"
        onClose={vi.fn()}
        onSubmit={vi.fn()}
        data-testid={dataTestid}
      />,
      {
        route: '/builder/current/activities',
        routePath: page.builderAppletActivities,
        preloadedState: { workspaces: { currentWorkspace: { data: { ownerId } } } },
      },
    );

    expect(await screen.findByText('Load failed')).toBeInTheDocument();
    expect(
      screen.queryByText('There are no other applets you can copy this activity to.'),
    ).not.toBeInTheDocument();
  });

  test('loads applets from the chosen workspace', async () => {
    vi.mocked(axios.get).mockResolvedValue({ data: { result: [], count: 0 } });

    renderWithProviders(
      <CopyActivityModal
        isOpen
        activityName="Activity 1"
        onClose={vi.fn()}
        onSubmit={vi.fn()}
        data-testid={dataTestid}
      />,
      {
        route: '/builder/current/activities',
        routePath: page.builderAppletActivities,
        preloadedState: {
          workspaces: {
            currentWorkspace: { data: { ownerId } },
            workspaces: {
              data: {
                result: [
                  { ownerId, workspaceName: 'Mine' },
                  { ownerId: 'other-id', workspaceName: 'Other' },
                ],
              },
            },
          },
        },
      },
    );

    fireEvent.mouseDown(screen.getByRole('combobox'));
    fireEvent.click(await screen.findByText('Other (Shared workspace)'));

    await waitFor(() =>
      expect(axios.get).toHaveBeenCalledWith('/workspaces/other-id/applets', expect.anything()),
    );
  });
});
