import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { trackPublicReport } from '../../../api/publicReport';
import { verifyPublicReport } from '../../../api/publicTracking';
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
vi.mock('../../../api/publicTracking', () => ({
  verifyPublicReport: vi.fn(),
}));

const track = vi.mocked(trackPublicReport);
const verifyTrack = vi.mocked(verifyPublicReport);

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
    expect(screen.queryByText('A guard was posted at the gate.')).toBeNull();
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
    verifyTrack.mockResolvedValue(TICKET);
    open({
      connected: true,
      identity: { mode: 'named', name: 'Mary Nakimuli', proof: '+256772123456' },
    });

    await user.type(screen.getByLabelText('Ticket number'), 'INC-20261028-0016');
    await user.click(screen.getByRole('button', { name: /Track/ }));

    expect(verifyTrack).toHaveBeenCalledWith({
      ticketNumber: 'INC-20261028-0016',
      proof: '+256772123456',
    });
    expect(screen.getByText('Searching as Mary Nakimuli')).toBeInTheDocument();
  });

  it('sends an email as proof for a named report', async () => {
    const user = userEvent.setup();
    verifyTrack.mockResolvedValue(TICKET);
    open({
      connected: true,
      identity: { mode: 'named', name: 'Mary Nakimuli', proof: 'mary@example.com' },
    });

    await user.type(screen.getByLabelText('Ticket number'), 'INC-20261028-0016');
    await user.click(screen.getByRole('button', { name: /Track/ }));

    expect(verifyTrack).toHaveBeenCalledWith({
      ticketNumber: 'INC-20261028-0016',
      proof: 'mary@example.com',
    });
  });

  it.each([
    ['phone', '+256772123456'],
    ['email', 'mary@example.com'],
    ['tracking code', 'K7M2-9QXA'],
  ])('shows the same not-found message for a wrong %s', async (_label, proof) => {
    const user = userEvent.setup();
    const props = open({
      connected: true,
      identity:
        proof === 'K7M2-9QXA'
          ? { mode: 'anon', code: proof }
          : { mode: 'named', name: 'Mary Nakimuli', proof },
    });
    verifyTrack.mockResolvedValue(null);

    await user.type(screen.getByLabelText('Ticket number'), 'INC-20261028-0016');
    await user.click(screen.getByRole('button', { name: /Track/ }));

    expect(await screen.findByText(TICKET_MISMATCH_MESSAGE)).toBeInTheDocument();
    expect(props.onAttemptFailed).toHaveBeenCalledTimes(1);
    expect(props.onAttemptMatched).not.toHaveBeenCalled();
  });

  it('sends the tracking code for an anonymous report', async () => {
    const user = userEvent.setup();
    verifyTrack.mockResolvedValue(TICKET);
    open({ connected: true, identity: { mode: 'anon', code: 'K7P2QX' } });

    await user.type(screen.getByLabelText('Ticket number'), 'INC-20261028-0016');
    await user.click(screen.getByRole('button', { name: /Track/ }));

    expect(verifyTrack).toHaveBeenCalledWith({
      ticketNumber: 'INC-20261028-0016',
      proof: 'K7P2QX',
    });
  });

  it('locks the search when the backend returns its rate-limit response', async () => {
    const user = userEvent.setup();
    const props = open({
      connected: true,
      identity: { mode: 'anon', code: 'K7P2QX' },
    });
    verifyTrack.mockRejectedValue(
      Object.assign(new Error('Rate limited.'), { status: 429 })
    );

    await user.type(screen.getByLabelText('Ticket number'), 'INC-20261028-0016');
    await user.click(screen.getByRole('button', { name: /Track/ }));

    expect(props.onAttemptLocked).toHaveBeenCalledTimes(1);
    expect(props.onAttemptFailed).not.toHaveBeenCalled();
  });

  it('keeps the "Searching as" line away while the check is not connected', () => {
    open({
      identity: { mode: 'named', name: 'Mary Nakimuli', proof: '+256772123456' },
    });

    expect(screen.queryByText(/Searching as/)).toBeNull();
    expect(
      screen.queryByRole('button', { name: 'Not you? Start again' })
    ).toBeNull();
  });
});

