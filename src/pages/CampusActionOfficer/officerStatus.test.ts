import { describe, expect, it } from 'vitest';
import {
  officerStatus,
  statusClass,
  statusLabel,
  ticketAwaitsConfirmation,
  ticketIsClosed,
} from './officerStatus';

describe('statusLabel', () => {
  it('shows Resolved as awaiting the requester’s confirmation', () => {
    expect(statusLabel('Resolved')).toBe('Resolved – Awaiting Confirmation');
  });

  it('calls a resolved service request completed, and leaves an incident as resolved', () => {
    expect(statusLabel('Resolved', false, 'service')).toBe('Completed – Awaiting Confirmation');
    expect(statusLabel('Resolved', false, 'incident')).toBe('Resolved – Awaiting Confirmation');
    expect(statusLabel('Resolved', true, 'service')).toBe('Closed');
  });

  it('leaves the other statuses as they are', () => {
    expect(statusLabel('Pending')).toBe('Pending');
    expect(statusLabel('In Progress')).toBe('In Progress');
  });

  it('never calls a closed ticket awaiting confirmation', () => {
    expect(statusLabel('Resolved', true)).toBe('Closed');
    expect(statusLabel('Closed')).toBe('Closed');
  });

  it('keeps the style class keyed to the plain status', () => {
    expect(statusClass('Resolved')).toBe('gh-status resolved');
    expect(statusClass('In Progress')).toBe('gh-status inprogress');
    expect(statusClass('Closed')).toBe('gh-status closed');
  });
});

describe('ticketIsClosed', () => {
  it('reads the backend flag', () => {
    expect(ticketIsClosed({ status: 'RESOLVED', state: 'RESOLVED', closed: true })).toBe(true);
    expect(ticketIsClosed({ status: 'RESOLVED', state: 'RESOLVED', closed: false })).toBe(false);
  });

  it('falls back to the status when an older payload has no flag', () => {
    expect(ticketIsClosed({ status: 'CLOSED', state: 'CLOSED' })).toBe(true);
    expect(ticketIsClosed({ status: 'RESOLVED', state: 'RESOLVED' })).toBe(false);
  });

  it('keeps a closed ticket closed even when the status still says resolved', () => {
    expect(ticketIsClosed({ status: 'RESOLVED', state: 'RESOLVED', closed: true })).toBe(true);
  });
});

describe('ticketAwaitsConfirmation', () => {
  it('is true for a resolved ticket that is not closed', () => {
    expect(
      ticketAwaitsConfirmation({ status: 'RESOLVED', state: 'RESOLVED', closed: false }),
    ).toBe(true);
  });

  it('is false once the ticket is closed, whatever the status says', () => {
    expect(
      ticketAwaitsConfirmation({ status: 'RESOLVED', state: 'RESOLVED', closed: true }),
    ).toBe(false);
    expect(ticketAwaitsConfirmation({ status: 'CLOSED', state: 'CLOSED' })).toBe(false);
  });

  it('is false for a ticket that was never resolved', () => {
    expect(ticketAwaitsConfirmation({ status: 'IN_PROGRESS', state: 'IN_PROGRESS' })).toBe(false);
  });

  it('is false again after a reopen', () => {
    expect(ticketAwaitsConfirmation({ status: 'IN_PROGRESS', state: 'IN_PROGRESS' })).toBe(false);
    expect(officerStatus('IN_PROGRESS', 'IN_PROGRESS')).toBe('In Progress');
  });
});
