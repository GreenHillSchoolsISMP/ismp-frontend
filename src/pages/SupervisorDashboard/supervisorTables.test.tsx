import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '../../api/client';
import { RoleProvider } from '../../test/RoleProvider';
import { SupervisorDashboard } from './supervisorDashboard';
import { QueueListPage } from './QueueListPage';
import { queueAnswer, queueItem, serviceItem } from './queueFixtures';

const summary = {
  total: 2,
  suggested_for_me: 0,
  sla_breached: 1,
  sla_at_risk: 0,
  resolved_today: 0,
  states: [
    { state: 'OPEN', label: 'Open', count: 2 },
    { state: 'IN_PROGRESS', label: 'In Progress', count: 0 },
    { state: 'RESOLVED', label: 'Resolved', count: 0 },
    { state: 'CLOSED', label: 'Closed', count: 0 },
  ],
};

const activeAnswer = queueAnswer([
  queueItem({
    ticket_number: 'INC-A1',
    title: 'Projector failure',
    assigned_to_id: 7,
    assigned_to_name: 'Ann Officer',
    sla_remaining_minutes: -30,
  }),
  ...Array.from({ length: 6 }, (_, index) =>
    queueItem({
      ticket_number: `INC-A${index + 2}`,
      title: `Incident ${index + 2}`,
    })
  ),
], 25);

const requestsAnswer = queueAnswer(
  [
    serviceItem({ ticket_number: 'REQ-R1', title: 'Book a bus' }),
    ...Array.from({ length: 6 }, (_, index) =>
      serviceItem({
        ticket_number: `REQ-R${index + 2}`,
        title: `Service request ${index + 2}`,
      })
    ),
  ],
  12
);

function mockServer(isHealthy: () => boolean) {
  const spy = vi.spyOn(apiClient, 'get').mockImplementation((async (
    url: string,
    config?: { params?: { kind?: string } }
  ) => {
    if (!isHealthy()) throw new Error('offline');
    if (url === '/technician/queue/summary/') return { data: summary };
    if (url === '/technician/queue/') {
      return {
        data: config?.params?.kind === 'service' ? requestsAnswer : activeAnswer,
      };
    }
    throw new Error('not mocked in this test');
  }) as never);
  return spy;
}

function Where() {
  const location = useLocation();
  const state = location.state as { from?: string; ticket?: { id: string } } | null;
  return (
    <div data-testid="where">
      {location.pathname}|{state?.from}|{state?.ticket?.id}
    </div>
  );
}

function renderDashboard() {
  return render(
    <MemoryRouter initialEntries={['/dashboard']}>
      <RoleProvider role="Department Supervisor">
        <Routes>
          <Route path="/dashboard" element={<SupervisorDashboard />} />
          <Route path="/dashboard/all-incidents" element={<Where />} />
          <Route path="/dashboard/all-requests" element={<QueueListPage kind="service" />} />
          <Route path="/requests/:ticketId" element={<Where />} />
        </Routes>
      </RoleProvider>
    </MemoryRouter>
  );
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Supervisor dashboard tables', () => {
  it('list the incidents and service requests the server returned', async () => {
    mockServer(() => true);
    renderDashboard();

    const active = await screen.findByTestId('incident-row-INC-A1');
    expect(within(active).getByText('Projector failure')).toBeInTheDocument();
    expect(within(active).getByText('Ann Officer')).toBeInTheDocument();
    expect(screen.getByTestId('priority-INC-A1')).toHaveTextContent('Critical');
    expect(screen.getByTestId('sla-INC-A1')).toHaveTextContent('Breached');
    expect(screen.getByTestId('active-incident-count')).toHaveTextContent('25');
    expect(screen.getByTestId('active-incident-count')).toHaveAccessibleName(
      '25 active incidents'
    );
    expect(screen.getAllByTestId(/^incident-row-/)).toHaveLength(5);
    expect(screen.queryByTestId('incident-row-INC-A6')).not.toBeInTheDocument();

    const request = await screen.findByTestId('request-row-REQ-R1');
    expect(within(request).getByText('Book a bus')).toBeInTheDocument();
    expect(within(request).getByText('Bus booking')).toBeInTheDocument();
    expect(within(request).getByText('Esther W.')).toBeInTheDocument();
    expect(screen.getByTestId('recent-request-count')).toHaveTextContent('12');
    expect(screen.getByTestId('recent-request-count')).toHaveAccessibleName(
      '12 service requests'
    );
    expect(screen.getAllByTestId(/^request-row-/)).toHaveLength(5);
    expect(screen.queryByTestId('request-row-REQ-R6')).not.toBeInTheDocument();
  });

  it('asks the server for incidents and for service requests separately', async () => {
    const spy = mockServer(() => true);
    renderDashboard();
    await screen.findByTestId('request-row-REQ-R1');

    const asked = spy.mock.calls
      .filter(([url]) => url === '/technician/queue/')
      .map(([, config]) => (config as { params: { kind: string } }).params.kind);
    expect(asked).toContain('incident');
    expect(asked).toContain('service');
    expect(
      spy.mock.calls.find(
        ([url, config]) =>
          url === '/technician/queue/' &&
          (config as { params: { kind: string } }).params.kind === 'incident'
      )?.[1]
    ).toMatchObject({ params: { page_size: 5 } });
    expect(
      spy.mock.calls.find(
        ([url, config]) =>
          url === '/technician/queue/' &&
          (config as { params: { kind: string } }).params.kind === 'service'
      )?.[1]
    ).toMatchObject({ params: { page_size: 5 } });
  });

  it('call the second table Recent Service Requests, not Recent Tickets', async () => {
    mockServer(() => true);
    renderDashboard();
    await screen.findByTestId('request-row-REQ-R1');

    expect(
      screen.getByRole('heading', { name: 'Recent Service Requests' })
    ).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Recent Tickets' })).not.toBeInTheDocument();
  });

  it('no longer show the made-up sample tickets', async () => {
    mockServer(() => true);
    renderDashboard();
    await screen.findByTestId('incident-row-INC-A1');

    expect(screen.queryByText('INC-20261104-0017')).not.toBeInTheDocument();
  });

  it('open the full lists from the View all links', async () => {
    mockServer(() => true);
    renderDashboard();
    await screen.findByTestId('request-row-REQ-R1');

    fireEvent.click(screen.getByTestId('view-all-requests'));
    expect(await screen.findByRole('heading', { name: 'All service requests' }))
      .toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Executive Overview' }))
      .not.toBeInTheDocument();

    cleanup();
    renderDashboard();
    await screen.findByTestId('incident-row-INC-A1');
    fireEvent.click(screen.getByTestId('view-all-incidents'));
    expect(screen.getByTestId('where')).toHaveTextContent('/dashboard/all-incidents');
  });

  it('open a service request and remember the dashboard as the way back', async () => {
    mockServer(() => true);
    renderDashboard();

    fireEvent.click(await screen.findByTestId('request-open-REQ-R1'));

    expect(screen.getByTestId('where')).toHaveTextContent(
      '/requests/REQ-R1|/dashboard|REQ-R1'
    );
  });

  it('say they could not load, and load on Retry', async () => {
    let healthy = false;
    mockServer(() => healthy);
    renderDashboard();

    expect(await screen.findByRole('alert')).toHaveTextContent(/Could not load tickets/);

    healthy = true;
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    expect(await screen.findByTestId('incident-row-INC-A1')).toBeInTheDocument();
    expect(await screen.findByTestId('request-row-REQ-R1')).toBeInTheDocument();
  });
});