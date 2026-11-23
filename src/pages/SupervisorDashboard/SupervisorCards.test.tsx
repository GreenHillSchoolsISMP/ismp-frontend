import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '../../api/client';
import { RoleProvider } from '../../test/RoleProvider';
import { SupervisorDashboard } from './supervisorDashboard';

const SUMMARY_URL = '/technician/queue/summary/';

const summary = {
  total: 26,
  suggested_for_me: 0,
  sla_breached: 3,
  sla_at_risk: 2,
  resolved_today: 4,
  states: [
    { state: 'OPEN', label: 'Open', count: 7 },
    { state: 'IN_PROGRESS', label: 'In Progress', count: 5 },
    { state: 'RESOLVED', label: 'Resolved', count: 12 },
    { state: 'CLOSED', label: 'Closed', count: 2 },
  ],
};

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

describe('Supervisor dashboard cards', () => {
  it('show the numbers the server counted', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation((async (url: string) => {
      if (url === SUMMARY_URL) return { data: summary };
      throw new Error('not mocked in this test');
    }) as never);

    renderDashboard();

    const card = (name: string) => screen.getByTestId(`metric-${name}`);
    expect(await within(card('active-tickets')).findByText('12')).toBeInTheDocument();
    expect(within(card('sla-breached')).getByText('3')).toBeInTheDocument();
    expect(within(card('sla-at-risk')).getByText('2')).toBeInTheDocument();
    expect(within(card('resolved-today')).getByText('4')).toBeInTheDocument();
  });

  it('no longer show the made-up trend lines', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation((async (url: string) => {
      if (url === SUMMARY_URL) return { data: summary };
      throw new Error('not mocked in this test');
    }) as never);

    renderDashboard();
    await screen.findByText('12');

    expect(screen.queryByText(/vs last week/i)).not.toBeInTheDocument();
  });

  it('say so instead of showing a number when the server cannot be reached', async () => {
    vi.spyOn(apiClient, 'get').mockRejectedValue(new Error('offline'));

    renderDashboard();

    expect(
      await screen.findAllByText('Could not load this number')
    ).toHaveLength(4);
    expect(
      within(screen.getByTestId('metric-active-tickets')).getByText('—')
    ).toBeInTheDocument();
  });
});