import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, useLocation } from 'react-router-dom';
import type { SlaEscalationDto } from '../../api/escalations';
import type { OfficerQueueDto, OfficerQueueItemDto } from '../../api/officer';
import { UserContext, type UserContextValue } from '../../context/UserContext';
import { permissionsFor } from '../../utils/permissions';
import { formatMoment } from './escalationRows';
import { EscalatedToMe } from './EscalatedToMe';

const fetchSlaEscalations = vi.fn();
const acknowledgeSlaEscalation = vi.fn();
const fetchOfficerQueue = vi.fn();
const escalateTicket = vi.fn();

/**
 * The page reads two backend endpoints and nothing else: the supervisor's
 * escalation queue and the department queue. Both are mocked here so no test
 * depends on sample data or on a running backend.
 */
vi.mock('../../api/escalations', () => ({
  fetchSlaEscalations: (...args: unknown[]) => fetchSlaEscalations(...args),
  acknowledgeSlaEscalation: (...args: unknown[]) => acknowledgeSlaEscalation(...args),
}));

vi.mock('../../api/officer', () => ({
  fetchOfficerQueue: (...args: unknown[]) => fetchOfficerQueue(...args),
  escalateTicket: (...args: unknown[]) => escalateTicket(...args),
}));

vi.mock('../../api/officer', () => ({
  fetchOfficerQueue: (...args: unknown[]) => fetchOfficerQueue(...args),
}));

/** Longer than the default so a loaded CI runner cannot fail on speed. */
const SETTLE = { timeout: 15_000 };

// Every wait in this file is allowed to be slow; the default 5 s is too tight on
// a loaded CI runner.
vi.setConfig({ testTimeout: 20_000 });

const escalation = (overrides: Partial<SlaEscalationDto> = {}): SlaEscalationDto => ({
  id: 12,
  incident_ticket_number: 'INC-20261104-0014',
  incident_title: 'Printer on the third floor is offline',
  event_type: 'SLA_BREACH',
  reason: 'Response time breached',
  tier: 2,
  episode: 1,
  created_at: '2026-11-04T08:15:00Z',
  notifications_sent_at: '2026-11-04T08:16:00Z',
  sla_due_at: '2026-11-04T07:00:00Z',
  incident_status: 'OPEN',
  acknowledged: false,
  acknowledged_at: null,
  acknowledged_by_id: null,
  incident_campus: 'Main Campus',
  note: '',
  escalated_by_name: '',
    incident_department: 'Facilities',
  incident_assignee_name: '',
  ...overrides,
});

const ticket = (overrides: Partial<OfficerQueueItemDto> = {}): OfficerQueueItemDto => ({
  ticket_number: 'INC-20261105-0007',
  kind: 'incident',
  title: 'Badge reader rejects every card',
  status: 'IN_PROGRESS',
  state: 'IN_PROGRESS',
  state_label: 'In progress',
  priority: 'P1',
  sla: null,
  required_by: '2026-11-05T12:00:00Z',
  category: 'Access',
  subcategory: 'Badge reader',
  location: 'Block A, Gate 2',
  campus_id: 1,
  campus: 'Main Campus',
  department_id: 4,
  department: 'ICT',
  reported_by: 'Mary W.',
  assigned_to_id: 22,
  assigned_to_name: 'Grace K.',
  accepted_at: '2026-11-05T06:00:00Z',
  auto_assigned: false,
  routing_reason: 'Assigned to the campus department queue',
  picked_up: true,
  suggested_for_me: false,
  suggested_for: [],
  was_reopened: false,
  created_at: '2026-11-05T05:00:00Z',
  age_days: 1,
  current_escalation_tier: 1,
  escalation_history: [
    {
      id: 3,
      event_type: 'SLA_BREACH',
      reason: 'Resolution time breached',
      tier: 1,
      episode: 1,
      created_at: '2026-11-05T09:00:00Z',
    },
  ],
  ...overrides,
});

const queue = (results: OfficerQueueItemDto[]): OfficerQueueDto => ({
  count: results.length,
  scope: { role: 'Department Head', campus: null, department: 'ICT' },
  results,
});

