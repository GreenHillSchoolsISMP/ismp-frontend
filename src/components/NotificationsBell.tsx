import React from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, BellRing, Megaphone, Ticket as TicketIcon } from 'lucide-react';
import { useOptionalNotifications } from '../context/AppDataContext';
import type { NotificationKind } from '../context/AppDataContext';
import { useHeaderPanel } from '../hooks/useHeaderPanel';
import { formatRelative } from '../utils/format';
import { HeaderPanel } from './HeaderPanel';
import './NotificationsPanel.css';

/** Width of the panel on a pointer-sized screen; phones get the sheet. */
const PANEL_WIDTH = 360;

const KIND_ICON: Record<NotificationKind, React.ReactNode> = {
  ticket: <TicketIcon size={16} aria-hidden="true" />,
  reminder: <AlertTriangle size={16} aria-hidden="true" />,
  announcement: <Megaphone size={16} aria-hidden="true" />,
};

interface NotificationsBellProps {
  /** When set, the bell does this instead of opening the panel. */
  onOpen?: () => void;
}

/**
 * The header's bell and the notifications it opens.
 *
 * The panel is the same frame as the app grid and the account menu: portalled
 * to `<body>`, over a dimmed backdrop that freezes the page behind it, with the
 * focus kept inside while it is open. It shows what the app already has — no
 * extra request — and links to the full page for the rest.
 *
 * Outside `<AppDataProvider>` (the public pages) there is no list, so the panel
 * offers the way to the notifications page and nothing else.
 */
export const NotificationsBell: React.FC<NotificationsBellProps> = ({ onOpen }) => {
  const notifications = useOptionalNotifications();
  const { open, toggle, close, placement, buttonRef, panelRef, panelId, buttonProps } =
    useHeaderPanel(PANEL_WIDTH);

  const items = notifications?.notifications ?? [];
  const unreadCount = notifications?.unreadCount ?? 0;

  // A caller that wants the bell to do something else keeps the plain button.
  if (onOpen) {
    return (
      <button
        type="button"
        data-testid="notifications-btn"
        className="gh-bell"
        aria-label="Open notifications"
        onClick={onOpen}
      >
        <BellRing size={20} aria-hidden="true" />
        <span className="gh-bell-dot" />
      </button>
    );
  }

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        data-testid="notifications-btn"
        className="gh-bell"
        aria-label={open ? 'Close notifications' : 'Open notifications'}
        {...buttonProps}
        onClick={toggle}
      >
        <BellRing size={20} aria-hidden="true" />
        <span className="gh-bell-dot" />
      </button>

      <HeaderPanel
        open={open}
        onClose={close}
        panelRef={panelRef}
        panelId={panelId}
        title="Notifications"
        label="Notifications"
        placement={placement}
        className="notifications-panel"
      >
        <p className="notifications-panel__count">
          {unreadCount === 0
            ? 'You are all caught up.'
            : `${unreadCount} unread update${unreadCount === 1 ? '' : 's'}`}
        </p>

        {items.length === 0 ? (
          <p className="notifications-panel__empty">
            Updates about your incidents and service requests will show up here.
          </p>
        ) : (
          <ul className="notifications-panel__list">
            {items.map((item) => (
              <li key={item.id}>
                <Link
                  to={item.ticketId ? `/requests/${encodeURIComponent(item.ticketId)}` : '/notifications'}
                  state={{ from: '/notifications' }}
                  className={`notifications-panel__item${
                    item.read ? '' : ' notifications-panel__item--unread'
                  }`}
                  onClick={() => {
                    if (!item.read) notifications?.markAsRead(item.id);
                    close();
                  }}
                >
                  <span className="notifications-panel__icon">{KIND_ICON[item.kind]}</span>
                  <span className="notifications-panel__text">
                    <span className="notifications-panel__title">{item.title}</span>
                    <span className="notifications-panel__message">{item.message}</span>
                    <span className="notifications-panel__time">
                      {formatRelative(item.createdAt)}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}

        <Link to="/notifications" className="notifications-panel__all" onClick={close}>
          View all notifications
        </Link>
      </HeaderPanel>
    </>
  );
};
