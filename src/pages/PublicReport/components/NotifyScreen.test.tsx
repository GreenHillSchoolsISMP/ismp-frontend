import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  getPublicNotificationSettings,
  trackPublicReport,
  type PublicReportTicket,
} from '../../../api/publicReport';
import { ANONYMOUS_NOTIFICATIONS_MESSAGE } from '../notifications';
import { NotifyScreen } from './NotifyScreen';

vi.mock('../../../api/publicReport', () => ({
  getPublicNotificationSettings: vi.fn(),
  savePublicNotificationSettings: vi.fn(),
  trackPublicReport: vi.fn(),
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
  progressMessage: 'A guard was posted at the gate.',
  department: 'Security',
  category: 'Theft',
  campus: 'Main — Kasoa',
  lastUpdated: '2026-10-04T09:00:00Z',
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
  vi.mocked(trackPublicReport).mockResolvedValue(TICKET);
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

  it('opens the settings of a ticket once it has been matched', async () => {
    const user = userEvent.setup();
    ticketFound();
    settingsFound();
    renderNotify();

    await user.type(screen.getByLabelText('Ticket number'), 'inc-2026-0317');
    await user.click(screen.getByRole('button', { name: /Open settings/ }));

    expect(trackPublicReport).toHaveBeenCalledWith('INC-2026-0317');
    expect(getPublicNotificationSettings).toHaveBeenCalledTimes(1);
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

  it('keeps the switches away while nobody has been confirmed', async () => {
    const user = userEvent.setup();
    ticketFound();
    renderNotify({ identity: null });

    expect(screen.getByLabelText('Ticket number')).toBeEnabled();
    await user.type(screen.getByLabelText('Ticket number'), 'INC-2026-0317');
    await user.click(screen.getByRole('button', { name: /Open settings/ }));

    expect(trackPublicReport).toHaveBeenCalledWith('INC-2026-0317');
    expect(screen.queryByRole('switch')).toBeNull();
    expect(getPublicNotificationSettings).not.toHaveBeenCalled();
  });
});
