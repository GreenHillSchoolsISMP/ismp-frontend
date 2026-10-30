import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { Admindashboard } from './Admindashboard';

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
    expect(screen.getByText('Sign-off RCA')).toBeInTheDocument();
    expect(screen.getByText('Pending RCA Sign-offs')).toBeInTheDocument();
    expect(screen.getByText('Tier 3 management controls')).toBeInTheDocument();
  });

  it('configures and saves working hours and holidays for SLA calculations', () => {
    render(
      <MemoryRouter>
        <Admindashboard />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: /Configure SLA Timers/i }));
    const dialog = screen.getByRole('dialog', { name: 'Configure SLA Timers' });

    expect(within(dialog).getByRole('checkbox', { name: 'Monday' })).toBeChecked();
    expect(within(dialog).getByRole('checkbox', { name: 'Friday' })).toBeChecked();
    expect(within(dialog).getByRole('checkbox', { name: 'Saturday' })).not.toBeChecked();
    expect(within(dialog).getByLabelText('Start time')).toHaveValue('08:00');
    expect(within(dialog).getByLabelText('End time')).toHaveValue('17:00');
    expect(within(dialog).getByText(/Africa\/Kampala.*UTC\+03:00/)).toBeInTheDocument();

    fireEvent.change(within(dialog).getByLabelText('Holiday name'), {
      target: { value: 'Independence Day' },
    });
    fireEvent.change(within(dialog).getByLabelText('Date'), {
      target: { value: '2026-10-09' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add holiday' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save settings' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(JSON.parse(window.localStorage.getItem('ismp.sla-configuration.v1') ?? '{}')).toMatchObject({
      workingDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
      startTime: '08:00',
      endTime: '17:00',
      timeZone: 'Africa/Kampala',
      holidays: [{ date: '2026-10-09', name: 'Independence Day' }],
    });

    fireEvent.click(screen.getByRole('button', { name: /Configure SLA Timers/i }));
    expect(screen.getByText('Independence Day — 2026-10-09')).toBeInTheDocument();
  });
});
