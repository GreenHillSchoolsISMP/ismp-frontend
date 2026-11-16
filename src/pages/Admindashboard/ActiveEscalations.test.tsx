import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { Admindashboard } from './Admindashboard';
import { apiClient } from '../../api/client';

const emptyPage = { count: 0, next: null, previous: null, results: [] };

function event(overrides: Record<string, unknown>) {
  return {
    id: 1,
    incident_ticket_number: 'INC-A',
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
    ...overrides,
  };
}

function mockGet(escalations: () => Promise<unknown>) {
  vi.spyOn(apiClient, 'get').mockImplementation((async (url: string) => {
    if (url === '/technician/sla-escalations/') return escalations();
    return { data: emptyPage };
  }) as never);
}

const renderDashboard = () =>
  render(
    <MemoryRouter>
      <Admindashboard />
    </MemoryRouter>
  );

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Admindashboard active escalations', () => {
  it('shows one row per open ticket at its highest tier and counts them', async () => {
    mockGet(async () => ({
      data: {
        count: 4,
        next: null,
        previous: null,
        results: [
          event({ id: 1, tier: 2 }),
          event({ id: 2, tier: 3, event_type: 'TIER3_OVERDUE', reason: 'Tier 3 overdue', created_at: '2026-11-14T12:00:00Z' }),
          event({ id: 3, incident_ticket_number: 'INC-B', incident_status: 'RESOLVED' }),
          event({
            id: 4,
            incident_ticket_number: 'INC-C',
            incident_title: 'Water leak',
            event_type: 'MANUAL_TIER2',
            reason: 'Escalated to Tier 2',
            note: 'Pipe is flooding the lab',
            escalated_by_name: 'Miriam Kawuma',
            incident_assignee_name: '',
          }),
        ],
      },
    }));
    renderDashboard();

    const rowA = await screen.findByTestId('admin-escalation-row-INC-A');
    expect(rowA).toHaveTextContent('Tier 3');
    expect(rowA).toHaveTextContent('Facilities');
    expect(rowA).toHaveTextContent('Kibuli');
    expect(rowA).toHaveTextContent('Ann Officer');
    expect(rowA).toHaveTextContent('2 events');

    const rowC = screen.getByTestId('admin-escalation-row-INC-C');
    expect(rowC).toHaveTextContent('Unassigned');
    expect(rowC).toHaveTextContent('Miriam Kawuma: Pipe is flooding the lab');

    expect(screen.queryByTestId('admin-escalation-row-INC-B')).not.toBeInTheDocument();
    expect(screen.getByTestId('admin-escalation-count')).toHaveTextContent('2 active');
    expect(screen.getByText('Active Escalations').closest('.admin-metric-card')).toHaveTextContent('2');
  });

  it('says so when no open ticket is escalated', async () => {
    mockGet(async () => ({ data: emptyPage }));
    renderDashboard();

    expect(await screen.findByText('No open tickets are escalated.')).toBeInTheDocument();
    expect(screen.getByTestId('admin-escalation-count')).toHaveTextContent('0 active');
  });

  it('shows ten active escalations initially and lets the user view all', async () => {
    mockGet(async () => ({
      data: {
        count: 12,
        next: null,
        previous: null,
        results: Array.from({ length: 12 }, (_, index) =>
          event({
            id: index + 1,
            incident_ticket_number: `INC-${index + 1}`,
          })
        ),
      },
    }));
    renderDashboard();

    expect(await screen.findByTestId('admin-escalation-row-INC-1')).toBeInTheDocument();
    expect(screen.getAllByTestId(/^admin-escalation-row-/)).toHaveLength(10);
    expect(screen.queryByTestId('admin-escalation-row-INC-11')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'View all' }));
    expect(screen.getAllByTestId(/^admin-escalation-row-/)).toHaveLength(12);
    expect(screen.getByTestId('admin-escalation-row-INC-11')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Show fewer' }));
    expect(screen.getAllByTestId(/^admin-escalation-row-/)).toHaveLength(10);
  });

  it('shows an error with Retry instead of a count when the queue cannot load', async () => {
    mockGet(() => Promise.reject(new Error('boom')));
    renderDashboard();

    const alert = await screen.findByText(/Unable to load escalations/);
    expect(alert).toBeInTheDocument();
    expect(screen.getByText('Active Escalations').closest('.admin-metric-card')).toHaveTextContent('—');
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();

    mockGet(async () => ({ data: { count: 1, next: null, previous: null, results: [event({})] } }));
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByTestId('admin-escalation-row-INC-A')).toBeInTheDocument();
  });
});