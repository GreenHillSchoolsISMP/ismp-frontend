import { describe, expect, it } from 'vitest';
import { statusClass, statusLabel } from './officerStatus';

describe('statusLabel', () => {
  it('shows Resolved as awaiting the requester’s confirmation', () => {
    expect(statusLabel('Resolved')).toBe('Resolved – Awaiting Confirmation');
  });

  it('leaves the other statuses as they are', () => {
    expect(statusLabel('Pending')).toBe('Pending');
    expect(statusLabel('In Progress')).toBe('In Progress');
  });

  it('keeps the style class keyed to the plain status', () => {
    expect(statusClass('Resolved')).toBe('gh-status resolved');
    expect(statusClass('In Progress')).toBe('gh-status inprogress');
  });
});
