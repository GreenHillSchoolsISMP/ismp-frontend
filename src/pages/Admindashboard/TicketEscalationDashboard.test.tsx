import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

beforeEach(() => {
  window.localStorage.clear();
  vi.resetModules();
});

describe('admin automatic escalation view', () => {
  it('shows the active tier and opens its escalation history on the staff ticket view', async () => {
    const now = new Date().toISOString();
    window.localStorage.setItem(
      'ismp.ticket-escalations.v1',
      JSON.stringify([{
        ticketId: 'INC-20261104-0014',
        startedAt: now,
        currentTier: 1,
        history: [{
          tier: 1,
          occurredAt: now,
          reason: 'Unresolved past 1× the 4h SLA target.',
        }],
      }])
    );

    const [{ Admindashboard }, { SupervisorDashboard }] = await Promise.all([
      import('./Admindashboard'),
      import('../SupervisorDashboard/supervisorDashboard'),
    ]);

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <Routes>
          <Route path="/admin" element={<Admindashboard />} />
          <Route path="/dashboard/tickets/:ticketId" element={<SupervisorDashboard />} />
        </Routes>
      </MemoryRouter>
    );

    const row = await screen.findByTestId('admin-escalation-row-INC-20261104-0014');
    expect(row).toHaveTextContent('Tier 1');
    fireEvent.click(screen.getByTestId('admin-escalation-open-INC-20261104-0014'));

    await waitFor(() => {
      expect(screen.getByTestId('ticket-escalation-tier-INC-20261104-0014')).toHaveTextContent('Tier 1');
    });
    expect(screen.getByTestId('ticket-escalation-history-INC-20261104-0014')).toHaveTextContent(
      'Unresolved past 1× the 4h SLA target.'
    );
  });
});
