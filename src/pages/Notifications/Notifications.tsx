import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  BellOff,
  CheckCheck,
  Megaphone,
  Ticket as TicketIcon,
  Trash2,
} from 'lucide-react';
import { AppHeader } from '../../components/AppHeader';
import { BottomNav } from '../../components/BottomNav';
import { useNotifications } from '../../context/AppDataContext';
import type { NotificationKind } from '../../context/AppDataContext';
import { formatRelative } from '../../utils/format';
import './Notifications.css';

const KIND_ICON: Record<NotificationKind, React.ReactNode> = {
  ticket: <TicketIcon size={17} aria-hidden="true" />,
  reminder: <AlertTriangle size={17} aria-hidden="true" />,
  announcement: <Megaphone size={17} aria-hidden="true" />,
};

export const Notifications: React.FC = () => {
  const navigate = useNavigate();
  const {
    notifications,
    unreadCount,
    markAsRead,
    markAllAsRead,
    clearAll,
  } = useNotifications();

  /** Opens the ticket the notification is about; the card counts as read. */
  const openTicket = (id: string, ticketId: string, read: boolean) => {
    if (!read) markAsRead(id);
    // The full details page loads the ticket from the server, so it opens for
    // any ticket number, not only ones already on this device.
    navigate(`/requests/${encodeURIComponent(ticketId)}`, {
      state: { from: '/notifications' },
    });
  };

  return (
    <div className="page-shell notifications-page">
      <AppHeader />

      <header className="notifications-head">
        <h1 className="page-title">Notifications</h1>
        <p className="page-subtitle">
          {unreadCount === 0
            ? 'You are all caught up.'
            : `${unreadCount} unread update${unreadCount === 1 ? '' : 's'}.`}
        </p>

        {notifications.length > 0 && (
          <div className="notifications-actions">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={markAllAsRead}
              disabled={unreadCount === 0}
            >
              <CheckCheck size={16} aria-hidden="true" />
              Mark all as read
            </button>
            <button type="button" className="btn btn-ghost" onClick={clearAll}>
              <Trash2 size={16} aria-hidden="true" />
              Clear all
            </button>
          </div>
        )}
      </header>

      {notifications.length === 0 ? (
        <div className="empty-state">
          <BellOff size={26} aria-hidden="true" />
          <h3>No notifications</h3>
          <p>
            Updates about your incidents and service requests will show up here.
          </p>
        </div>
      ) : (
        <ul className="notification-list">
          {notifications.map((item) => (
            <li
              key={item.id}
              className={`notification-card${item.read ? '' : ' is-unread'}${
                item.ticketId ? ' is-openable' : ''
              }`}
            >
              <span className={`notification-card__icon notification-card__icon--${item.kind}`}>
                {KIND_ICON[item.kind]}
              </span>

              <div className="notification-card__body">
                <div className="notification-card__top">
                  <h2 className="notification-card__title">
                    {item.ticketId ? (
                      // Stretched over the whole card, so a click anywhere on it
                      // opens the ticket, and keyboard users get one real button.
                      <button
                        type="button"
                        className="notification-card__open"
                        onClick={() => openTicket(item.id, item.ticketId!, item.read)}
                      >
                        {item.title}
                      </button>
                    ) : (
                      item.title
                    )}
                  </h2>
                  <span className="notification-card__time">
                    {formatRelative(item.createdAt)}
                  </span>
                </div>
                <p className="notification-card__message">{item.message}</p>
                <div className="notification-card__actions">
                  {item.ticketId && (
                    <span className="notification-card__ticket">
                      <TicketIcon size={13} aria-hidden="true" />
                      View ticket {item.ticketId}
                    </span>
                  )}
                  {!item.read && (
                    <button
                      type="button"
                      className="notification-card__mark"
                      onClick={() => markAsRead(item.id)}
                    >
                      <Bell size={13} aria-hidden="true" />
                      Mark as read
                    </button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <BottomNav />
    </div>
  );
};

export default Notifications;