const httpError = (status: number, data: unknown) =>
  Object.assign(new Error(`Request failed with status ${status}`), {
    isAxiosError: true,
    response: { status, data },
  });

const renderPage = (role: string, campus = 'Main Campus', department = 'ICT') => {
  const permissions = permissionsFor(role);
  const value = {
    profile: {
      fullName: 'Grace Achieng',
      username: 'gachieng',
      email: 'grace.achieng@greenhill.ac.ke',
      phone: '',
      campus,
      department,
      role,
      bio: '',
      avatar: '',
    },
    dto: { id: 21 },
    permissions,
    can: (permission: string) => permissions.includes(permission as never),
  } as unknown as UserContextValue;

  const LocationProbe = () => {
    const location = useLocation();
    return <span data-testid="current-path">{location.pathname}</span>;
  };

  return render(
    <MemoryRouter initialEntries={['/escalations']}>
      <UserContext.Provider value={value}>
        <LocationProbe />
        <EscalatedToMe />
      </UserContext.Provider>
    </MemoryRouter>
  );
};

/** Waits for the first render after both the request and React have settled. */
const waitForQueue = () =>
  waitFor(() => expect(fetchSlaEscalations).toHaveBeenCalled(), SETTLE);

beforeEach(() => {
  vi.stubEnv('VITE_SSO_ENABLED', 'true');
  fetchSlaEscalations
    .mockReset()
    .mockResolvedValue({ count: 1, next: null, previous: null, results: [escalation()] });
  acknowledgeSlaEscalation
    .mockReset()
    .mockResolvedValue({
      id: 12,
      incident_ticket_number: 'INC-20261104-0014',
      event_type: 'SLA_BREACH',
      reason: 'Response time breached',
      tier: 2,
      acknowledged: true,
      acknowledged_at: '2026-11-04T09:00:00Z',
      acknowledged_by_id: 21,
    });
  fetchOfficerQueue.mockReset().mockResolvedValue(queue([ticket()]));
});

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

