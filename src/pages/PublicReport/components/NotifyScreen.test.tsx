import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  getPublicNotificationSettings,
  lookupPublicReport,
  type PublicReportTicket,
} from '../../../api/publicReport';
import { ANONYMOUS_NOTIFICATIONS_MESSAGE } from '../notifications';
import { NotifyScreen } from './NotifyScreen';

vi.mock('../../../api/publicReport', () => ({
  getPublicNotificationSettings: vi.fn(),
  lookupPublicReport: vi.fn(),
  savePublicNotificationSettings: vi.fn(),
}));

const MARY = {
  mode: 'named',
  name: 'Mary Nakimuli',
  phone: '+256772123456',
} as const;

const TICKET: PublicReportTicket = {
  ticketNumber: 'INC-2026-0317',
  title: 'Theft at Block B',
  status: 'In Progress',
  times: ['2026-10-01T09:30:00Z', null, null, null],
  category: 'Security',
  campus: 'Main — Kasoa',
  officer: 'Ivan, ICT Technician',
  updates: [],
};

type Props = React.ComponentProps<typeof NotifyScreen>;

function renderNotify(overrides: Partial<Props> = {}) {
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
  render(<NotifyScreen {...props} />);
  return props;
}

function ticketFound() {
  vi.mocked(lookupPublicReport).mockResolvedValue({
    found: true,
    ticket: TICKET,
  });
}

function settingsFound() {
  vi.mocked(getPublicNotificationSettings).mockResolvedValue({
    status: 'found',
    settings: {
      phone: '+256 772 ••• 456',
      hasEmail: true,
      prefs: {
        sms: true,
        whatsapp: false,
        email: true,
        status: true,
        info: true,
        resolved: true,
      },
    },
  });
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('NotifyScreen', () => {
  it('heads the panel and offers the way home', async () => {
    const user = userEvent.setup();
    const props = renderNotify();

    expect(
      screen.getByRole('heading', { level: 2, name: 'Notification settings' })
    ).toBeInTheDocument();
    expect(
      screen.getByText('Choose how we keep you updated about your report.')
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Home/ }));

    expect(props.onHome).toHaveBeenCalledTimes(1);
  });

  it('asks who it is before any report can be opened', async () => {
    const user = userEvent.setup();
    const props = renderNotify({ identity: null });

    expect(
      screen.getByText('Confirm it’s you first, then search for your ticket.')
    ).toBeInTheDocument();
    expect(screen.queryByLabelText('Ticket number')).toBeNull();

    await user.click(screen.getByRole('button', { name: /Confirm it’s you/ }));

    expect(props.onConfirmIdentity).toHaveBeenCalledTimes(1);
  });

  it('opens the settings of a ticket once it has been matched', async () => {
    const user = userEvent.setup();
    ticketFound();
    settingsFound();
    renderNotify();

    await user.type(screen.getByLabelText('Ticket number'), 'inc-2026-0317');
    await user.click(screen.getByRole('button', { name: /Open settings/ }));

    expect(lookupPublicReport).toHaveBeenCalledWith({
      ticketNumber: 'INC-2026-0317',
      name: 'Mary Nakimuli',
      phone: '+256772123456',
    });
    expect(await screen.findByRole('switch', { name: 'SMS' })).toBeChecked();
  });

  it('explains that an anonymous report has no notifications to set', async () => {
    const user = userEvent.setup();
    ticketFound();
    renderNotify({ identity: { mode: 'anon', code: 'K7P2QX' } });

    await user.type(screen.getByLabelText('Ticket number'), 'INC-2026-0298');
    await user.click(screen.getByRole('button', { name: /Open settings/ }));

    expect(
      await screen.findByText(ANONYMOUS_NOTIFICATIONS_MESSAGE)
    ).toBeInTheDocument();
    expect(getPublicNotificationSettings).not.toHaveBeenCalled();
  });
});
