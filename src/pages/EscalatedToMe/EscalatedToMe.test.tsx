import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, useLocation } from 'react-router-dom';
import type { SlaEscalationDto } from '../../api/escalations';
import type { OfficerQueueDto, OfficerQueueItemDto } from '../../api/officer';
import type { EligibleTechnician } from '../../api/supervisorActions';
import { UserContext, type UserContextValue } from '../../context/UserContext';
import { permissionsFor } from '../../utils/permissions';
import { formatMoment } from './escalationRows';
import { EscalatedToMe } from './EscalatedToMe';

const fetchSlaEscalations = vi.fn();
const fetchOfficerQueue = vi.fn();
const acceptTicket = vi.fn();
const fetchEligibleTechnicians = vi.fn();
const reassignTicket = vi.fn();

/**
 * The page reads four backend endpoints and nothing else: the escalation
 * queue, the department queue, the ticket's accept endpoint and the people the
 * ticket can be handed to. All four are mocked here so no test depends on
 * sample data or on a running backend.
 */
vi.mock('../../api/escalations', () => ({
  fetchSlaEscalations: (...args: unknown[]) => fetchSlaEscalations(...args),
}));

vi.mock('../../api/officer', () => ({
  fetchOfficerQueue: (...args: unknown[]) => fetchOfficerQueue(...args),
  acceptTicket: (...args: unknown[]) => acceptTicket(...args),
}));

vi.mock('../../api/supervisorActions', () => ({
  fetchEligibleTechnicians: (...args: unknown[]) =>
    fetchEligibleTechnicians(...args),
  reassignTicket: (...args: unknown[]) => reassignTicket(...args),
}));

/** Longer than the default so a loaded CI runner cannot fail on speed. */
const SETTLE = { timeout: 15_000 };

// Every wait in this file is allowed to be slow; the default 5 s is too tight on
// a loaded CI runner.
vi.setConfig({ testTimeout: 30_000 });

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

