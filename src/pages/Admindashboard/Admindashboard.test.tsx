import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { Admindashboard } from './Admindashboard'
import { apiClient } from '../../api/client';

const incidentRows = {
  count: 2,
  next: null,
  previous: null,
  results: [
    {
      id: 1,
      ticket_number: 'INC-DASH-1',
      title: 'Projector failure',
      category_name: 'IT / Systems',
      campus_name: 'Bwaise Campus',
      location: 'Classroom 2A',
      status: 'IN_PROGRESS',
      priority: 'P2',
      created_at: new Date().toISOString(),
      reporter_name: 'Grace Nabwire',
    },
    {
      id: 2,
      ticket_number: 'INC-DASH-2',
      title: 'Water leak',
      category_name: 'Facilities',
      campus_name: 'Bwaise Campus',
      status: 'OPEN',
      priority: 'P3',
      created_at: daysAgoIso(8),
      reporter_name: 'Grace N.',
    },
  ],
};

const serviceRows = {
  count: 2,
  next: null,
  previous: null,
  results: [
    {
      ticketNumber: 'SRV-DASH-1',
      title: 'Replacement laptop',
      service_name: 'ICT Support',
      category_name: 'IT / Systems',
      campus_name: 'Main Campus',
      status: 'PENDING',
      urgency: 'HIGH',
      createdAt: new Date().toISOString(),
      reportedBy: 'Linda S.',
    },
    {
      ticketNumber: 'SRV-DASH-2',
      title: 'New access badge',
      service_name: 'Access Control',
      category_name: 'Security',
      campus_name: 'Main Campus',
      status: 'OPEN',
      urgency: 'LOW',
      createdAt: daysAgoIso(8),
      reportedBy: 'Peter K.',
    },
  ],
};

function daysAgoIso(days: number): string {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
}

function mockAdminTicketEndpoints() {
  vi.spyOn(apiClient, 'get').mockImplementation((async (url: string) => ({
    data:
           url === '/incidents/'
        ? incidentRows
        : url === '/technician/sla-escalations/'
          ? { count: 0, next: null, previous: null, results: [] }
        : url === '/reports/executive/'
          ? { totals: { sla: { met: 0, breached: 0, pending: 0, not_measured: 0, compliance_rate: null } } }
        : url === '/departments/'
          ? [
              {
                id: 1,
                name: 'ICT',
                description: '',
                short_name: 'ICT',
                tagline: '',
                about: '',
              },
            ]
          : url === '/faqs/popular/'
            ? [
                {
                  id: 21,
                  question: 'How do I track a ticket?',
                  answer: 'Use the ticket number on the tracking page.',
                },
              ]
            : url === '/faq-admin/21/'
              ? {
                  id: 21,
                  question: 'How do I track a ticket?',
                  answer: 'Use the ticket number on the tracking page.',
                }
            : serviceRows,
  })) as never);
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  window.localStorage.removeItem('ismp.sla-configuration.v1');
});

