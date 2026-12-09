import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import type { AppNotification } from '../../context/AppDataContext';
import { Notifications } from './Notifications';

const markAsRead = vi.fn();
let items: AppNotification[] = [];

vi.mock('../../context/AppDataContext', () => {
  const value = () => ({
    notifications: items,
    unreadCount: items.filter((item) => !item.read).length,
    markAsRead,
    markAllAsRead: vi.fn(),
    clearAll: vi.fn(),
  });
  return { useNotifications: value, useOptionalNotifications: value };
});
vi.mock('../../components/AppHeader', () => ({ AppHeader: () => null }));
vi.mock('../../components/BottomNav', () => ({ BottomNav: () => null }));

function ticketNotification(overrides: Partial<AppNotification> = {}): AppNotification {
  return {
    id: 'n-1',
    kind: 'ticket',
    title: 'Your incident was received',
    message: 'The team has your report.',
    createdAt: new Date().toISOString(),
    read: false,
    ticketId: 'INC-20261102-0004',
    ...overrides,
  };
}

function certificateNotification(overrides: Partial<AppNotification> = {}): AppNotification {
  return ticketNotification({
    id: 'n-3',
    title: 'Certificate CC-2026-0001 ready to review and sign',
    message: 'The work on SR-0012 is done.',
    certificateNo: 'CC-2026-0001',
    ...overrides,
  });
}

/** Shows where the notification took the person, and what it passed along. */
function TicketStub() {
  const location = useLocation();
  return (
    <p>
      Ticket page {location.pathname} from {(location.state as { from?: string })?.from}
    </p>
  );
}

function CertificateStub() {
  const location = useLocation();
  return <p>Certificate page {location.pathname}</p>;
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/notifications']}>
      <Routes>
        <Route path="/notifications" element={<Notifications />} />
        <Route path="/requests/:ticketId" element={<TicketStub />} />
        <Route path="/certificates/:certificateNo" element={<CertificateStub />} />
      </Routes>
    </MemoryRouter>
  );
}

afterEach(() => {
  cleanup();
  markAsRead.mockClear();
  items = [];
});

describe('Notifications', () => {
  it('opens the ticket when the card is clicked', async () => {
    items = [ticketNotification()];
    const user = userEvent.setup();
    renderPage();

    await user.click(
      screen.getByRole('button', { name: 'Your incident was received' })
    );

    expect(
      screen.getByText('Ticket page /requests/INC-20261102-0004 from /notifications')
    ).toBeInTheDocument();
  });

  it('counts the notification as read once its ticket is opened', async () => {
    items = [ticketNotification()];
    const user = userEvent.setup();
    renderPage();

    await user.click(
      screen.getByRole('button', { name: 'Your incident was received' })
    );

    expect(markAsRead).toHaveBeenCalledWith('n-1');
  });

  it('does not mark one that was already read again', async () => {
    items = [ticketNotification({ read: true })];
    const user = userEvent.setup();
    renderPage();

    await user.click(
      screen.getByRole('button', { name: 'Your incident was received' })
    );

    expect(markAsRead).not.toHaveBeenCalled();
  });

  it('keeps Mark as read as its own control that does not open the ticket', async () => {
    items = [ticketNotification()];
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole('button', { name: /mark as read/i }));

    expect(markAsRead).toHaveBeenCalledWith('n-1');
    expect(screen.queryByText(/Ticket page/)).toBeNull();
  });

  it('gives a notification with no ticket nothing to open', () => {
    items = [
      ticketNotification({
        id: 'n-2',
        kind: 'announcement',
        title: 'Term dates',
        ticketId: undefined,
      }),
    ];
    renderPage();

    expect(screen.getByText('Term dates')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Term dates' })).toBeNull();
  });

  it('leads a certificate update with a main button that goes straight to the certificate', async () => {
    items = [certificateNotification()];
    const user = userEvent.setup();
    renderPage();

    const cta = screen.getByRole('link', { name: /^Open certificate/ });
    expect(cta).toHaveAttribute('href', '/certificates/CC-2026-0001');

    await user.click(cta);

    expect(screen.getByText('Certificate page /certificates/CC-2026-0001')).toBeInTheDocument();
    expect(markAsRead).toHaveBeenCalledWith('n-3');
  });

  it('keeps View ticket as a second link on a certificate update', () => {
    items = [certificateNotification({ read: true })];
    renderPage();

    const ticket = screen.getByRole('link', { name: /View ticket INC-20261102-0004/ });
    expect(ticket).toHaveAttribute('href', '/requests/INC-20261102-0004');
    // The certificate is the main action, so the title is not a second way in.
    expect(
      screen.queryByRole('button', { name: 'Certificate CC-2026-0001 ready to review and sign' })
    ).toBeNull();
  });
});
