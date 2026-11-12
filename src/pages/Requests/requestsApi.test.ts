import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '../../api/client';
import { fetchRequestDetail, kindFromTicketNumber } from './requestsApi';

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
      },
    } as never);

    const ticket = await fetchRequestDetail({ id: 'INC-20261112-0033' });

    expect(ticket.id).toBe('INC-20261112-0033');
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
