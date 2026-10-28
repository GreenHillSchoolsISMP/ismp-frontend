import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { trackPublicReport } from '../../../api/publicReport';
import {
  TICKET_FORMAT_MESSAGE,
  TICKET_MISMATCH_MESSAGE,
  TRACK_FAILED_MESSAGE,
  TRACK_LOCKED_MESSAGE,
} from '../tracking';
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
    identity: null,
    connected: false,
    lockedUntil: 0,
    onConfirmIdentity: vi.fn(),
    onHome: vi.fn(),
    onStartAgain: vi.fn(),
    onAttemptFailed: vi.fn(),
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

describe('TrackScreen', () => {
  it('looks the ticket up and shows the report it matched', async () => {
    const user = userEvent.setup();
    track.mockResolvedValue(TICKET);
    const props = open();

    await user.type(screen.getByLabelText('Ticket number'), 'INC-20261028-0016');
    await user.click(screen.getByRole('button', { name: /Track/ }));

    expect(track).toHaveBeenCalledWith({ ticketNumber: 'INC-20261028-0016' });
    expect(await screen.findByText('INC-20261028-0016')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Theft at Block B' })
    ).toBeInTheDocument();
    expect(props.onAttemptMatched).toHaveBeenCalledTimes(1);
    expect(props.onAttemptFailed).not.toHaveBeenCalled();
  });

  it('answers a ticket it cannot match with the same plain message', async () => {
    const user = userEvent.setup();
    track.mockResolvedValue(null);
    const props = open();

    await user.type(screen.getByLabelText('Ticket number'), 'INC-20261028-9999');
    await user.click(screen.getByRole('button', { name: /Track/ }));

    expect(await screen.findByText(TICKET_MISMATCH_MESSAGE)).toBeInTheDocument();
    expect(props.onAttemptFailed).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('heading', { name: 'Latest update' })).toBeNull();
  });

  it('does not count a failure that never reached the backend', async () => {
    const user = userEvent.setup();
    track.mockRejectedValue(new Error('offline'));
    const props = open();

    await user.type(screen.getByLabelText('Ticket number'), 'INC-20261028-0016');
    await user.click(screen.getByRole('button', { name: /Track/ }));

    expect(await screen.findByText(TRACK_FAILED_MESSAGE)).toBeInTheDocument();
    expect(props.onAttemptFailed).not.toHaveBeenCalled();
  });

  it('takes the number the backend mints, however it was typed', async () => {
    const user = userEvent.setup();
    track.mockResolvedValue(TICKET);
    open();

    await user.type(screen.getByLabelText('Ticket number'), '  inc-20261028-0016 ');
    await user.click(screen.getByRole('button', { name: /Track/ }));

    expect(track).toHaveBeenCalledWith({ ticketNumber: 'INC-20261028-0016' });
    expect(screen.queryByText(TICKET_FORMAT_MESSAGE)).toBeNull();
  });

  it('takes a service request number as well', async () => {
    const user = userEvent.setup();
    track.mockResolvedValue({ ...TICKET, ticketNumber: 'REQ-20261025-0009' });
    open();

    await user.type(screen.getByLabelText('Ticket number'), 'REQ-20261025-0009');
    await user.click(screen.getByRole('button', { name: /Track/ }));

    expect(track).toHaveBeenCalledWith({ ticketNumber: 'REQ-20261025-0009' });
    expect(await screen.findByText('REQ-20261025-0009')).toBeInTheDocument();
  });

  it('asks for a proper ticket number before calling the API', async () => {
    const user = userEvent.setup();
    open();

    await user.type(screen.getByLabelText('Ticket number'), 'nope');
    await user.click(screen.getByRole('button', { name: /Track/ }));

    expect(
      await screen.findByText(
        'Ticket numbers look like INC-20261028-0016. Please check and try again.'
      )
    ).toBeInTheDocument();
    expect(track).not.toHaveBeenCalled();
  });

  it('searches the ticket carried over from the sent-report pop-up without an error', async () => {
    track.mockResolvedValue(TICKET);
    const props = open({ initialTicket: 'INC-20261028-0016' });

    expect(await screen.findByText('INC-20261028-0016')).toBeInTheDocument();
    expect(track).toHaveBeenCalledWith({ ticketNumber: 'INC-20261028-0016' });
    expect(props.onAttemptMatched).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(TICKET_FORMAT_MESSAGE)).toBeNull();
  });

  it('accepts a ticket number without asking who is asking', () => {
    open();

    expect(screen.getByLabelText('Ticket number')).toBeEnabled();
    expect(
      screen.queryByRole('button', { name: /Confirm it/ })
    ).not.toBeInTheDocument();
  });

  it('pauses searching once too many tickets have failed', () => {
    open({ lockedUntil: Date.now() + 60_000 });

    expect(screen.getByLabelText('Ticket number')).toBeDisabled();
    expect(screen.getByText(TRACK_LOCKED_MESSAGE)).toBeInTheDocument();
  });

  it('goes back home', async () => {
    const user = userEvent.setup();
    const props = open();

    await user.click(screen.getByRole('button', { name: /Home/ }));

    expect(props.onHome).toHaveBeenCalledTimes(1);
  });
});

describe('TrackScreen auto search', () => {
  it('does not search twice for the same carried-over ticket', async () => {
    track.mockResolvedValue(TICKET);
    open({ initialTicket: 'INC-20261028-0016' });

    await screen.findByText('INC-20261028-0016');
    await waitFor(() => expect(track).toHaveBeenCalledTimes(1));
  });
});

describe('TrackScreen with the identity check connected', () => {
  it('asks who is looking before it searches', () => {
    open({ connected: true });

    expect(screen.queryByLabelText('Ticket number')).toBeNull();
    expect(
      screen.getByRole('button', { name: /Confirm it’s you/ })
    ).toBeInTheDocument();
  });

  it('sends the confirmed details with the ticket number', async () => {
    const user = userEvent.setup();
    track.mockResolvedValue(TICKET);
    open({
      connected: true,
      identity: { mode: 'named', name: 'Mary Nakimuli', phone: '+256772123456' },
    });

    await user.type(screen.getByLabelText('Ticket number'), 'INC-20261028-0016');
    await user.click(screen.getByRole('button', { name: /Track/ }));

    expect(track).toHaveBeenCalledWith({
      ticketNumber: 'INC-20261028-0016',
      name: 'Mary Nakimuli',
      phone: '+256772123456',
    });
    expect(screen.getByText('Searching as Mary Nakimuli')).toBeInTheDocument();
  });

  it('sends the tracking code for an anonymous report', async () => {
    const user = userEvent.setup();
    track.mockResolvedValue(TICKET);
    open({ connected: true, identity: { mode: 'anon', code: 'K7P2QX' } });

    await user.type(screen.getByLabelText('Ticket number'), 'INC-20261028-0016');
    await user.click(screen.getByRole('button', { name: /Track/ }));

    expect(track).toHaveBeenCalledWith({
      ticketNumber: 'INC-20261028-0016',
      trackingCode: 'K7P2QX',
    });
  });

  it('keeps the "Searching as" line away while the check is not connected', () => {
    open({
      identity: { mode: 'named', name: 'Mary Nakimuli', phone: '+256772123456' },
    });

    expect(screen.queryByText(/Searching as/)).toBeNull();
    expect(
      screen.queryByRole('button', { name: 'Not you? Start again' })
    ).toBeNull();
  });
});