describe('Escalated to me: Department Supervisor', () => {
  it('lists the escalations the backend answers with', async () => {
    renderPage('Department Supervisor');
    await waitForQueue();

    const row = await screen.findByTestId('escalation-row-INC-20261104-0014');
    expect(within(row).getByText('Printer on the third floor is offline')).toBeInTheDocument();
    expect(within(row).getByText('Response time breached')).toBeInTheDocument();
    expect(within(row).getByText('Tier 2')).toBeInTheDocument();
    expect(within(row).getByText(formatMoment('2026-11-04T08:15:00Z'))).toBeInTheDocument();
    expect(within(row).getByText(formatMoment('2026-11-04T07:00:00Z'))).toBeInTheDocument();
    expect(screen.getByTestId('escalation-count')).toHaveTextContent('1 escalation');
    expect(screen.queryByTestId('escalations-dashboard-back')).not.toBeInTheDocument();
    // A supervisor reads the escalation queue, never the department queue.
    expect(fetchOfficerQueue).not.toHaveBeenCalled();
  });

  it('shows the five most recent active escalations and lets the user view all', async () => {
    fetchSlaEscalations.mockResolvedValue({
      count: 7,
      next: null,
      previous: null,
      results: [
        escalation({
          id: 99,
          incident_ticket_number: 'INC-RESOLVED',
          incident_status: 'RESOLVED',
          created_at: '2026-11-05T14:00:00Z',
        }),
        ...Array.from({ length: 6 }, (_, index) =>
          escalation({
            id: index + 1,
            incident_ticket_number: `INC-${index + 1}`,
            created_at: `2026-11-05T${String(13 - index).padStart(2, '0')}:00:00Z`,
          })
        ),
      ],
    });
    renderPage('Department Supervisor');
    await waitForQueue();

    expect(await screen.findByTestId('escalation-row-INC-1')).toBeInTheDocument();
    expect(screen.getAllByTestId(/^escalation-row-/)).toHaveLength(5);
    expect(screen.queryByTestId('escalation-row-INC-6')).not.toBeInTheDocument();
    expect(screen.queryByTestId('escalation-row-INC-RESOLVED')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'View all' }));
    expect(screen.getAllByTestId(/^escalation-row-/)).toHaveLength(7);
    expect(screen.getByTestId('escalation-row-INC-6')).toBeInTheDocument();
    expect(screen.getByTestId('escalation-row-INC-RESOLVED')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Show fewer' }));
    expect(screen.getAllByTestId(/^escalation-row-/)).toHaveLength(5);
  });

  it('acknowledges an escalation and reports it', async () => {
    renderPage('Department Supervisor');
    await waitForQueue();

    fireEvent.click(await screen.findByTestId('escalation-ack-INC-20261104-0014'));

    await waitFor(
      () => expect(acknowledgeSlaEscalation).toHaveBeenCalledWith(12),
      SETTLE
    );
    await waitFor(
      () =>
        expect(
          screen.getByTestId('escalation-ack-state-INC-20261104-0014')
        ).toHaveTextContent('Acknowledged'),
      SETTLE
    );
    expect(screen.getByText('INC-20261104-0014 acknowledged')).toBeInTheDocument();
    expect(
      screen.queryByTestId('escalation-ack-INC-20261104-0014')
    ).not.toBeInTheDocument();
  });

  it('keeps the acknowledge button and explains when the backend refuses', async () => {
    acknowledgeSlaEscalation.mockRejectedValue(
      httpError(409, { detail: 'This escalation is already acknowledged.' })
    );
    renderPage('Department Supervisor');
    await waitForQueue();

    fireEvent.click(await screen.findByTestId('escalation-ack-INC-20261104-0014'));

    expect(
      await screen.findByText('This escalation is already acknowledged.')
    ).toBeInTheDocument();
    expect(screen.getByTestId('escalation-ack-INC-20261104-0014')).toBeInTheDocument();
  });

  it('does not offer to acknowledge one that is already acknowledged', async () => {
    fetchSlaEscalations.mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [
        escalation({
          acknowledged: true,
          acknowledged_at: '2026-11-04T09:00:00Z',
          acknowledged_by_id: 21,
        }),
      ],
    });
    renderPage('Department Supervisor');
    await waitForQueue();

    expect(
      await screen.findByTestId('escalation-ack-state-INC-20261104-0014')
    ).toHaveTextContent('Acknowledged');
    expect(
      screen.queryByTestId('escalation-ack-INC-20261104-0014')
    ).not.toBeInTheDocument();
  });
    it('offers a supervisor the Escalate control for an open ticket', async () => {
    renderPage('Department Supervisor');

    expect(
      await screen.findByTestId('escalate-open-INC-20261104-0014')
    ).toBeInTheDocument();
  });

  it('hides the Escalate control for a resolved ticket', async () => {
    fetchSlaEscalations.mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [escalation({ incident_status: 'RESOLVED' })],
    });
    renderPage('Department Supervisor');

    fireEvent.click(await screen.findByRole('button', { name: 'View all' }));
    await screen.findByTestId('escalation-row-INC-20261104-0014');
    expect(
      screen.queryByTestId('escalate-open-INC-20261104-0014')
    ).not.toBeInTheDocument();
  });

  it('says so when nothing is escalated', async () => {
    fetchSlaEscalations.mockResolvedValue({
      count: 0,
      next: null,
      previous: null,
      results: [],
    });
    renderPage('Department Supervisor');
    await waitForQueue();

    expect(await screen.findByTestId('escalations-empty')).toHaveTextContent(
      'Nothing has been escalated to you.'
    );
  });

  it('asks for a campus and department when the profile has none', async () => {
    renderPage('Department Supervisor', '', '');

    expect(await screen.findByTestId('escalations-missing-scope')).toHaveTextContent(
      'Ask your administrator to set your campus and department'
    );
    expect(fetchSlaEscalations).not.toHaveBeenCalled();
  });
});

