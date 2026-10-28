import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { trackPublicReport } from '../../api/publicReport';
import { TICKET_MISMATCH_MESSAGE } from './tracking';
import PublicReport from './PublicReport';

vi.mock('../../api/publicReport', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../api/publicReport')>();
  return { ...actual, trackPublicReport: vi.fn() };
});

// The backend switch behind the "Confirm it's you" pop-up.
const identitySwitch = vi.hoisted(() => ({ connected: false }));
vi.mock('./hooks/usePublicIdentityCheck', () => ({
  usePublicIdentityCheck: () => identitySwitch.connected,
}));

const TICKET = {
  ticketNumber: 'INC-20261028-0016',
  title: 'Theft at Block B',
  status: 'In Progress',
  progressMessage: 'A guard was posted at the gate.',
  department: 'Security',
  category: 'Theft',
  campus: 'Main — Kasoa',
  lastUpdated: '2026-10-04T09:00:00Z',
};

function renderPublicReport() {
  return render(
    <MemoryRouter initialEntries={['/report']}>
      <PublicReport />
    </MemoryRouter>
  );
}

/** The start screen's own "Track your report" button, not the sidebar's. */
function stageTrackButton(container: HTMLElement) {
  const stage = container.querySelector('.pr-stage') as HTMLElement;
  return within(stage).getByRole('button', { name: /Track your report/ });
}

/** Opens the tracker and sends the pop-up out of the way. */
async function openTrackWithoutDetails(
  user: ReturnType<typeof userEvent.setup>,
  container: HTMLElement
) {
  await user.click(stageTrackButton(container));
  await user.click(
    screen.getByRole('button', { name: 'Skip and use my ticket number' })
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  identitySwitch.connected = false;
});

describe('Public report tracking', () => {
  it('opens the ticket search and shows the report that matches', async () => {
    const user = userEvent.setup();
    vi.mocked(trackPublicReport).mockResolvedValue(TICKET);
    const { container } = renderPublicReport();

    await openTrackWithoutDetails(user, container);

    expect(screen.queryByRole('dialog')).toBeNull();

    await user.type(screen.getByLabelText('Ticket number'), 'INC-20261028-0016');
    const search = container.querySelector('.pr-searchrow') as HTMLElement;
    await user.click(within(search).getByRole('button', { name: 'Track' }));

    expect(
      await screen.findByRole('heading', { name: 'Theft at Block B' })
    ).toBeInTheDocument();
    expect(trackPublicReport).toHaveBeenCalledWith({
      ticketNumber: 'INC-20261028-0016',
    });
  });

  it('shows the generic message when no report matches', async () => {
    const user = userEvent.setup();
    vi.mocked(trackPublicReport).mockResolvedValue(null);
    const { container } = renderPublicReport();

    await openTrackWithoutDetails(user, container);

    await user.type(screen.getByLabelText('Ticket number'), 'INC-20261028-9999');
    const search = container.querySelector('.pr-searchrow') as HTMLElement;
    await user.click(within(search).getByRole('button', { name: 'Track' }));

    expect(await screen.findByText(TICKET_MISMATCH_MESSAGE)).toBeInTheDocument();
  });

  it('opens the tracker from the sidebar as well', async () => {
    const user = userEvent.setup();
    renderPublicReport();

    await user.click(screen.getByRole('button', { name: 'Open menu' }));
    const nav = screen.getByRole('navigation', { name: 'Main' });
    await user.click(within(nav).getByRole('button', { name: 'Track your report' }));

    // The pop-up comes with the tracker; it is skipped while the check is off.
    expect(screen.getByRole('dialog', { name: 'Confirm it’s you' })).toBeInTheDocument();
    await user.click(
      screen.getByRole('button', { name: 'Skip and use my ticket number' })
    );

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(
      screen.getByRole('heading', { name: 'Track your report' })
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Ticket number')).toBeInTheDocument();
  });

  it('asks who is looking only once in a visit', async () => {
    const user = userEvent.setup();
    const { container } = renderPublicReport();

    await openTrackWithoutDetails(user, container);
    await user.click(screen.getByRole('button', { name: 'Open menu' }));
    const nav = screen.getByRole('navigation', { name: 'Main' });
    await user.click(within(nav).getByRole('button', { name: 'Track your report' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByLabelText('Ticket number')).toBeInTheDocument();
  });

  it('sends the details with the ticket number once the check is connected', async () => {
    const user = userEvent.setup();
    identitySwitch.connected = true;
    vi.mocked(trackPublicReport).mockResolvedValue(TICKET);
    const { container } = renderPublicReport();

    await user.click(stageTrackButton(container));
    const popUp = screen.getByRole('dialog', { name: 'Confirm it’s you' });
    await user.type(within(popUp).getByLabelText('Full name'), 'Mary Nakimuli');
    await user.type(within(popUp).getByLabelText('Phone number'), '0772 123 456');
    await user.click(within(popUp).getByRole('button', { name: /Continue/ }));

    expect(screen.getByText('Searching as Mary Nakimuli')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Ticket number'), 'INC-20261028-0016');
    const search = container.querySelector('.pr-searchrow') as HTMLElement;
    await user.click(within(search).getByRole('button', { name: 'Track' }));

    expect(trackPublicReport).toHaveBeenCalledWith({
      ticketNumber: 'INC-20261028-0016',
      name: 'Mary Nakimuli',
      phone: '+256772123456',
    });
  });
});
