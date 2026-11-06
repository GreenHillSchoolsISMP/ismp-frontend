import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { trackPublicReport } from '../../api/publicReport';
import { verifyPublicReport } from '../../api/publicTracking';
import { MAX_TRACK_ATTEMPTS, TICKET_MISMATCH_MESSAGE, TRACK_LOCKED_MESSAGE } from './tracking';
import PublicReport from './PublicReport';

vi.mock('../../api/publicReport', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../api/publicReport')>();
  return { ...actual, trackPublicReport: vi.fn() };
});
vi.mock('../../api/publicTracking', () => ({
  verifyPublicReport: vi.fn(),
}));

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

/** The start screen's own "Track your report" button. */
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

  it('asks who is looking only once in a visit', async () => {
    const user = userEvent.setup();
    const { container } = renderPublicReport();

    await openTrackWithoutDetails(user, container);
    await user.click(screen.getByRole('button', { name: /Home/ }));
    await user.click(stageTrackButton(container));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByLabelText('Ticket number')).toBeInTheDocument();
  });

  it('sends the details with the ticket number once the check is connected', async () => {
    const user = userEvent.setup();
    identitySwitch.connected = true;
    vi.mocked(verifyPublicReport).mockResolvedValue(TICKET);
    const { container } = renderPublicReport();

    await user.click(stageTrackButton(container));
    const popUp = screen.getByRole('dialog', { name: 'Confirm it’s you' });
    await user.type(within(popUp).getByLabelText('Full name'), 'Mary Nakimuli');
    await user.type(within(popUp).getByLabelText('Phone number or email'), 'mary@example.com');
    await user.click(within(popUp).getByRole('button', { name: /Continue/ }));

    expect(screen.getByText('Searching as Mary Nakimuli')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Ticket number'), 'INC-20261028-0016');
    const search = container.querySelector('.pr-searchrow') as HTMLElement;
    await user.click(within(search).getByRole('button', { name: 'Track' }));

    expect(verifyPublicReport).toHaveBeenCalledWith({
      ticketNumber: 'INC-20261028-0016',
      proof: 'mary@example.com',
    });
  });

  it('pauses searches after the existing number of unmatched proofs', async () => {
    const user = userEvent.setup();
    identitySwitch.connected = true;
    vi.mocked(verifyPublicReport).mockResolvedValue(null);
    const { container } = renderPublicReport();

    await user.click(stageTrackButton(container));
    const popUp = screen.getByRole('dialog', { name: 'Confirm it’s you' });
    await user.type(within(popUp).getByLabelText('Full name'), 'Mary Nakimuli');
    await user.type(
      within(popUp).getByLabelText('Phone number or email'),
      'mary@example.com'
    );
    await user.click(within(popUp).getByRole('button', { name: /Continue/ }));
    const input = screen.getByLabelText('Ticket number');
    await user.type(input, 'INC-20261028-0016');

    const search = container.querySelector('.pr-searchrow') as HTMLElement;
    for (let attempt = 0; attempt < MAX_TRACK_ATTEMPTS; attempt += 1) {
      await user.click(within(search).getByRole('button', { name: 'Track' }));
      if (attempt < MAX_TRACK_ATTEMPTS - 1) {
        await screen.findByText(TICKET_MISMATCH_MESSAGE);
      }
    }

    expect(await screen.findByText(TRACK_LOCKED_MESSAGE)).toBeInTheDocument();
    expect(input).toBeDisabled();
    expect(verifyPublicReport).toHaveBeenCalledTimes(MAX_TRACK_ATTEMPTS);
  });
});