describe('Escalated to me: Department Head', () => {
  const tierThree = (overrides: Partial<SlaEscalationDto> = {}) =>
    escalation({
      id: 31,
      incident_ticket_number: 'INC-20261105-0007',
      incident_title: 'Badge reader rejects every card',
      event_type: 'TIER3_ELAPSED',
      reason: 'Tier 3 escalation',
      tier: 3,
      incident_campus: 'Kampala Campus',
      ...overrides,
    });

  it('reads the escalation endpoint and shows each ticket\'s campus', async () => {
    fetchSlaEscalations.mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [tierThree()],
    });
    renderPage('Department Head');

    const row = await screen.findByTestId('escalation-row-INC-20261105-0007');
    expect(within(row).getByText('Tier 3')).toBeInTheDocument();
    expect(within(row).getByText('Kampala Campus')).toBeInTheDocument();
    expect(within(row).getByText('Tier 3 escalation')).toBeInTheDocument();
    expect(fetchOfficerQueue).not.toHaveBeenCalled();
  });

    it('does not offer a head the Escalate control', async () => {
    renderPage('Department Head');

    await screen.findByTestId('escalation-row-INC-20261104-0014');
    expect(
      screen.queryByTestId('escalate-open-INC-20261104-0014')
    ).not.toBeInTheDocument();
  });

  it('lets a head acknowledge an escalation', async () => {
    fetchSlaEscalations.mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [tierThree()],
    });
    renderPage('Department Head');

    fireEvent.click(await screen.findByTestId('escalation-ack-INC-20261105-0007'));

    await waitFor(
      () => expect(acknowledgeSlaEscalation).toHaveBeenCalledWith(31),
      SETTLE
    );
  });

  it('shows who escalated by hand and what they wrote', async () => {
    fetchSlaEscalations.mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [
        tierThree({
          event_type: 'MANUAL_TIER3',
          reason: 'Escalated to Tier 3 manually',
          note: 'Needs budget approval',
          escalated_by_name: 'Mary W.',
        }),
      ],
    });
    renderPage('Department Head');

    expect(
      await screen.findByTestId('escalation-note-INC-20261105-0007')
    ).toHaveTextContent('Mary W.: Needs budget approval');
  });

  it('reports the backend reason when the escalation endpoint refuses the head', async () => {
    fetchSlaEscalations.mockRejectedValue(
      httpError(403, { detail: 'You do not have access to a campus department queue.' })
    );
    renderPage('Department Head');

    expect(await screen.findByTestId('escalations-no-access')).toHaveTextContent(
      'You do not have access to a campus department queue.'
    );
    expect(screen.getByTestId('escalations-no-access-retry')).toBeInTheDocument();
  });

  it('asks only for a department, which is all its scope needs', async () => {
    renderPage('Department Head', '', '');
    expect(await screen.findByTestId('escalations-missing-scope')).toBeInTheDocument();
    expect(fetchSlaEscalations).not.toHaveBeenCalled();

    cleanup();

    renderPage('Department Head', '', 'ICT');
    await waitForQueue();
    expect(screen.queryByTestId('escalations-missing-scope')).not.toBeInTheDocument();
  });
});

describe('Escalated to me: Administrator', () => {
  it('reads the escalation endpoint without a campus or department', async () => {
    renderPage('Administrator', '', '');

    expect(
      await screen.findByTestId('escalation-row-INC-20261104-0014')
    ).toBeInTheDocument();
    expect(fetchSlaEscalations).toHaveBeenCalled();
    expect(fetchOfficerQueue).not.toHaveBeenCalled();
  });

  it('takes the administrator back to the dashboard', async () => {
    renderPage('Administrator', '', '');

    expect(await screen.findByTestId('escalation-row-INC-20261104-0014')).toBeInTheDocument();
    const heading = screen.getByRole('heading', { name: 'Escalations addressed to you' });
    const backButton = screen.getByRole('button', { name: 'Back' });
    expect(heading.parentElement).toContainElement(backButton);
    fireEvent.click(backButton);

    expect(screen.getByTestId('current-path')).toHaveTextContent('/admin');
  });
});