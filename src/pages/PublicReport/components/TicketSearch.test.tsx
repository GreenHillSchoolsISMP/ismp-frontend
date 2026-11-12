import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { trackPublicReport } from '../../../api/publicReport';
import { TICKET_FORMAT_MESSAGE } from '../tracking';
import { TrackScreen } from './TrackScreen';

vi.mock('../../../api/publicReport', () => ({
  trackPublicReport: vi.fn(),
}));

const track = vi.mocked(trackPublicReport);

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

function open(overrides: Partial<Parameters<typeof TrackScreen>[0]> = {}) {
  const props = {
    lockedUntil: 0,
    onHome: vi.fn(),
    onAttemptFailed: vi.fn(),
    onAttemptLocked: vi.fn(),
    onAttemptMatched: vi.fn(),
    onUnlock: vi.fn(),
    ...overrides,
  };

  render(<TrackScreen {...props} />);
  return props;
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

/** The tracking form: the ticket number is all it asks for. */
describe('Tracking form', () => {
  it('asks for the ticket number and nothing else', () => {
    open();

    expect(screen.getByLabelText('Ticket number')).toBeEnabled();
    expect(screen.queryByLabelText('Phone number or email')).toBeNull();
    expect(screen.queryByLabelText('Tracking code')).toBeNull();
    expect(screen.queryByRole('radio')).toBeNull();
  });

  it('looks the ticket up by its number alone', async () => {
    const user = userEvent.setup();
    track.mockResolvedValue(TICKET);
    const props = open();

    await user.type(screen.getByLabelText('Ticket number'), 'INC-20261028-0016');
    await user.click(screen.getByRole('button', { name: /Track/ }));

    expect(track).toHaveBeenCalledWith({ ticketNumber: 'INC-20261028-0016' });
    expect(await screen.findByText('INC-20261028-0016')).toBeInTheDocument();
    expect(props.onAttemptMatched).toHaveBeenCalled();
  });

  it('takes a ticket number typed without its dashes', async () => {
    const user = userEvent.setup();
    track.mockResolvedValue(TICKET);
    open();

    await user.type(screen.getByLabelText('Ticket number'), 'inc 20261028 0016');
    await user.click(screen.getByRole('button', { name: /Track/ }));

    expect(track).toHaveBeenCalledWith({ ticketNumber: 'INC-20261028-0016' });
  });

  it('points at a ticket number that is not one instead of searching', async () => {
    const user = userEvent.setup();
    open();

    await user.type(screen.getByLabelText('Ticket number'), 'nope');
    await user.click(screen.getByRole('button', { name: /Track/ }));

    expect(screen.getByText(TICKET_FORMAT_MESSAGE)).toBeInTheDocument();
    expect(screen.getByLabelText('Ticket number')).toHaveFocus();
    expect(track).not.toHaveBeenCalled();
  });

  it('searches a carried-over ticket at once', async () => {
    track.mockResolvedValue(TICKET);
    open({ initialTicket: 'INC-20261028-0016' });

    expect(await screen.findByText('INC-20261028-0016')).toBeInTheDocument();
    expect(track).toHaveBeenCalledWith({ ticketNumber: 'INC-20261028-0016' });
  });

  it('says how many tries are left once only a few remain', async () => {
    const user = userEvent.setup();
    track.mockResolvedValue(null);
    const props = open({ attemptsLeft: 2 });

    await user.type(screen.getByLabelText('Ticket number'), 'INC-20261028-9999');
    await user.click(screen.getByRole('button', { name: /Track/ }));

    expect(await screen.findByText(/2 tries left/)).toBeInTheDocument();
    expect(screen.getByText(/couldn’t find a report with that ticket number/)).toBeInTheDocument();
    expect(props.onAttemptFailed).toHaveBeenCalled();
  });
});
