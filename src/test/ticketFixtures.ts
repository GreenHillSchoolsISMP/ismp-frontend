import type { Ticket } from '../context/AppDataContext';

const DAY = 86_400_000;

/**
 * A ticket exactly as the report form leaves it on the device. Tests seed it
 * into `localStorage` because the ticket list is normally owned by the API.
 */
export const SUBMITTED_TICKET: Ticket = {
  id: 'INC-20261102-0004',
  kind: 'incident',
  categoryId: 'ict',
  categoryName: 'ICT / Technology',
  title: 'Projector will not power on',
  subcategory: 'Classroom Tech / A/V',
  location: 'Classroom 2A',
  description:
    'The ceiling-mounted projector in Classroom 2A does not switch on at all.',
  campus: 'GreenHill Main Campus',
  status: 'In Progress',
  createdAt: new Date(Date.now() - 2 * DAY).toISOString(),
  attachments: [
    { name: 'projector-light.jpg', size: 184_320, type: 'image/jpeg' },
  ],
};

export const SUBMITTED_SERVICE_TICKET: Ticket = {
  id: 'REQ-20261104-0020',
  kind: 'service',
  categoryId: '35',
  categoryName: 'Access Control',
  title: 'New staff ID badge',
  subcategory: 'New ID Badge',
  location: 'Administration block',
  description: 'Replacement for a damaged badge.',
  campus: 'GreenHill Main Campus',
  requiredBy: new Date(Date.now() + DAY).toISOString(),
  status: 'Received',
  createdAt: new Date().toISOString(),
};

/** Puts a ticket in the same place the app caches the backend's list. */
export function seedTickets(tickets: Ticket[] = [SUBMITTED_TICKET]) {
  window.localStorage.setItem('ismp.tickets', JSON.stringify(tickets));
}
