import { cleanup, render, screen, waitFor } from '@testing-library/react';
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
    identity: null,
    connected: true,
    lockedUntil: 0,
    onVerified: vi.fn(),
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

/**
 * The tracking form once the backend can check details: the ticket number and
 * the one thing that proves it is theirs, on the same screen, with no step
 * before it.
 */
describe('Tracking form with the identity check connected', () => {
  it('asks for the ticket and one proof together, with no step before it', () => {
    open();

    expect(screen.getByLabelText('Ticket number')).toBeEnabled();
    expect(screen.getByLabelText('Phone number or email')).toBeEnabled();
    expect(screen.queryByLabelText('Full name')).toBeNull();
    expect(screen.queryByRole('button', { name: /Confirm it/ })).toBeNull();
  });

  it('sends the phone number, as the backend stores it, with the ticket', async () => {
    const user = userEvent.setup();
    track.mockResolvedValue(TICKET);
    const props = open();

    await user.type(screen.getByLabelText('Ticket number'), 'INC-20261028-0016');
    // Typed the way people write numbers: spaces and a leading zero.
    await user.type(screen.getByLabelText('Phone number or email'), '0772 123 456');
    await user.click(screen.getByRole('button', { name: /Track/ }));

    expect(track).toHaveBeenCalledWith({
      ticketNumber: 'INC-20261028-0016',
      phone: '+256772123456',
    });
    expect(await screen.findByText('INC-20261028-0016')).toBeInTheDocument();
    // Remembered, so the next search in this visit is quicker.
    expect(props.onVerified).toHaveBeenCalledWith({
      mode: 'named',
      proof: '+256772123456',
    });
  });

  it('sends an email proof with the ticket number', async () => {
    const user = userEvent.setup();
    track.mockResolvedValue(TICKET);
    const props = open();

    await user.type(screen.getByLabelText('Ticket number'), 'INC-20261028-0016');
    await user.type(screen.getByLabelText('Phone number or email'), 'mary@example.com');
    await user.click(screen.getByRole('button', { name: /Track/ }));

    expect(track).toHaveBeenCalledWith({
      ticketNumber: 'INC-20261028-0016',
      email: 'mary@example.com',
    });
    expect(props.onVerified).toHaveBeenCalledWith({
      mode: 'named',
      proof: 'mary@example.com',
    });
  });

  it('takes a ticket number typed without its dashes', async () => {
    const user = userEvent.setup();
    track.mockResolvedValue(TICKET);
    open();

    await user.type(screen.getByLabelText('Ticket number'), 'inc 20261028 0016');
    await user.type(screen.getByLabelText('Phone number or email'), '+256772123456');
    await user.click(screen.getByRole('button', { name: /Track/ }));

    expect(track).toHaveBeenCalledWith({
      ticketNumber: 'INC-20261028-0016',
      phone: '+256772123456',
    });
  });

  it('sends the tracking code for an anonymous report', async () => {
    const user = userEvent.setup();
    track.mockResolvedValue(TICKET);
    const props = open();

    await user.click(screen.getByRole('radio', { name: 'I stayed anonymous' }));
    await user.type(screen.getByLabelText('Ticket number'), 'INC-20261028-0016');
    await user.type(screen.getByLabelText('Tracking code'), 'k7m29qxa');
    await user.click(screen.getByRole('button', { name: /Track/ }));

    expect(track).toHaveBeenCalledWith({
      ticketNumber: 'INC-20261028-0016',
      trackingCode: 'K7M2-9QXA',
    });
    expect(props.onVerified).toHaveBeenCalledWith({ mode: 'anon', code: 'K7M2-9QXA' });
  });

  it('points at the missing proof instead of searching', async () => {
    const user = userEvent.setup();
    open();

    await user.type(screen.getByLabelText('Ticket number'), 'INC-20261028-0016');
    await user.click(screen.getByRole('button', { name: /Track/ }));

    expect(screen.getByText(/Enter the phone number or email you gave/)).toBeInTheDocument();
    expect(screen.getByLabelText('Phone number or email')).toHaveFocus();
    expect(screen.getByLabelText('Phone number or email')).toHaveAttribute('aria-invalid', 'true');
    expect(track).not.toHaveBeenCalled();
  });

  it('points at a ticket number that is not one before anything else', async () => {
    const user = userEvent.setup();
    open();

    await user.type(screen.getByLabelText('Ticket number'), 'nope');
    await user.type(screen.getByLabelText('Phone number or email'), '0772 123 456');
    await user.click(screen.getByRole('button', { name: /Track/ }));

    expect(screen.getByText(TICKET_FORMAT_MESSAGE)).toBeInTheDocument();
    expect(screen.getByLabelText('Ticket number')).toHaveFocus();
    expect(track).not.toHaveBeenCalled();
  });

  it('wants the eight characters of a tracking code', async () => {
    const user = userEvent.setup();
    open();

    await user.click(screen.getByRole('radio', { name: 'I stayed anonymous' }));
    await user.type(screen.getByLabelText('Ticket number'), 'INC-20261028-0016');
    await user.type(screen.getByLabelText('Tracking code'), 'K7P');
    await user.click(screen.getByRole('button', { name: /Track/ }));

    expect(screen.getByText('Enter your tracking code, e.g. ABCD-2345.')).toBeInTheDocument();
    expect(track).not.toHaveBeenCalled();
  });

  it('fills in what was proved earlier this visit', async () => {
    const user = userEvent.setup();
    track.mockResolvedValue(TICKET);
    open({ identity: { mode: 'named', proof: '+256772123456' } });

    expect(screen.getByLabelText('Phone number or email')).toHaveValue('+256772123456');
    expect(screen.getByText('Checked with your contact details')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Ticket number'), 'INC-20261028-0016');
    await user.click(screen.getByRole('button', { name: /Track/ }));

    expect(track).toHaveBeenCalledWith({
      ticketNumber: 'INC-20261028-0016',
      phone: '+256772123456',
    });
  });

  it('forgets the proof on "Not you? Start again"', async () => {
    const user = userEvent.setup();
    const props = open({ identity: { mode: 'named', proof: '+256772123456' } });

    await user.click(screen.getByRole('button', { name: 'Not you? Start again' }));

    expect(props.onStartAgain).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText('Phone number or email')).toHaveValue('');
  });

  it('waits in the form for the proof when a ticket arrives without one', async () => {
    open({ initialTicket: 'INC-20261028-0016' });

    expect(screen.getByLabelText('Ticket number')).toHaveValue('INC-20261028-0016');
    expect(screen.getByLabelText('Phone number or email')).toHaveValue('');
    await waitFor(() => expect(track).not.toHaveBeenCalled());
  });

  it('searches a carried-over ticket at once when the proof is already known', async () => {
    track.mockResolvedValue(TICKET);
    open({
      initialTicket: 'INC-20261028-0016',
      identity: { mode: 'named', proof: '+256772123456', name: 'Mary Nakimuli' },
    });

    expect(await screen.findByText('INC-20261028-0016')).toBeInTheDocument();
    expect(track).toHaveBeenCalledWith({
      ticketNumber: 'INC-20261028-0016',
      phone: '+256772123456',
      name: 'Mary Nakimuli',
    });
  });

  it('says how many tries are left once only a few remain', async () => {
    const user = userEvent.setup();
    track.mockResolvedValue(null);
    open({ attemptsLeft: 2 });

    await user.type(screen.getByLabelText('Ticket number'), 'INC-20261028-9999');
    await user.type(screen.getByLabelText('Phone number or email'), '0772 123 456');
    await user.click(screen.getByRole('button', { name: /Track/ }));

    expect(await screen.findByText(/2 tries left/)).toBeInTheDocument();
    expect(screen.getByText(/couldn’t find a report matching/)).toBeInTheDocument();
  });

  it('keeps the "Checked with" line away while the check is not connected', () => {
    open({ connected: false, identity: { mode: 'named', proof: '+256772123456' } });

    expect(screen.queryByText(/Checked with/)).toBeNull();
    expect(screen.queryByLabelText('Phone number or email')).toBeNull();
    expect(
      screen.queryByRole('button', { name: 'Not you? Start again' })
    ).toBeNull();
  });
});
