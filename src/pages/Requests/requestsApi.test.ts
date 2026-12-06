import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '../../api/client';
import { fetchRequestDetail, fetchRequests, kindFromTicketNumber } from './requestsApi';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('kindFromTicketNumber', () => {
  it('reads an incident from INC-', () => {
    expect(kindFromTicketNumber('INC-20261112-0033')).toBe('incident');
    expect(kindFromTicketNumber(' inc-20261112-0033 ')).toBe('incident');
  });

  it('reads a service request from REQ- or SRV-', () => {
    expect(kindFromTicketNumber('REQ-20261111-0004')).toBe('service');
    expect(kindFromTicketNumber('SRV-TEST-1')).toBe('service');
  });

  it('gives nothing for any other shape', () => {
    expect(kindFromTicketNumber('12345')).toBeUndefined();
  });
});

describe('fetchRequestDetail from a notification', () => {
  it('goes straight to the incident endpoint for an INC- number', async () => {
    const get = vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: {
        ticket_number: 'INC-20261112-0033',
        title: 'Core switch failure',
        status: 'OPEN',
        assigned_to_id: 17,
        assigned_to_name: 'Grace K.',
      },
    } as never);

    const ticket = await fetchRequestDetail({ id: 'INC-20261112-0033' });

    expect(ticket.id).toBe('INC-20261112-0033');
    expect(ticket.assignee).toMatchObject({
      name: 'Grace K.',
      initials: 'GK',
    });
    // One request, to the incident endpoint: no service request guessed first.
    expect(get).toHaveBeenCalledTimes(1);
    expect(String(get.mock.calls[0][0])).toContain('INC-20261112-0033');
    expect(String(get.mock.calls[0][0])).not.toContain('services');
  });

  it('goes straight to the service endpoint for a REQ- number', async () => {
    const get = vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: {
        ticketNumber: 'REQ-20261111-0004',
        title: 'Laptop repair',
        status: 'OPEN',
      },
    } as never);

    await fetchRequestDetail({ id: 'REQ-20261111-0004' });

    expect(get).toHaveBeenCalledTimes(1);
    expect(String(get.mock.calls[0][0])).toContain('REQ-20261111-0004');
  });
});

describe('a declined service request', () => {
  it('carries the reason the officer gave, so the requester can read why', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: {
        ticketNumber: 'REQ-20261111-0005',
        title: 'Bus for a trip',
        status: 'CLOSED',
        declined_at: '2026-12-02T10:00:00Z',
        decline_reason: 'The bus is booked for an exam trip that day.',
      },
    } as never);

    const ticket = await fetchRequestDetail({ id: 'REQ-20261111-0005' });

    expect(ticket.declineReason).toBe('The bus is booked for an exam trip that day.');
  });

  it('has no reason for a request that was not declined', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: {
        ticketNumber: 'REQ-20261111-0006',
        title: 'Laptop repair',
        status: 'CLOSED',
        declined_at: null,
        decline_reason: '',
      },
    } as never);

    const ticket = await fetchRequestDetail({ id: 'REQ-20261111-0006' });

    expect(ticket.declineReason).toBeUndefined();
  });
});

describe('fetchRequests counts', () => {
  const incident = (n: number) => ({
    ticket_number: `INC-20261119-${String(n).padStart(4, '0')}`,
    title: `Incident ${n}`,
    status: 'OPEN',
    created_at: `2026-11-19T10:${String(n).padStart(2, '0')}:00Z`,
  });

  it('counts the whole account, even when only a few tickets are shown', async () => {
    const get = vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (String(url).includes('incidents')) {
        return {
          data: { count: 12, results: Array.from({ length: 12 }, (_, i) => incident(i + 1)) },
        } as never;
      }
      return { data: { count: 0, results: [] } } as never;
    });

    const result = await fetchRequests({
      kind: 'all',
      scope: 'mine',
      status: 'all',
      priority: 'all',
      search: '',
      needsAction: false,
      page: 1,
      pageSize: 4,
    });

    // Four are shown, but the summary tiles describe all twelve.
    expect(result.items).toHaveLength(4);
    expect(result.counts.all).toBe(12);
    expect(result.total).toBe(12);
    // It always reads the backend's biggest window, never just the page asked for.
    for (const call of get.mock.calls) {
      expect((call[1] as { params: { page_size: number } }).params.page_size).toBe(100);
    }
  });
});
