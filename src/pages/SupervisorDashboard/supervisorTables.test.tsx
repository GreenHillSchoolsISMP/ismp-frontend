import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '../../api/client';
import { RoleProvider } from '../../test/RoleProvider';
import { SupervisorDashboard } from './supervisorDashboard';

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

function queueItem(overrides: Record<string, unknown>) {
  return {
    kind: 'incident',
    status: 'OPEN',
    state: 'OPEN',
    state_label: 'Open',
    priority: 'P1',
    sla: '4 hours',
    required_by: null,
    category: 'IT',
    subcategory: 'Projector',
    location: 'Hall B',
    campus_id: 1,
    campus: 'Kibuli',
    department_id: 1,
    department: 'ICT',
    reported_by: 'Esther W.',
    assigned_to_id: null,
    assigned_to_name: '',
    accepted_at: null,
    auto_assigned: false,
    routing_reason: '',
    picked_up: false,
    suggested_for_me: false,
    suggested_for: [],
    was_reopened: false,
    created_at: new Date().toISOString(),
    age_days: 0,
    current_escalation_tier: null,
    sla_clock: 'running',
    sla_remaining_minutes: 120,
    sla_percent_elapsed: 10,
    ...overrides,
  };
}

const activeAnswer = {
  count: 1,
  scope: { role: 'Administrator', campus: null, department: null },
  results: [
    queueItem({
      ticket_number: 'INC-A1',
      title: 'Projector failure',
      assigned_to_id: 7,
      assigned_to_name: 'Ann Officer',
      sla_remaining_minutes: -30,
    }),
  ],
};

const recentAnswer = {
  count: 1,
  scope: { role: 'Administrator', campus: null, department: null },
  results: [
    queueItem({
      ticket_number: 'INC-R1',
      title: 'Library Wi-Fi dropping',
      priority: 'P2',
      status: 'IN_PROGRESS',
      state: 'IN_PROGRESS',
      state_label: 'In Progress',
    }),
  ],
};

function mockServer(isHealthy: () => boolean) {
  vi.spyOn(apiClient, 'get').mockImplementation((async (
    url: string,
    config?: { params?: { ordering?: string } }
  ) => {
    if (!isHealthy()) throw new Error('offline');
    if (url === '/technician/queue/summary/') return { data: summary };
    if (url === '/technician/queue/') {
      return {
        data: config?.params?.ordering === 'priority' ? activeAnswer : recentAnswer,
      };
    }
    throw new Error('not mocked in this test');
  }) as never);
}

function renderDashboard() {
  return render(
    <MemoryRouter initialEntries={['/dashboard']}>
      <RoleProvider role="Department Supervisor">
        <Routes>
          <Route path="/dashboard" element={<SupervisorDashboard />} />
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
  it('list the tickets the server returned', async () => {
    mockServer(() => true);
    renderDashboard();

    const active = await screen.findByTestId('incident-row-INC-A1');
    expect(within(active).getByText('Projector failure')).toBeInTheDocument();
    expect(within(active).getByText('Ann Officer')).toBeInTheDocument();
    expect(screen.getByTestId('priority-INC-A1')).toHaveTextContent('Critical');
    expect(screen.getByTestId('sla-INC-A1')).toHaveTextContent('Breached');

    const recent = await screen.findByTestId('recent-row-INC-R1');
    expect(within(recent).getByText('Library Wi-Fi dropping')).toBeInTheDocument();
    expect(within(recent).getByText('Esther W.')).toBeInTheDocument();
  });

  it('no longer show the made-up sample tickets', async () => {
    mockServer(() => true);
    renderDashboard();
    await screen.findByTestId('incident-row-INC-A1');

    expect(screen.queryByText('INC-20261104-0017')).not.toBeInTheDocument();
  });

  it('say they could not load, and load on Retry', async () => {
    let healthy = false;
    mockServer(() => healthy);
    renderDashboard();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /Could not load tickets/
    );

    healthy = true;
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    expect(await screen.findByTestId('incident-row-INC-A1')).toBeInTheDocument();
  });
});