/** Tracks one ticket and waits for the shared tracker to draw it. */
async function trackTicket(ticket: unknown) {
  const user = userEvent.setup();
  track.mockResolvedValue(ticket as typeof TICKET);
  open();

  await user.type(screen.getByLabelText('Ticket number'), 'INC-20261028-0016');
  await user.click(screen.getByRole('button', { name: /Track/ }));

  return user;
}

describe('TrackScreen result', () => {
  it('draws the matched report with the shared tracker', async () => {
    await trackTicket(TICKET);

    expect(await screen.findByText('Ticket #')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Theft at Block B' })
    ).toBeInTheDocument();
    expect(screen.getByText('INC-20261028-0016')).toBeInTheDocument();
    expect(screen.getByText('In progress', { selector: '.tt-pill' })).toHaveClass(
      'tt-pill--progress'
    );
    expect(screen.getByText('Current stage: In progress')).toBeInTheDocument();
    expect(document.querySelectorAll('.tt-step')).toHaveLength(4);
  });

  it('shows a report waiting on information as on hold', async () => {
    await trackTicket({ ...TICKET, status: 'Awaiting Info' });

    expect(await screen.findByText('On hold', { selector: '.tt-pill' })).toHaveClass(
      'tt-pill--hold'
    );
    expect(screen.getByText('Current stage: On hold')).toBeInTheDocument();
    expect(document.querySelector('.tt-dot--current path')).toHaveAttribute(
      'd',
      'M9 6v12M15 6v12'
    );
  });

  it('shows a resolved report with a tick', async () => {
    await trackTicket({ ...TICKET, status: 'Resolved' });

    const pill = await screen.findByText('Resolved', { selector: '.tt-pill' });
    expect(pill.querySelector('svg')).not.toBeNull();
    expect(screen.getByText('Current stage: Resolved')).toBeInTheDocument();
  });

  it('shows the category by name', async () => {
    await trackTicket(TICKET);

    const card = (await screen.findByRole('heading', { name: 'Ticket details' })).closest(
      'section'
    ) as HTMLElement;
    expect(within(card).getByText('Category')).toBeInTheDocument();
    expect(within(card).getByText('Theft')).toBeInTheDocument();
  });

  it('hides a category that is only an id', async () => {
    await trackTicket({ ...TICKET, category: '42' });

    const card = (await screen.findByRole('heading', { name: 'Ticket details' })).closest(
      'section'
    ) as HTMLElement;
    expect(within(card).queryByText('Category')).toBeNull();
    expect(screen.queryByText('42')).toBeNull();
  });

  it('leaves the latest update and its tab out when the team wrote none', async () => {
    await trackTicket({ ...TICKET, progressMessage: '' });

    await screen.findByRole('heading', { name: 'Ticket details' });
    expect(screen.queryByText('Latest update')).toBeNull();
    expect(screen.queryByRole('tab', { name: 'Updates' })).toBeNull();
  });

  it('never shows what the public side may not see', async () => {
    await trackTicket({
      ...TICKET,
      priority: 'P2',
      sla: '4-8 hours',
      description: 'A guard was posted at the gate.',
      assignee: 'Ivan Mensah',
      reportedBy: 'Mary Nakimuli',
      phone: '+256772123456',
      email: 'mary@example.com',
      attachments: [{ name: 'photo.jpg' }],
      updates: [{ message: 'Internal note: escort the guard.' }],
    });

    await screen.findByRole('heading', { name: 'Ticket details' });

    for (const hidden of [
      'P2',
      '4-8 hours',
      'Ivan Mensah',
      'Mary Nakimuli',
      '+256772123456',
      'mary@example.com',
      'photo.jpg',
      'Internal note: escort the guard.',
      'Priority',
      'Reported by',
      'Description',
    ]) {
      expect(screen.queryByText(hidden)).toBeNull();
    }

    expect(screen.queryByRole('tab', { name: 'Attachments' })).toBeNull();
    expect(screen.queryByPlaceholderText(/Add an update or message/)).toBeNull();
    expect(screen.queryByText('Assigned to')).toBeNull();
    expect(screen.queryByText('Not yet assigned')).toBeNull();
  });
});
