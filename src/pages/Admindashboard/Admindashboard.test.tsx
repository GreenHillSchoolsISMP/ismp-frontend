import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Admindashboard, SlaConfigurationPage } from './Admindashboard';

afterEach(() => {
  cleanup();
  window.localStorage.removeItem('ismp.sla-configuration.v1');
});

describe('Admindashboard', () => {
  it('omits procurement metrics and approvals while retaining other controls', () => {
    render(
      <MemoryRouter>
        <Admindashboard />
      </MemoryRouter>
    );

    expect(screen.queryByText(/procurement/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/approval workflows/i)).not.toBeInTheDocument();
    expect(document.querySelector('.admin-sidebar')).toBeNull();
    expect(screen.getByText('Sign-off RCA')).toBeInTheDocument();
    expect(screen.getByText('Pending RCA Sign-offs')).toBeInTheDocument();
    expect(screen.getByText('Tier 3 management controls')).toBeInTheDocument();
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
