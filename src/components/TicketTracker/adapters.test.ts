import { describe, expect, it } from 'vitest';
import type { PublicReportTicket } from '../../api/publicReport';
import type { VerifiedPublicReportTicket } from '../../api/publicTracking';
import type { Ticket } from '../../context/AppDataContext';
import {
  fromPublicTrack,
  fromStaffTicket,
  toStaffTicketStage,
  toTicketStage,
} from './adapters';

const PUBLIC_TICKET: PublicReportTicket = {
  ticketNumber: 'INC-20261102-0008',
  title: 'Socket sparks in Science Lab',
  status: 'In Progress',
  progressMessage: 'An electrician has been assigned.',
  department: 'ICT / Technology',
  category: 'Electrical',
  campus: 'GreenHill Main Campus',
  lastUpdated: '2026-11-02T10:15:00.000Z',
};

const STAFF_TICKET: Ticket = {
  id: 'INC-20261102-0004',
  kind: 'incident',
  categoryId: '42',
  categoryName: 'Access Control',
  title: 'Broken door lock',
  subcategory: 'Electrical',
  location: 'Science Lab',
  description: 'Socket sparks.',
  campus: 'GreenHill Main Campus',
  status: 'In Progress',
  createdAt: '2026-11-02T09:30:00.000Z',
  assignee: {
    name: 'Ama Mensah',
    role: 'Facilities officer',
    team: 'ICT / Technology',
  },
  attachments: [{ name: 'photo.jpg', size: 2048, type: 'image/jpeg' }],
};

describe('toTicketStage', () => {
  it('maps every backend spelling onto one of the five steps', () => {
    expect(toTicketStage('Reported')).toBe('Reported');
    expect(toTicketStage('In Progress')).toBe('In progress');
    expect(toTicketStage('ASSIGNED')).toBe('In progress');
    expect(toTicketStage('On Hold')).toBe('On hold');
    expect(toTicketStage('Resolved')).toBe('Resolved');
    expect(toTicketStage('COMPLETED')).toBe('Resolved');
    expect(toTicketStage('Closed')).toBe('Closed');
  });

  it('treats awaiting info and pending parts as on hold', () => {
    expect(toTicketStage('Awaiting Info')).toBe('On hold');
    expect(toTicketStage('awaiting_information')).toBe('On hold');
    expect(toTicketStage('Pending Parts')).toBe('On hold');
  });

  it('falls back to reported for wording it does not know', () => {
    expect(toTicketStage('Something new')).toBe('Reported');
  });
});

describe('toStaffTicketStage', () => {
  it('keeps a closed ticket on the fifth step', () => {
    expect(toStaffTicketStage('CLOSED')).toBe('Closed');
    expect(toStaffTicketStage('closed')).toBe('Closed');
  });

  it('maps the other backend spellings exactly like the public tracker', () => {
    expect(toStaffTicketStage('RESOLVED')).toBe('Resolved');
    expect(toStaffTicketStage('IN_PROGRESS')).toBe('In progress');
    expect(toStaffTicketStage('PENDING')).toBe('On hold');
    expect(toStaffTicketStage('OPEN')).toBe('Reported');
  });
});

describe('fromPublicTrack', () => {
  it('maps only the fields the public card may show', () => {
    const view = fromPublicTrack(PUBLIC_TICKET);

    expect(view).toMatchObject({
      ticketNumber: 'INC-20261102-0008',
      title: 'Socket sparks in Science Lab',
      status: 'In progress',
      kind: 'incident',
      department: 'ICT / Technology',
      category: 'Electrical',
      campus: 'GreenHill Main Campus',
    });
    expect(view.updates).toHaveLength(1);
    expect(view.updates[0]?.message).toBe('An electrician has been assigned.');
    expect(view.attachments).toEqual([]);
    expect(view.assignee).toBeUndefined();
    expect(view.reportedBy).toBeUndefined();
    expect(view.priority).toBeUndefined();
    expect(view.description).toBeUndefined();
    expect(view.location).toBeUndefined();
  });

  it('maps verified public stage dates and the safe update timeline', () => {
    const ticket: VerifiedPublicReportTicket = {
      ...PUBLIC_TICKET,
      stageDates: {
        open: '2026-10-01T09:00:00Z',
        in_progress: '2026-10-02T09:00:00Z',
        pending: null,
        pending_parts: null,
        resolved: null,
        closed: null,
      },
      updates: [
        { label: 'Accepted by the technician', at: '2026-10-02T09:00:00Z' },
        { label: 'Received', at: '2026-10-01T09:00:00Z' },
      ],
    };

    const view = fromPublicTrack(ticket);

    expect(view.stageDates).toEqual({
      Reported: '2026-10-01T09:00:00Z',
      'In progress': '2026-10-02T09:00:00Z',
    });
    expect(view.updates).toEqual([
      {
        id: 'public-0',
        message: 'Accepted by the technician',
        at: '2026-10-02T09:00:00Z',
      },
      {
        id: 'public-1',
        message: 'Received',
        at: '2026-10-01T09:00:00Z',
      },
    ]);
  });

  it('ignores staff-only fields even when the response carries them', () => {
    const response = {
      ...PUBLIC_TICKET,
      priority: 'High',
      sla: '4 hours',
      location: 'Science Lab',
      description: 'Internal detail',
      officer: { name: 'Ama Mensah' },
      reporterPhone: '024 000 0000',
      internalNotes: 'Do not share',
    } as PublicReportTicket;

    const view = fromPublicTrack(response);

    expect(view.priority).toBeUndefined();
    expect(view.description).toBeUndefined();
    expect(view.location).toBeUndefined();
    expect(view.assignee).toBeUndefined();
    expect(JSON.stringify(view)).not.toContain('024 000 0000');
    expect(JSON.stringify(view)).not.toContain('Do not share');
  });

  it('hides a numeric category id instead of showing it', () => {
    const view = fromPublicTrack({ ...PUBLIC_TICKET, category: '42' });
    expect(view.category).toBeUndefined();
  });

  it('keeps a REQ number a service request', () => {
    const view = fromPublicTrack({
      ...PUBLIC_TICKET,
      ticketNumber: 'REQ-20261030-0002',
    });
    expect(view.kind).toBe('service');
  });

  it('keeps a closed ticket on its own Closed step, after Resolved', () => {
    const view = fromPublicTrack({ ...PUBLIC_TICKET, status: 'CLOSED' });
    expect(view.status).toBe('Closed');
  });
});

