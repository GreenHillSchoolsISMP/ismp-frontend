import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Award,
  Bell,
  BellOff,
  CheckCheck,
  Megaphone,
  Ticket as TicketIcon,
  Trash2,
} from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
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

  /** A certificate update leads with its own button, so nothing is hunted for. */
  const openCertificate = (id: string, read: boolean) => {
    if (!read) markAsRead(id);
  };

  return (
    <div className="page-shell notifications-page">
      <PageHeader
        title="Notifications"
      />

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
                item.ticketId && !item.certificateNo ? ' is-openable' : ''
              }`}
            >
              <span className={`notification-card__icon notification-card__icon--${item.kind}`}>
                {KIND_ICON[item.kind]}
              </span>

              <div className="notification-card__body">
                <div className="notification-card__top">
                  <h2 className="notification-card__title">
                    {item.ticketId && !item.certificateNo ? (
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
                  {item.certificateNo && (
                    <Link
                      className="notification-card__cta"
                      to={`/certificates/${encodeURIComponent(item.certificateNo)}`}
                      onClick={() => openCertificate(item.id, item.read)}
                    >
                      <Award size={14} aria-hidden="true" />
                      Open certificate
                    </Link>
                  )}
                  {item.ticketId &&
                    (item.certificateNo ? (
                      // With the certificate as the main button, the ticket
                      // stays a plain second link.
                      <Link
                        className="notification-card__ticket"
                        to={`/requests/${encodeURIComponent(item.ticketId)}`}
                        state={{ from: '/notifications' }}
                      >
                        <TicketIcon size={13} aria-hidden="true" />
                        View ticket {item.ticketId}
                      </Link>
                    ) : (
                      <span className="notification-card__ticket">
                        <TicketIcon size={13} aria-hidden="true" />
                        View ticket {item.ticketId}
                      </span>
                    ))}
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
