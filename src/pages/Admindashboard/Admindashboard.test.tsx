import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Admindashboard, SlaConfigurationPage } from './Admindashboard';
import { AdminFaqManagement } from './AdminFaqManagement';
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
      reporter_name: 'Okello John',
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

  it('shows uptime, SLA compliance, and active escalations as three metrics', () => {
    render(
      <MemoryRouter>
        <Admindashboard />
      </MemoryRouter>
    );

    expect(screen.getByText('Cross-Campus Uptime')).toBeInTheDocument();
    expect(screen.getByText('SLA Compliance Rate')).toBeInTheDocument();
    expect(screen.getByText('Active Automatic Escalations')).toBeInTheDocument();
    expect(document.querySelectorAll('.admin-metrics-grid .admin-metric-card')).toHaveLength(3);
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

  it('adds, edits, and deletes general FAQs through the admin endpoints', async () => {
    const post = vi
      .spyOn(apiClient, 'post')
      .mockResolvedValue({
        data: {
          id: 22,
          question: 'How can I get support?',
          answer: 'Contact the support team.',
        },
      } as never);
    const patch = vi
      .spyOn(apiClient, 'patch')
      .mockResolvedValue({
        data: {
          id: 21,
          question: 'How do I track a ticket?',
          answer: 'Enter the ticket number on the tracking page.',
        },
      } as never);
    const remove = vi.spyOn(apiClient, 'delete').mockResolvedValue({} as never);

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <Routes>
          <Route path="/admin" element={<Admindashboard />} />
          <Route path="/admin/faqs" element={<AdminFaqManagement />} />
        </Routes>
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: /Add FAQ/i }));

    expect(screen.getByRole('heading', { name: 'Manage FAQs' })).toBeInTheDocument();
    expect(screen.getByLabelText('Question')).toBeInTheDocument();
    expect(screen.getByLabelText('Answer')).toBeInTheDocument();
    await screen.findByRole('button', { name: 'Edit How do I track a ticket?' });
    fireEvent.change(screen.getByLabelText('Question'), {
      target: { value: 'How can I get support?' },
    });
    fireEvent.change(screen.getByLabelText('Answer'), {
      target: { value: 'Contact the support team.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save FAQ' }));
    expect(await screen.findByText('FAQ added.')).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith('/faq-admin/', {
      question: 'How can I get support?',
      answer: 'Contact the support team.',
    });

    fireEvent.click(
      screen.getByRole('button', { name: 'Edit How do I track a ticket?' })
    );
    const editDialog = await screen.findByRole('dialog', { name: 'Edit FAQ' });
    fireEvent.change(within(editDialog).getByLabelText('Answer'), {
      target: { value: 'Enter the ticket number on the tracking page.' },
    });
    fireEvent.click(
      within(editDialog).getByRole('button', { name: 'Save changes' })
    );
    expect(await screen.findByText('FAQ updated.')).toBeInTheDocument();
    expect(apiClient.get).toHaveBeenCalledWith('/faq-admin/21/');
    expect(patch).toHaveBeenCalledWith('/faq-admin/21/', {
      question: 'How do I track a ticket?',
      answer: 'Enter the ticket number on the tracking page.',
    });

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Delete How do I track a ticket?',
      })
    );
    const deleteDialog = screen.getByRole('dialog', { name: 'Delete FAQ' });
    fireEvent.click(
      within(deleteDialog).getByRole('button', { name: 'Delete FAQ' })
    );
    expect(await screen.findByText('FAQ deleted.')).toBeInTheDocument();
    expect(remove).toHaveBeenCalledWith('/faq-admin/21/');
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
      expect.objectContaining({ params: { page: 1, page_size: 100 } })
    );
    expect(apiClient.get).toHaveBeenCalledWith(
      '/service-requests/',
      expect.objectContaining({ params: { page: 1, page_size: 100 } })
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
    expect(incidentsTable).toHaveTextContent('Okello John');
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

  it('configures and saves working hours and holidays for SLA calculations', () => {
    render(
      <MemoryRouter initialEntries={['/admin']}>
        <Routes>
          <Route path="/admin" element={<Admindashboard />} />
          <Route path="/sla-configuration" element={<SlaConfigurationPage />} />
        </Routes>
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: /Configure SLA Timers/i }));
    const page = screen.getByRole('heading', { name: 'SLA Configuration' });
    expect(page).toBeInTheDocument();

    expect(screen.getByRole('checkbox', { name: 'Monday' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Friday' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Saturday' })).not.toBeChecked();
    expect(screen.getByLabelText('Start time')).toHaveValue('08:00');
    expect(screen.getByLabelText('End time')).toHaveValue('17:00');
    expect(screen.getByText(/Africa\/Kampala.*UTC\+03:00/)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Holiday name'), {
      target: { value: 'Independence Day' },
    });
    fireEvent.change(screen.getByLabelText('Date'), {
      target: { value: '2026-10-09' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add holiday' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save settings' }));

    expect(screen.getByRole('status')).toHaveTextContent('SLA settings saved.');
    expect(JSON.parse(window.localStorage.getItem('ismp.sla-configuration.v1') ?? '{}')).toMatchObject({
      workingDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
      startTime: '08:00',
      endTime: '17:00',
      timeZone: 'Africa/Kampala',
      holidays: [{ date: '2026-10-09', name: 'Independence Day' }],
    });

    fireEvent.click(screen.getByRole('button', { name: 'Back to dashboard' }));
    fireEvent.click(screen.getByRole('button', { name: /Configure SLA Timers/i }));
    expect(screen.getByText('Independence Day — 2026-10-09')).toBeInTheDocument();
  });
});
