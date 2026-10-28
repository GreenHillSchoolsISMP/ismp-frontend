import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  getPublicNotificationSettings,
  savePublicNotificationSettings,
  type PublicNotificationSettings,
  type PublicReportTicket,
} from '../../../api/publicReport';
import {
  ANONYMOUS_NOTIFICATIONS_MESSAGE,
  NOT_AVAILABLE_MESSAGE,
  NOTIFICATION_SAVED_MESSAGE,
} from '../notifications';
import { TICKET_MISMATCH_MESSAGE, TRACK_FAILED_MESSAGE } from '../tracking';
import { NotificationSettingsCard } from './NotificationSettingsCard';

vi.mock('../../../api/publicReport', () => ({
  getPublicNotificationSettings: vi.fn(),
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
  progressMessage: 'A guard was posted at the gate.',
  department: 'Security',
  category: 'Theft',
  campus: 'Main — Kasoa',
  lastUpdated: '2026-10-04T09:00:00Z',
};

const SETTINGS: PublicNotificationSettings = {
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
};

type Props = React.ComponentProps<typeof NotificationSettingsCard>;

function renderCard(overrides: Partial<Props> = {}) {
  const props: Props = { ticket: TICKET, identity: MARY, ...overrides };
  render(<NotificationSettingsCard {...props} />);
  return props;
}

function settingsFound(settings: PublicNotificationSettings = SETTINGS) {
  vi.mocked(getPublicNotificationSettings).mockResolvedValue({
    status: 'found',
    settings,
  });
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('NotificationSettingsCard', () => {
  it('tells an anonymous reporter why there is nothing to set', () => {
    renderCard({ identity: { mode: 'anon', code: 'K7P2QX' } });

    expect(
      screen.getByText(ANONYMOUS_NOTIFICATIONS_MESSAGE)
    ).toBeInTheDocument();
    expect(screen.queryByRole('switch')).toBeNull();
    expect(getPublicNotificationSettings).not.toHaveBeenCalled();
  });

  it('asks for the settings of the report that was matched', async () => {
    settingsFound();
    renderCard();

    await screen.findByRole('switch', { name: 'SMS' });

    expect(getPublicNotificationSettings).toHaveBeenCalledWith({
      ticketNumber: 'INC-2026-0317',
      name: 'Mary Nakimuli',
      phone: '+256772123456',
    });
  });

  it('shows the switches with the number updates would go to', async () => {
    settingsFound();
    renderCard();

    expect(await screen.findByRole('switch', { name: 'SMS' })).toBeChecked();
    expect(screen.getByRole('switch', { name: 'WhatsApp' })).not.toBeChecked();
    expect(screen.getByText('To +256 772 ••• 456')).toBeInTheDocument();
    expect(screen.getByText('To the email you gave')).toBeInTheDocument();

    expect(
      screen.getByRole('switch', { name: 'The status changes' })
    ).toBeChecked();
    expect(
      screen.getByRole('switch', { name: 'The team needs more information' })
    ).toBeChecked();
    expect(screen.getByRole('switch', { name: "It's resolved" })).toBeChecked();
  });

  it('leaves email out when no address was given', async () => {
    settingsFound({ ...SETTINGS, hasEmail: false });
    renderCard();

    expect(await screen.findByRole('switch', { name: 'Email' })).toBeDisabled();
    expect(
      screen.getByText('You didn’t give an email address')
    ).toBeInTheDocument();
  });

  it('sends the whole set of switches when they are saved', async () => {
    const user = userEvent.setup();
    settingsFound();
    vi.mocked(savePublicNotificationSettings).mockResolvedValue({
      status: 'saved',
      prefs: { ...SETTINGS.prefs, whatsapp: true },
    });
    renderCard();

    await user.click(await screen.findByRole('switch', { name: 'WhatsApp' }));
    await user.click(screen.getByRole('button', { name: /Save settings/ }));

    expect(savePublicNotificationSettings).toHaveBeenCalledWith(
      {
        ticketNumber: 'INC-2026-0317',
        name: 'Mary Nakimuli',
        phone: '+256772123456',
      },
      { ...SETTINGS.prefs, whatsapp: true }
    );
    expect(await screen.findByText(NOTIFICATION_SAVED_MESSAGE)).toBeInTheDocument();
    expect(screen.getByRole('switch', { name: 'WhatsApp' })).toBeChecked();
  });

  it('says the feature is not available yet when it cannot be read', async () => {
    vi.mocked(getPublicNotificationSettings).mockResolvedValue({
      status: 'unavailable',
    });
    renderCard();

    expect(await screen.findByText(NOT_AVAILABLE_MESSAGE)).toBeInTheDocument();
    expect(screen.queryByRole('switch')).toBeNull();
  });

  it('says nothing matched when the backend will not hand the report over', async () => {
    vi.mocked(getPublicNotificationSettings).mockResolvedValue({
      status: 'not-found',
    });
    renderCard();

    expect(await screen.findByText(TICKET_MISMATCH_MESSAGE)).toBeInTheDocument();
  });

  it('says so when the settings could not be reached at all', async () => {
    vi.mocked(getPublicNotificationSettings).mockRejectedValue(
      new Error('offline')
    );
    renderCard();

    expect(await screen.findByText(TRACK_FAILED_MESSAGE)).toBeInTheDocument();
  });

  it('says the feature is not available yet when saving is refused', async () => {
    const user = userEvent.setup();
    settingsFound();
    vi.mocked(savePublicNotificationSettings).mockResolvedValue({
      status: 'unavailable',
    });
    renderCard();

    await user.click(await screen.findByRole('button', { name: /Save settings/ }));

    expect(await screen.findByText(NOT_AVAILABLE_MESSAGE)).toBeInTheDocument();
    expect(screen.queryByText(NOTIFICATION_SAVED_MESSAGE)).toBeNull();
  });

  it('says so when the switches were not stored', async () => {
    const user = userEvent.setup();
    settingsFound();
    vi.mocked(savePublicNotificationSettings).mockRejectedValue(
      new Error('offline')
    );
    renderCard();

    await user.click(await screen.findByRole('button', { name: /Save settings/ }));

    expect(await screen.findByText(TRACK_FAILED_MESSAGE)).toBeInTheDocument();
  });
});
