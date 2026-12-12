import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import type { ServiceEscalationDto } from '../../api/escalations';
import { ServiceEscalationsPanel } from './ServiceEscalationsPanel';

const fetchAllServiceEscalations = vi.fn();
const acknowledgeServiceEscalation = vi.fn();

vi.mock('../../api/escalations', () => ({
  fetchAllServiceEscalations: (...args: unknown[]) => fetchAllServiceEscalations(...args),
  acknowledgeServiceEscalation: (...args: unknown[]) =>
    acknowledgeServiceEscalation(...args),
}));

const SETTLE = { timeout: 15_000 };
vi.setConfig({ testTimeout: 30_000 });

const escalation = (overrides: Partial<ServiceEscalationDto> = {}): ServiceEscalationDto => ({
  id: 5,
  ticket_number: 'SRV-20261211-0003',
  title: 'Fit a socket in the staff room',
  status: 'OPEN',
  campus: 'Greenhill Kibuli',
  department: 'Facilities Management',
  assignee_name: '',
  unpicked_since: '2026-12-10T08:00:00Z',
  unpicked_episode: 1,
  created_at: '2026-12-11T08:00:00Z',
  notifications_sent_at: '2026-12-11T08:01:00Z',
  acknowledged: false,
  acknowledged_at: null,
  acknowledged_by_id: null,
  ...overrides,
});

const page = (results: ServiceEscalationDto[]) => ({
  count: results.length,
  next: null,
  previous: null,
  results,
});

const renderPanel = (onMessage = vi.fn()) => {
  render(
    <MemoryRouter>
      <ServiceEscalationsPanel onMessage={onMessage} />
    </MemoryRouter>
  );
  return onMessage;
};

describe('Service request escalations', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
  afterEach(cleanup);

  it('lists the requests nobody picked up, and says when nobody has one', async () => {
    fetchAllServiceEscalations.mockResolvedValue(
      page([
        escalation(),
        escalation({
          id: 6,
          ticket_number: 'SRV-20261211-0004',
          assignee_name: 'Officer Otto',
        }),
      ])
    );
    renderPanel();

    const first = await screen.findByTestId('service-escalation-row-SRV-20261211-0003', {}, SETTLE);
    expect(first).toHaveTextContent('Fit a socket in the staff room');
    expect(first).toHaveTextContent('Greenhill Kibuli');
    expect(first).toHaveTextContent('Nobody');
    expect(screen.getByTestId('service-escalation-row-SRV-20261211-0004')).toHaveTextContent(
      'Officer Otto'
    );
  });

  it('acknowledges an escalation and shows it as acknowledged', async () => {
    fetchAllServiceEscalations.mockResolvedValue(page([escalation()]));
    acknowledgeServiceEscalation.mockResolvedValue(
      escalation({
        acknowledged: true,
        acknowledged_at: '2026-12-12T09:00:00Z',
        acknowledged_by_id: 7,
      })
    );
    const onMessage = renderPanel();

    fireEvent.click(await screen.findByTestId('service-escalation-ack-SRV-20261211-0003', {}, SETTLE));

    await waitFor(() => expect(acknowledgeServiceEscalation).toHaveBeenCalledWith(5), SETTLE);
    expect(await screen.findByTestId('service-escalation-acked-SRV-20261211-0003')).toBeInTheDocument();
    expect(screen.queryByTestId('service-escalation-ack-SRV-20261211-0003')).not.toBeInTheDocument();
    expect(onMessage).toHaveBeenCalledWith('SRV-20261211-0003 acknowledged');
  });

  it('keeps the button and says so when the server refuses', async () => {
    fetchAllServiceEscalations.mockResolvedValue(page([escalation()]));
    acknowledgeServiceEscalation.mockRejectedValue(new Error('Already acknowledged.'));
    const onMessage = renderPanel();

    fireEvent.click(await screen.findByTestId('service-escalation-ack-SRV-20261211-0003', {}, SETTLE));

    await waitFor(() => expect(onMessage).toHaveBeenCalled(), SETTLE);
    expect(onMessage.mock.calls[0][1]).toBe('error');
    expect(screen.getByTestId('service-escalation-ack-SRV-20261211-0003')).toBeInTheDocument();
  });

  it('says when nothing has waited too long', async () => {
    fetchAllServiceEscalations.mockResolvedValue(page([]));
    renderPanel();
    expect(await screen.findByTestId('service-escalations-empty', {}, SETTLE)).toBeInTheDocument();
  });

  it('offers another try when the list cannot load', async () => {
    fetchAllServiceEscalations.mockRejectedValueOnce(new Error('offline'));
    fetchAllServiceEscalations.mockResolvedValue(page([escalation()]));
    renderPanel();

    fireEvent.click(
      await screen.findByRole('button', { name: 'Retry' }, SETTLE)
    );

    expect(
      await screen.findByTestId('service-escalation-row-SRV-20261211-0003', {}, SETTLE)
    ).toBeInTheDocument();
    expect(fetchAllServiceEscalations).toHaveBeenCalledTimes(2);
  });
});
