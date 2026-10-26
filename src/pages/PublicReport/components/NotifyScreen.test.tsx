import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  getPublicNotificationSettings,
  savePublicNotificationSettings,
  trackPublicReport,
} from '../../../api/publicReport';
import { NOTIFICATIONS_SOON_MESSAGE } from '../notifications';
import { NotifyScreen } from './NotifyScreen';

vi.mock('../../../api/publicReport', () => ({
  getPublicNotificationSettings: vi.fn(),
  savePublicNotificationSettings: vi.fn(),
  trackPublicReport: vi.fn(),
}));

type Props = React.ComponentProps<typeof NotifyScreen>;

function renderNotify(overrides: Partial<Props> = {}) {
  const props: Props = {
    identity: null,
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

  it('says that updates by SMS, WhatsApp or email are coming', () => {
    renderNotify();

    expect(screen.getByText(NOTIFICATIONS_SOON_MESSAGE)).toBeInTheDocument();
  });

  it('asks for no ticket and offers no switches while it is coming', () => {
    renderNotify();

    expect(screen.queryByLabelText('Ticket number')).toBeNull();
    expect(
      screen.queryByRole('button', { name: /Open settings/ })
    ).toBeNull();
    expect(screen.queryByRole('switch')).toBeNull();
  });

  it('makes no request while it is coming', () => {
    renderNotify();

    expect(trackPublicReport).not.toHaveBeenCalled();
    expect(getPublicNotificationSettings).not.toHaveBeenCalled();
    expect(savePublicNotificationSettings).not.toHaveBeenCalled();
  });

  it('shows the same note whoever is looking', () => {
    renderNotify({
      identity: { mode: 'anon', code: 'K7P2QX' },
      lockedUntil: Date.now() + 60_000,
    });

    expect(screen.getByText(NOTIFICATIONS_SOON_MESSAGE)).toBeInTheDocument();
    expect(screen.queryByRole('switch')).toBeNull();
  });
});