describe('Admindashboard', () => {
  beforeEach(() => {
    mockAdminTicketEndpoints();
  });

  it('shows uptime, SLA compliance, and active escalations, and customer satisfaction as four metrics', () => {
    render(
      <MemoryRouter>
        <Admindashboard />
      </MemoryRouter>
    );
    expect(screen.getByText('SLA COMPLIANCE')).toBeInTheDocument();
    expect(screen.getByText('SLA BREACHES')).toBeInTheDocument();
    expect(screen.getByText('ACTIVE ESCALATIONS')).toBeInTheDocument();
    expect(screen.getByText('CUSTOMER SATISFACTION')).toBeInTheDocument();
    expect(document.querySelectorAll('.admin-metrics-grid .stat-tile')).toHaveLength(4);
  });

  it('omits procurement and root-cause controls while retaining other controls', () => {
    render(
      <MemoryRouter>
        <Admindashboard />
      </MemoryRouter>
    );

    expect(screen.queryByText(/procurement/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/approval workflows/i)).not.toBeInTheDocument();
    expect(document.querySelector('.admin-sidebar')).toBeNull();
    expect(screen.queryByText(/RCA|root cause analysis/i)).not.toBeInTheDocument();
    expect(screen.queryByText('All Filters')).not.toBeInTheDocument();
    expect(screen.queryByText('Administrative Controls')).not.toBeInTheDocument();
  });


  it('loads real incident and service request data and searches independently', async () => {
    render(
      <MemoryRouter>
        <Admindashboard />
      </MemoryRouter>
    );

    expect(await screen.findByText('INC-DASH-2')).toBeInTheDocument();
    expect(screen.getByText('SRV-DASH-1')).toBeInTheDocument();
    expect(apiClient.get).toHaveBeenCalledWith(
      '/incidents/',
      expect.objectContaining({ params: { page: 1, page_size: 100, scope: 'all' } })
    );
    expect(apiClient.get).toHaveBeenCalledWith(
      '/service-requests/',
      expect.objectContaining({ params: { page: 1, page_size: 100, scope: 'all' } })
    );

    expect(
      screen.queryByPlaceholderText('Search incidents, services, or anything...')
    ).not.toBeInTheDocument();

    const incidentSearch = screen.getByRole('searchbox', {
      name: 'Search recent incidents',
    });
    const serviceSearch = screen.getByRole('searchbox', {
      name: 'Search recent service requests',
    });
    const incidentsTable = screen.getByRole('heading', {
      name: 'Recent Incidents',
    }).closest('section');
    const servicesTable = screen.getByRole('heading', {
      name: 'Recent Service Requests',
    }).closest('section');

    expect(incidentsTable).toHaveTextContent('Classroom 2A');
    expect(incidentsTable).toHaveTextContent('Grace Nabwire');
    fireEvent.change(incidentSearch, { target: { value: 'Bwaise' } });
    expect(incidentsTable?.querySelectorAll('tbody tr')).toHaveLength(2);
    expect(servicesTable?.querySelectorAll('tbody tr')).toHaveLength(2);

    fireEvent.change(serviceSearch, { target: { value: 'Linda' } });
    expect(servicesTable?.querySelectorAll('tbody tr')).toHaveLength(1);
    expect(servicesTable).toHaveTextContent('SRV-DASH-1');
    expect(servicesTable).not.toHaveTextContent('SRV-DASH-2');

    fireEvent.change(incidentSearch, { target: { value: 'not found' } });
    expect(incidentsTable?.querySelectorAll('tbody tr')).toHaveLength(1);
    expect(incidentsTable).toHaveTextContent('No incidents match this search.');
    expect(servicesTable).toHaveTextContent('Reported By');
    expect(servicesTable).toHaveTextContent('Linda S.');
  });

  it('filters each ticket table by priority and date range', async () => {
    render(
      <MemoryRouter>
        <Admindashboard />
      </MemoryRouter>
    );

    expect(await screen.findByText('INC-DASH-2')).toBeInTheDocument();
    const incidentsTable = screen.getByRole('heading', {
      name: 'Recent Incidents',
    }).closest('section');
    const servicesTable = screen.getByRole('heading', {
      name: 'Recent Service Requests',
    }).closest('section');
    expect(incidentsTable).not.toBeNull();
    expect(servicesTable).not.toBeNull();

    fireEvent.click(within(incidentsTable!).getByRole('button', { name: 'P2' }));
    expect(incidentsTable?.querySelectorAll('tbody tr')).toHaveLength(1);
    expect(incidentsTable).toHaveTextContent('INC-DASH-1');
    expect(incidentsTable).not.toHaveTextContent('INC-DASH-2');

    fireEvent.click(within(incidentsTable!).getByRole('button', { name: 'P3' }));
    expect(incidentsTable).toHaveTextContent('INC-DASH-2');
    expect(incidentsTable).not.toHaveTextContent('INC-DASH-1');

    fireEvent.change(
      within(incidentsTable!).getByRole('combobox', {
        name: 'Filter recent incidents by date',
      }),
      { target: { value: 'today' } }
    );
    expect(incidentsTable).toHaveTextContent('No incidents match this search.');

    fireEvent.change(
      within(incidentsTable!).getByRole('combobox', {
        name: 'Filter recent incidents by date',
      }),
      { target: { value: 'all' } }
    );
    fireEvent.click(within(incidentsTable!).getByRole('button', { name: 'All' }));
    expect(incidentsTable?.querySelectorAll('tbody tr')).toHaveLength(2);

    fireEvent.change(
      within(servicesTable!).getByRole('combobox', {
        name: 'Filter recent service requests by date',
      }),
      { target: { value: 'last7days' } }
    );
    expect(servicesTable?.querySelectorAll('tbody tr')).toHaveLength(1);
    expect(servicesTable).toHaveTextContent('SRV-DASH-1');
  });

  it('lays its summary cards out in the shared grid, not one long column', async () => {
    render(
      <MemoryRouter>
        <Admindashboard />
      </MemoryRouter>
    );

    expect(await screen.findByText('INC-DASH-2')).toBeInTheDocument();

    const grids = document.querySelectorAll('.stat-grid');
    expect(grids).toHaveLength(1);
    expect(grids[0]).toHaveClass('admin-metrics-grid');

    const tiles = grids[0].querySelectorAll('.stat-tile');
    expect(Array.from(tiles).map((tile) => tile.getAttribute('data-testid'))).toEqual([
      'admin-stat-sla-compliance',
      'admin-stat-sla-breaches',
      'admin-stat-active-escalations',
      'admin-stat-customer-satisfaction',
    ]);
  });
});
