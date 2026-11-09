import { describe, expect, it } from 'vitest';
import { saveTicketProgress } from './ticketProgress';
import type { RecentTicket } from '../types';

const ticket = (id: string, status: RecentTicket['status']): RecentTicket => ({
  id,
  title: 'Projector down',
  description: 'Second-period projector will not power on.',
  department: 'ICT',
  campus: 'Main Campus',
  priority: 'Medium',
  status,
  reportedBy: 'Mr. Kariuki',
  reportedOn: '2026-11-04',
});

const readSaved = (id: string) =>
  JSON.parse(window.localStorage.getItem('ismp.ticket-progress') ?? '[]').find(
    (entry: { ticketId: string }) => entry.ticketId === id
  );

// The store is a module singleton, so each case uses its own ticket id.
describe('saveTicketProgress', () => {
  it('records the status the ticket moved away from', () => {
    saveTicketProgress(ticket('INC-TEST-1001', 'Pending'), {
      status: 'In Progress',
    });

    const saved = readSaved('INC-TEST-1001');

    expect(saved.status).toBe('In Progress');
    expect(saved.previousStatus).toBe('Pending');
  });

  it('carries the earlier status forward when the status is unchanged', () => {
    const id = 'INC-TEST-1002';
    saveTicketProgress(ticket(id, 'Pending'), { status: 'In Progress' });
    saveTicketProgress(ticket(id, 'Pending'), { assigneeId: 'officer-1' });

    const saved = readSaved(id);

    expect(saved.status).toBe('In Progress');
    expect(saved.previousStatus).toBe('Pending');
    expect(saved.assigneeId).toBe('officer-1');
  });

  it('leaves no previous status when the status never moved', () => {
    const id = 'INC-TEST-1003';
    saveTicketProgress(ticket(id, 'Pending'), { assigneeId: 'officer-2' });

    const saved = readSaved(id);

    expect(saved.status).toBe('Pending');
    expect(saved.previousStatus).toBeUndefined();
  });
});
