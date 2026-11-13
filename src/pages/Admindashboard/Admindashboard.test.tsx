import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Admindashboard, SlaConfigurationPage } from './Admindashboard';

afterEach(() => {
  cleanup();
  window.localStorage.removeItem('ismp.sla-configuration.v1');
});

describe('Admindashboard', () => {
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

  it('searches recent incidents and service requests independently', () => {
    render(
      <MemoryRouter>
        <Admindashboard />
      </MemoryRouter>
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

    fireEvent.change(incidentSearch, { target: { value: 'Bwaise' } });
    expect(incidentsTable?.querySelectorAll('tbody tr')).toHaveLength(2);
    expect(servicesTable?.querySelectorAll('tbody tr')).toHaveLength(2);

    fireEvent.change(serviceSearch, { target: { value: 'Linda' } });
    expect(servicesTable?.querySelectorAll('tbody tr')).toHaveLength(1);
    expect(servicesTable).toHaveTextContent('SER-4820');
    expect(servicesTable).not.toHaveTextContent('SER-4821');

    fireEvent.change(incidentSearch, { target: { value: 'not found' } });
    expect(incidentsTable?.querySelectorAll('tbody tr')).toHaveLength(1);
    expect(incidentsTable).toHaveTextContent('No incidents match this search.');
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