const officer = (overrides: Partial<EligibleTechnician> = {}): EligibleTechnician => ({
  technician_id: 41,
  name: 'Peter Otieno',
  active_ticket_count: 3,
  campus: 'Main Campus',
  department: 'ICT',
  ...overrides,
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
  fetchOfficerQueue.mockReset().mockResolvedValue(queue([ticket()]));
  acceptTicket.mockReset().mockResolvedValue({
    ticket_number: 'INC-20261104-0014',
    kind: 'incident',
    status: 'OPEN',
    assigned_to_id: 21,
    assigned_to_name: 'Grace Achieng',
    accepted_at: '2026-11-04T09:00:00Z',
    last_updated: '2026-11-04T09:00:00Z',
  });
  fetchEligibleTechnicians.mockReset().mockResolvedValue([
    officer(),
    officer({ technician_id: 42, name: 'Amina Yusuf', active_ticket_count: 0 }),
  ]);
  reassignTicket.mockReset().mockResolvedValue({
    ticket_number: 'INC-20261104-0014',
    status: 'OPEN',
    assigned_to_id: 41,
    assigned_to_name: 'Peter Otieno',
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

describe('Escalated to me: the table', () => {
  it('shows the ticket number and its title in the first column', async () => {
    renderPage('Department Supervisor');
    await waitForQueue();

    const row = await screen.findByTestId('escalation-row-INC-20261104-0014');
    expect(within(row).getByText('INC-20261104-0014')).toBeInTheDocument();
    const title = within(row).getByText('Printer on the third floor is offline');
    expect(title).toHaveAttribute('title', 'Printer on the third floor is offline');
    expect(within(row).getByText('Tier 2')).toBeInTheDocument();
    expect(
      within(row).getByText(formatMoment('2026-11-04T08:15:00Z'))
    ).toBeInTheDocument();
    expect(screen.getByTestId('escalation-count')).toHaveTextContent('1 escalation');
    expect(screen.queryByTestId('escalations-dashboard-back')).not.toBeInTheDocument();
    expect(fetchOfficerQueue).not.toHaveBeenCalled();
  });

  it('marks an overdue target in red', async () => {
    renderPage('Department Supervisor');
    await waitForQueue();

    const due = await screen.findByTestId('escalation-sla-INC-20261104-0014');
    expect(due).toHaveClass('etm-overdue');
  });

  it('does not mark a target that is still ahead', async () => {
    fetchSlaEscalations.mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [escalation({ sla_due_at: '2099-01-01T00:00:00Z' })],
    });
    renderPage('Department Supervisor');
    await waitForQueue();

    const due = await screen.findByTestId('escalation-sla-INC-20261104-0014');
    expect(due).not.toHaveClass('etm-overdue');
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

describe('Escalated to me: accept', () => {
  it('accepts the ticket, turns green and says who accepted it', async () => {
    renderPage('Department Supervisor');
    await waitForQueue();

    fireEvent.click(await screen.findByTestId('escalation-accept-INC-20261104-0014'));

    await waitFor(
      () => expect(acceptTicket).toHaveBeenCalledWith('INC-20261104-0014'),
      SETTLE
    );
    expect(
      await screen.findByTestId('escalation-accept-INC-20261104-0014-state')
    ).toHaveTextContent('Accepted');
    expect(screen.getByText('You accepted INC-20261104-0014')).toBeInTheDocument();
    expect(
      screen.queryByTestId('escalation-accept-INC-20261104-0014')
    ).not.toBeInTheDocument();
  });

  it('shows the green state straight away for a ticket already accepted by me', async () => {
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
      await screen.findByTestId('escalation-accept-INC-20261104-0014-state')
    ).toHaveTextContent('Accepted');
  });

  it('says someone else accepted it rather than offering the button', async () => {
    fetchSlaEscalations.mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [
        escalation({
          acknowledged: true,
          acknowledged_at: '2026-11-04T09:00:00Z',
          acknowledged_by_id: 33,
        }),
      ],
    });
    renderPage('Department Supervisor');
    await waitForQueue();

    expect(
      await screen.findByTestId('escalation-accept-INC-20261104-0014-state')
    ).toHaveTextContent('Accepted by another');
  });

  it('shows the API message and returns the button when the backend refuses', async () => {
    acceptTicket.mockRejectedValue(
      httpError(409, { detail: 'This ticket is not assigned to you.' })
    );
    renderPage('Department Supervisor');
    await waitForQueue();

    fireEvent.click(await screen.findByTestId('escalation-accept-INC-20261104-0014'));

    expect(await screen.findByText('This ticket is not assigned to you.')).toBeInTheDocument();
    expect(
      screen.getByTestId('escalation-accept-INC-20261104-0014')
    ).toHaveTextContent('Accept this ticket');
  });

  it('disables the button for a Department Head and says why', async () => {
    renderPage('Department Head');
    await waitForQueue();

    const button = await screen.findByTestId('escalation-accept-INC-20261104-0014');
    expect(button).toBeDisabled();
    expect(
      screen.getByText('Only the assigned officer or supervisor can accept.')
    ).toBeInTheDocument();
  });
});

describe('Escalated to me: reassign', () => {
  const openPanel = async () => {
    fireEvent.click(await screen.findByTestId('escalation-reassign-INC-20261104-0014'));
    return screen.findByRole('dialog', {}, SETTLE);
  };

  it('lists the people the ticket can be handed to', async () => {
    renderPage('Department Supervisor');
    await waitForQueue();

    const panel = await openPanel();

    expect(fetchEligibleTechnicians).toHaveBeenCalledWith('INC-20261104-0014');
    expect(within(panel).getByText('Campus Action Officers')).toBeInTheDocument();
    expect(await within(panel).findByText('Peter Otieno', {}, SETTLE)).toBeInTheDocument();
    expect(within(panel).getByText('3 open')).toBeInTheDocument();
    expect(within(panel).getByText('Amina Yusuf')).toBeInTheDocument();
    expect(within(panel).getByText('Department Heads')).toBeInTheDocument();
    expect(
      within(panel).getByText(/a ticket can only be reassigned to a Campus Action Officer/i)
    ).toBeInTheDocument();
  });

  it('filters the list with the search box', async () => {
    renderPage('Department Supervisor');
    await waitForQueue();
    const panel = await openPanel();
    await within(panel).findByText('Peter Otieno', {}, SETTLE);

    fireEvent.change(within(panel).getByLabelText('Search people'), {
      target: { value: 'amina' },
    });

    expect(within(panel).queryByText('Peter Otieno')).not.toBeInTheDocument();
    expect(within(panel).getByText('Amina Yusuf')).toBeInTheDocument();
  });

  it('says nobody is available when the endpoint answers with no one', async () => {
    fetchEligibleTechnicians.mockResolvedValue([]);
    renderPage('Department Supervisor');
    await waitForQueue();

    const panel = await openPanel();
    expect(
      await within(panel).findByTestId('escalation-reassign-INC-20261104-0014-empty', {}, SETTLE)
    ).toHaveTextContent('No one available to reassign to.');
  });

  it('confirms, reassigns with a default reason, turns teal and leaves the list', async () => {
    renderPage('Department Supervisor');
    await waitForQueue();
    const panel = await openPanel();

    fireEvent.click(await within(panel).findByText('Peter Otieno', {}, SETTLE));
    expect(
      within(panel).getByText('Reassign INC-20261104-0014 to Peter Otieno?')
    ).toBeInTheDocument();

    fireEvent.click(within(panel).getByTestId('escalation-reassign-INC-20261104-0014-confirm'));

    await waitFor(
      () =>
        expect(reassignTicket).toHaveBeenCalledWith(
          'INC-20261104-0014',
          41,
          'Reassigned from the escalations page.'
        ),
      SETTLE
    );
    expect(
      await screen.findByTestId('escalation-reassign-INC-20261104-0014-state')
    ).toHaveTextContent('Reassigned to Peter');
    expect(
      screen.getByText('INC-20261104-0014 reassigned to Peter Otieno')
    ).toBeInTheDocument();
    await waitFor(
      () =>
        expect(
          screen.queryByTestId('escalation-row-INC-20261104-0014')
        ).not.toBeInTheDocument(),
      { timeout: 8000 }
    );
  });

  it('sends the note as the reason when one is written', async () => {
    renderPage('Department Supervisor');
    await waitForQueue();
    const panel = await openPanel();

    fireEvent.click(await within(panel).findByText('Amina Yusuf', {}, SETTLE));
    fireEvent.change(within(panel).getByPlaceholderText('Why are you handing this over?'), {
      target: { value: 'She covers Main Campus this week.' },
    });
    fireEvent.click(within(panel).getByTestId('escalation-reassign-INC-20261104-0014-confirm'));

    await waitFor(
      () =>
        expect(reassignTicket).toHaveBeenCalledWith(
          'INC-20261104-0014',
          42,
          'She covers Main Campus this week.'
        ),
      SETTLE
    );
  });

  it('shows the API message and restores the button when the backend refuses', async () => {
    reassignTicket.mockRejectedValue(
      httpError(403, { detail: 'Only a supervisor can reassign this ticket.' })
    );
    renderPage('Department Supervisor');
    await waitForQueue();
    const panel = await openPanel();

    fireEvent.click(await within(panel).findByText('Peter Otieno', {}, SETTLE));
    fireEvent.click(within(panel).getByTestId('escalation-reassign-INC-20261104-0014-confirm'));

    expect(
      await screen.findByText('Only a supervisor can reassign this ticket.')
    ).toBeInTheDocument();
    expect(
      screen.getByTestId('escalation-reassign-INC-20261104-0014')
    ).toHaveTextContent('Reassign');
  });

  it('closes the panel on Escape', async () => {
    renderPage('Department Supervisor');
    await waitForQueue();
    const panel = await openPanel();

    fireEvent.keyDown(document, { key: 'Escape' });

    await waitFor(
      () => expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
      SETTLE
    );
    expect(panel).not.toBeInTheDocument();
  });

  it('hides reassign for a resolved ticket', async () => {
    fetchSlaEscalations.mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [escalation({ incident_status: 'RESOLVED' })],
    });
    renderPage('Department Supervisor');
    await waitForQueue();

    // Finished tickets are behind "View all", which is where a stale
    // escalation would still be visible.
    fireEvent.click(await screen.findByTestId('escalations-toggle'));
    await screen.findByTestId('escalation-row-INC-20261104-0014');
    expect(
      screen.queryByTestId('escalation-reassign-INC-20261104-0014')
    ).not.toBeInTheDocument();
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

  it('reads the escalation endpoint for its own department', async () => {
    fetchSlaEscalations.mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [tierThree()],
    });
    renderPage('Department Head');

    const row = await screen.findByTestId('escalation-row-INC-20261105-0007');
    expect(within(row).getByText('Tier 3')).toBeInTheDocument();
    expect(fetchOfficerQueue).not.toHaveBeenCalled();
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

  it('puts Back on the heading row and takes the administrator to the dashboard', async () => {
    renderPage('Administrator', '', '');

    expect(
      await screen.findByTestId('escalation-row-INC-20261104-0014')
    ).toBeInTheDocument();
    const heading = screen.getByRole('heading', { name: 'Escalations addressed to you' });
    const backButton = screen.getByRole('button', { name: 'Back' });
    expect(heading.parentElement).toContainElement(backButton);
    expect(backButton.className).toContain('etm-back');

    fireEvent.click(backButton);
    expect(screen.getByTestId('current-path')).toHaveTextContent('/admin');
  });
});
