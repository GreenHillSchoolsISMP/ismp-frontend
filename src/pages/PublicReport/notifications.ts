import type { NotificationPrefKey } from '../../api/publicReport';

/**
 * The words on the notification settings screen, kept beside the switches they
 * describe so the copy can be read and changed in one place.
 */

/** One switch: what it is called, and the line of explanation under it. */
export interface NotificationToggleCopy {
  key: NotificationPrefKey;
  label: string;
  hint: string;
}

/** The moments worth a message, in the order they are offered. */
export const NOTIFICATION_EVENTS: readonly NotificationToggleCopy[] = [
  {
    key: 'status',
    label: 'The status changes',
    hint: 'e.g. work starts or it goes on hold',
  },
  {
    key: 'info',
    label: 'The team needs more information',
    hint: 'So you can reply quickly',
  },
  {
    key: 'resolved',
    label: "It's resolved",
    hint: 'With a short summary of what was done',
  },
];

/** An anonymous report carries no contact details, so there is nothing to send. */
export const ANONYMOUS_NOTIFICATIONS_MESSAGE =
  "Notifications aren't available for anonymous reports because we don't have your contact details. You can check progress any time with your ticket number and tracking code.";

/** Shown while the backend has not shipped the settings endpoints yet. */
export const NOT_AVAILABLE_MESSAGE =
  "This isn't available yet, please try again later.";

/** The confirmation that the switches were stored. */
export const NOTIFICATION_SAVED_MESSAGE = 'Notification settings saved.';

/** Shown instead of the switches while notifications are switched off. */
export const NOTIFICATIONS_SOON_MESSAGE =
  'Getting updates by SMS, WhatsApp or email is coming soon. Keep your ticket number and check progress with Track your report.';

/** How long that confirmation stays on screen. */
export const NOTIFICATION_SAVED_MS = 3000;