describe('fromStaffTicket', () => {
  it('maps the staff fields the tracker shows', () => {
    const view = fromStaffTicket(STAFF_TICKET);

    expect(view).toMatchObject({
      ticketNumber: 'INC-20261102-0004',
      title: 'Broken door lock',
      status: 'In progress',
      kind: 'incident',
      category: 'Access Control',
      subcategory: 'Electrical',
      campus: 'GreenHill Main Campus',
      location: 'Science Lab',
      description: 'Socket sparks.',
      department: 'ICT / Technology',
    });
    expect(view.assignee).toEqual({
      name: 'Ama Mensah',
      role: 'Facilities officer',
      department: 'ICT / Technology',
    });
    expect(view.attachments).toEqual([
      { name: 'photo.jpg', size: 2048, type: 'image/jpeg' },
    ]);
    expect(view.attachmentCount).toBe(1);
    expect(view.stageDates?.Reported).toBe(STAFF_TICKET.createdAt);
  });

  it('prefers a supplied category name and never falls back to the id', () => {
    const withName = fromStaffTicket(STAFF_TICKET, {
      category: 'Access Control',
    });
    expect(withName.category).toBe('Access Control');

    const unknown = fromStaffTicket({ ...STAFF_TICKET, categoryName: '42' });
    expect(unknown.category).toBeUndefined();

    const numericName = fromStaffTicket(STAFF_TICKET, { category: '42' });
    expect(numericName.category).toBe('Access Control');
  });

  it('maps a REQ ticket as a service request', () => {
    const view = fromStaffTicket({
      ...STAFF_TICKET,
      id: 'REQ-20261104-0020',
      kind: 'service',
    });
    expect(view.kind).toBe('service');
    expect(view.ticketNumber).toBe('REQ-20261104-0020');
  });

  it('leaves out values the data does not provide', () => {
    const view = fromStaffTicket({
      ...STAFF_TICKET,
      assignee: undefined,
      attachments: undefined,
      subcategory: '',
      description: '',
    });

    expect(view.assignee).toBeUndefined();
    expect(view.reportedBy).toBeUndefined();
    expect(view.priority).toBeUndefined();
    expect(view.subcategory).toBeUndefined();
    expect(view.description).toBeUndefined();
    expect(view.attachments).toEqual([]);
    expect(view.attachmentCount).toBeUndefined();
    expect(view.department).toBeUndefined();
  });

  it('takes reporter, priority and stage dates when the page has them', () => {
    const view = fromStaffTicket(STAFF_TICKET, {
      reportedBy: { name: 'Kofi Boateng', role: 'Student' },
      priority: 'High',
      stageDates: {
        Reported: '2026-11-02T09:30:00.000Z',
        'In progress': '2026-11-02T10:00:00.000Z',
      },
      lastUpdated: '2026-11-02T11:00:00.000Z',
    });

    expect(view.reportedBy).toEqual({ name: 'Kofi Boateng', role: 'Student' });
    expect(view.priority).toBe('High');
    expect(view.stageDates?.['In progress']).toBe('2026-11-02T10:00:00.000Z');
    expect(view.lastUpdated).toBe('2026-11-02T11:00:00.000Z');
  });

  it('sorts updates newest first and drops empty ones', () => {
    const view = fromStaffTicket(STAFF_TICKET, {
      updates: [
        { id: 'a', message: 'First', createdAt: '2026-11-02T09:00:00.000Z' },
        { id: 'b', message: 'Second', createdAt: '2026-11-02T11:00:00.000Z' },
        { id: 'c', message: '   ' },
      ],
    });

    expect(view.updates.map((update) => update.message)).toEqual([
      'Second',
      'First',
    ]);
    expect(view.lastUpdated).toBe('2026-11-02T11:00:00.000Z');
  });

  it('ignores timestamps the browser cannot read', () => {
    const view = fromStaffTicket(STAFF_TICKET, {
      lastUpdated: 'not a date',
      stageDates: { 'In progress': 'still not a date' },
    });
    expect(view.lastUpdated).toBeUndefined();
    expect(view.stageDates?.['In progress']).toBeUndefined();
  });

  it('uses the backend status so a closed ticket stays closed', () => {
    const view = fromStaffTicket({
      ...STAFF_TICKET,
      status: 'Resolved',
      rawStatus: 'CLOSED',
    });

    expect(view.status).toBe('Closed');
  });
});
