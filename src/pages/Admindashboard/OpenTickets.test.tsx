import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { Admindashboard } from './Admindashboard';
import { apiClient } from '../../api/client';

const emptyPage = { count: 0, next: null, previous: null, results: [] };

const incidentRows = {
  count: 1,
  next: null,
  previous: null,
  results: [
    {
      id: 1,
      ticket_number: 'INC-OPEN-1',
      title: 'Projector failure',
      category_name: 'IT / Systems',
      campus_name: 'Bwaise Campus',
      location: 'Classroom 2A',
      status: 'IN_PROGRESS',
      priority: 'P2',
      created_at: new Date().toISOString(),
      reporter_name: 'Grace Nabwire',
    },
  ],
};

const serviceRows = {
  count: 1,
  next: null,
  previous: null,
  results: [
    {
      ticketNumber: 'SRV-OPEN-1',
      title: 'Replacement laptop',
      service_name: 'ICT Support',
      category_name: 'IT / Systems',
      campus_name: 'Main Campus',
      status: 'PENDING',
      urgency: 'HIGH',
      createdAt: new Date().toISOString(),
      reportedBy: 'Linda S.',
    },
  ],
};

const escalationRows = {
  count: 1,
  next: null,
  previous: null,
  results: [
    {
      id: 1,
      incident_ticket_number: 'INC-ESC-1',
      incident_title: 'Broken light',
      event_type: 'UNPICKED',
      reason: 'Not picked up in time',
      tier: 2,
      episode: 1,
      created_at: '2026-11-14T10:00:00Z',
      notifications_sent_at: null,
      sla_due_at: null,
      incident_status: 'OPEN',
      acknowledged: false,
      acknowledged_at: null,
      acknowledged_by_id: null,
      incident_campus: 'Kibuli',
      note: '',
      escalated_by_name: '',
      incident_department: 'Facilities',
      incident_assignee_name: 'Ann Officer',
    },
  ],
};

function mockEndpoints() {
  vi.spyOn(apiClient, 'get').mockImplementation((async (url: string) => {
    if (url === '/incidents/') return { data: incidentRows };
    if (url === '/service-requests/') return { data: serviceRows };
    if (url === '/technician/sla-escalations/') return { data: escalationRows };
    return { data: emptyPage };
  }) as never);
}

/** Stands in for the pages the dashboard opens and shows what it was sent. */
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
    <MemoryRouter initialEntries={['/admin']}>
      <Routes>
        <Route path="/admin" element={<Admindashboard />} />
        <Route path="/dashboard/all-incidents" element={<Where />} />
        <Route path="/dashboard/all-requests" element={<Where />} />
        <Route path="/requests/:ticketId" element={<Where />} />
        <Route path="/requests" element={<Where />} />
      </Routes>
    </MemoryRouter>
  );
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Admindashboard opens tickets', () => {
  it('opens an incident from its number and remembers the dashboard as the way back', async () => {
    mockEndpoints();
    renderDashboard();

    fireEvent.click(await screen.findByRole('button', { name: 'INC-OPEN-1' }));

    expect(screen.getByTestId('where')).toHaveTextContent(
      '/requests/INC-OPEN-1|/admin|INC-OPEN-1'
    );
  });

  it('opens a service request from the Open button on its row', async () => {
    mockEndpoints();
    renderDashboard();

    fireEvent.click(await screen.findByRole('button', { name: 'Open SRV-OPEN-1' }));

    expect(screen.getByTestId('where')).toHaveTextContent(
      '/requests/SRV-OPEN-1|/admin|SRV-OPEN-1'
    );
  });

  it('takes the View all links to the full queue lists', async () => {
    mockEndpoints();
    renderDashboard();
    await screen.findByText('INC-OPEN-1');

    fireEvent.click(screen.getByText('View all incidents ›'));

    expect(screen.getByTestId('where')).toHaveTextContent(
      '/dashboard/all-incidents'
    );
  });

  it('opens an escalated ticket from the escalations table', async () => {
    mockEndpoints();
    renderDashboard();

    fireEvent.click(await screen.findByTestId('admin-escalation-open-INC-ESC-1'));

    expect(screen.getByTestId('where')).toHaveTextContent('/requests/INC-ESC-1|/admin');
  });
});