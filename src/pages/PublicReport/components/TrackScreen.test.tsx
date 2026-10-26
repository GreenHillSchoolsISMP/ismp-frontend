import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  lookupPublicReport,
  type PublicReportTicket,
} from '../../../api/publicReport';
import { TRACK_FAILED_MESSAGE, TRACK_LOCKED_MESSAGE } from '../tracking';
import { TrackScreen } from './TrackScreen';

vi.mock('../../../api/publicReport', () => ({
  lookupPublicReport: vi.fn(),
}));

const MARY = { mode: 'named', name: 'Mary Nakimuli', phone: '+256772123456' } as const;

const TICKET: PublicReportTicket = {
  ticketNumber: 'INC-2026-0317',
  title: 'Theft at Block B',
  status: 'In Progress',
  times: ['2026-10-01T09:30:00Z', '2026-10-02T08:00:00Z', null, null],
  category: 'Security',
  campus: 'Main — Kasoa',
  officer: 'Ivan, ICT Technician',
  updates: [],
};

type Props = React.ComponentProps<typeof TrackScreen>;

function renderTrack(overrides: Partial<Props> = {}) {
  const props: Props = {
    identity: MARY,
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

function found(ticket: PublicReportTicket = TICKET) {
  vi.mocked(lookupPublicReport).mockResolvedValue({ found: true, ticket });
}

function notFound() {
  vi.mocked(lookupPublicReport).mockResolvedValue({ found: false });
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.useRealTimers();
});

describe('TrackScreen', () => {
  it('heads the panel and offers the way home', async () => {
    const user = userEvent.setup();
    const props = renderTrack();

    expect(
      screen.getByRole('heading', { level: 2, name: 'Track your report' })
    ).toBeInTheDocument();
    expect(
      screen.getByText('See exactly where your report is, step by step.')
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Home/ }));

    expect(props.onHome).toHaveBeenCalledTimes(1);
  });

  it('asks who it is before any searching happens', async () => {
    const user = userEvent.setup();
    const props = renderTrack({ identity: null });

    expect(
      screen.getByText('Confirm it’s you first, then search for your ticket.')
    ).toBeInTheDocument();
    expect(screen.queryByLabelText('Ticket number')).toBeNull();

    await user.click(screen.getByRole('button', { name: /Confirm it’s you/ }));

    expect(props.onConfirmIdentity).toHaveBeenCalledTimes(1);
  });

  it('searches as the person who confirmed and offers a way to start again', async () => {
    const user = userEvent.setup();
    const props = renderTrack();

    expect(screen.getByText('Searching as Mary Nakimuli')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Not you? Start again' }));

    expect(props.onStartAgain).toHaveBeenCalledTimes(1);
  });

  it('shows the tracking code in place of a name', () => {
    renderTrack({ identity: { mode: 'anon', code: 'K7P2QX' } });

    expect(
      screen.getByText('Anonymous report, tracking code K7P2QX')
    ).toBeInTheDocument();
  });

  it('refuses a ticket number that is not shaped like one', async () => {
    const user = userEvent.setup();
    renderTrack();

    await user.type(screen.getByLabelText('Ticket number'), 'abc');
    await user.click(screen.getByRole('button', { name: /Track/ }));

    expect(
      screen.getByText('Ticket numbers look like INC-2026-0317. Please check and try again.')
    ).toBeInTheDocument();
    expect(lookupPublicReport).not.toHaveBeenCalled();
  });

  it('sends the ticket and the confirmed details in one request', async () => {
    const user = userEvent.setup();
    found();
    const props = renderTrack();

    await user.type(screen.getByLabelText('Ticket number'), 'inc-2026-0317');
    await user.click(screen.getByRole('button', { name: /Track/ }));

    expect(lookupPublicReport).toHaveBeenCalledTimes(1);
    expect(lookupPublicReport).toHaveBeenCalledWith({
      ticketNumber: 'INC-2026-0317',
      name: 'Mary Nakimuli',
      phone: '+256772123456',
    });
    expect(await screen.findByText('Theft at Block B')).toBeInTheDocument();
    expect(props.onAttemptMatched).toHaveBeenCalledTimes(1);
  });

  it('sends the tracking code instead of a name for an anonymous report', async () => {
    const user = userEvent.setup();
    found();
    renderTrack({ identity: { mode: 'anon', code: 'K7P2QX' } });

    await user.type(screen.getByLabelText('Ticket number'), 'INC-2026-0298');
    await user.click(screen.getByRole('button', { name: /Track/ }));

    expect(lookupPublicReport).toHaveBeenCalledWith({
      ticketNumber: 'INC-2026-0298',
      trackingCode: 'K7P2QX',
    });
  });

  it('gives the same answer for a wrong ticket and wrong details', async () => {
    const user = userEvent.setup();
    notFound();
    const props = renderTrack();

    await user.type(screen.getByLabelText('Ticket number'), 'INC-2026-0000');
    await user.click(screen.getByRole('button', { name: /Track/ }));

    expect(
      await screen.findByText(
        'We couldn’t find a report matching those details. Check your ticket number and details and try again.'
      )
    ).toBeInTheDocument();
    expect(props.onAttemptFailed).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Theft at Block B')).toBeNull();
  });

  it('pauses searching after too many attempts and says why', async () => {
    const user = userEvent.setup();
    renderTrack({ lockedUntil: Date.now() + 60_000 });

    expect(screen.getByRole('alert')).toHaveTextContent(TRACK_LOCKED_MESSAGE);
    expect(screen.getByLabelText('Ticket number')).toBeDisabled();
    expect(screen.getByRole('button', { name: /Track/ })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: /Track/ }));

    expect(lookupPublicReport).not.toHaveBeenCalled();
  });

  it('opens searching again when the pause is over', () => {
    vi.useFakeTimers();
    const props = renderTrack({ lockedUntil: Date.now() + 60_000 });

    act(() => vi.advanceTimersByTime(60_000));

    expect(props.onUnlock).toHaveBeenCalledTimes(1);
  });

  it('does not count a request that never arrived as an attempt', async () => {
    const user = userEvent.setup();
    vi.mocked(lookupPublicReport).mockRejectedValue(new Error('offline'));
    const props = renderTrack();

    await user.type(screen.getByLabelText('Ticket number'), 'INC-2026-0317');
    await user.click(screen.getByRole('button', { name: /Track/ }));

    expect(await screen.findByText(TRACK_FAILED_MESSAGE)).toBeInTheDocument();
    expect(props.onAttemptFailed).not.toHaveBeenCalled();
  });

  it('searches the ticket of a report that was just sent', async () => {
    found();
    renderTrack({ initialTicket: 'INC-2026-0317' });

    await waitFor(() =>
      expect(lookupPublicReport).toHaveBeenCalledWith(
        expect.objectContaining({ ticketNumber: 'INC-2026-0317' })
      )
    );
    expect(await screen.findByText('Theft at Block B')).toBeInTheDocument();
  });

  it('does not search by itself when no identity is confirmed yet', async () => {
    renderTrack({ identity: null, initialTicket: 'INC-2026-0317' });

    await waitFor(() => expect(lookupPublicReport).not.toHaveBeenCalled());
  });
});
