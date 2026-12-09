import { cleanup, configure, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type {
  OfficerAssignmentDto,
  OfficerQueueDto,
  OfficerQueueItemDto,
  OfficerStatusResultDto,
  WorkNoteDto,
} from '../../api/officer';
import { apiClient } from '../../api/client';
import type { CertificateSummary, StaffCertificate } from '../../api/certificates';
import { certificateSummary, staffCertificate } from '../../test/certificateFixture';
import type { TicketDetailsDto } from '../../api/ticketDetails';
import { UserContext, type UserContextValue } from '../../context/UserContext';
import { permissionsFor } from '../../utils/permissions';
import { CampusActionOfficer } from './CampusActionOfficer';

const fetchOfficerQueue = vi.fn();
const claimTicket = vi.fn();
const acceptTicket = vi.fn();
const updateOfficerTicketStatus = vi.fn();
const fetchWorkNotes = vi.fn();
const createWorkNote = vi.fn();
const applyRequestLifecycle = vi.fn();
const fetchResourceOptions = vi.fn();
const fetchRequestReview = vi.fn();

/**
 * A loaded CI runner can take seconds to answer a request and paint the result,
 * so nothing here depends on a fixed delay or on the 5 s default: every query
 * waits up to 15 s, which is inside the 20 s test budget that is set below.
 */
configure({ asyncUtilTimeout: 15_000 });
vi.setConfig({ testTimeout: 20_000 });

const SETTLE = { timeout: 15_000 };

/**
 * The page talks to the ticket service only, so every endpoint it reaches is
 * replaced here: nothing is served from sample data.
 */
vi.mock('../../api/officer', () => ({
  fetchOfficerQueue: (...args: unknown[]) => fetchOfficerQueue(...args),
  claimTicket: (...args: unknown[]) => claimTicket(...args),
  acceptTicket: (...args: unknown[]) => acceptTicket(...args),
  updateOfficerTicketStatus: (...args: unknown[]) => updateOfficerTicketStatus(...args),
  fetchWorkNotes: (...args: unknown[]) => fetchWorkNotes(...args),
  createWorkNote: (...args: unknown[]) => createWorkNote(...args),
  applyRequestLifecycle: (...args: unknown[]) => applyRequestLifecycle(...args),
  fetchResourceOptions: (...args: unknown[]) => fetchResourceOptions(...args),
  fetchRequestReview: (...args: unknown[]) => fetchRequestReview(...args),
}));

const ME = 21;
const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();

const ticket = (overrides: Partial<OfficerQueueItemDto> = {}): OfficerQueueItemDto => ({
  ticket_number: 'INC-20261104-0014',
  kind: 'incident',
  title: 'Printer on the third floor is offline',
  status: 'OPEN',
  state: 'OPEN',
  state_label: 'Open',
  priority: 'P2',
  sla: null,
  required_by: null,
  category: 'Hardware',
  subcategory: 'Printer',
  location: 'Block B, Room 12',
  campus_id: 1,
  campus: 'Main Campus',
  department_id: 4,
  department: 'ICT',
  reported_by: 'Mary W.',
  assigned_to_id: null,
  assigned_to_name: '',
  accepted_at: null,
  auto_assigned: false,
  routing_reason: 'Lowest active workload (0 tickets) in Main Campus · ICT',
  picked_up: false,
  suggested_for_me: false,
  suggested_for: [{ id: 31, name: 'Sharon M.' }],
  was_reopened: false,
  created_at: hoursAgo(2),
  age_days: 0,
  current_escalation_tier: null,
  ...overrides,
});

/** One unassigned ticket, one waiting to be accepted, one already accepted. */
const QUEUE: OfficerQueueDto = {
  count: 3,
  scope: { role: 'Campus Action Officer', campus: 'Main Campus', department: 'ICT' },
  results: [
    ticket(),
    ticket({
      ticket_number: 'INC-20261104-0021',
      title: 'Payroll client crashes on startup',
      priority: 'P3',
      assigned_to_id: ME,
      assigned_to_name: 'Grace Achieng',
      routing_reason: 'Assigned to the officer on duty for ICT.',
      created_at: hoursAgo(30),
      age_days: 1,
    }),
    ticket({
      ticket_number: 'INC-20261104-0018',
      title: 'Projector in the main hall has no signal',
      status: 'IN_PROGRESS',
      state: 'IN_PROGRESS',
      state_label: 'In progress',
      priority: 'P1',
      assigned_to_id: ME,
      assigned_to_name: 'Grace Achieng',
      accepted_at: hoursAgo(4),
      picked_up: true,
      routing_reason: 'Accepted into the Main Campus · ICT queue.',
      created_at: hoursAgo(26),
      age_days: 1,
    }),
  ],
};

const assignment = (overrides: Partial<OfficerAssignmentDto> = {}): OfficerAssignmentDto => ({
  ticket_number: 'INC-20261104-0014',
  kind: 'incident',
  status: 'IN_PROGRESS',
  assigned_to_id: ME,
  assigned_to_name: 'Grace Achieng',
  accepted_at: hoursAgo(0),
  last_updated: hoursAgo(0),
  ...overrides,
});

const statusResult = (
  overrides: Partial<OfficerStatusResultDto> = {}
): OfficerStatusResultDto => ({
  ticket_number: 'INC-20261104-0018',
  kind: 'incident',
  status: 'RESOLVED',
  status_label: 'Resolved',
  resolution_summary: '',
  resolved_at: hoursAgo(0),
  closure_deadline_at: null,
  last_updated: hoursAgo(0),
  ...overrides,
});

const note = (overrides: Partial<WorkNoteDto> = {}): WorkNoteDto => ({
  id: 7,
  body: 'Ordered a new fuser unit.',
  author_id: ME,
  author_name: 'Grace Achieng',
  created_at: hoursAgo(5),
  ...overrides,
});

const ticketDetails = (): TicketDetailsDto => ({
  ticket_number: 'INC-20261104-0014',
  kind: 'incident',
  title: 'Printer on the third floor is offline',
  status: 'OPEN',
  description: 'The printer is unavailable before the afternoon lecture.',
  location: 'Block B, Room 12',
  raised_by: 'Mary W.',
  raised_by_email: 'mary@example.test',
  raised_by_phone: '',
  source: 'Public form',
  category: 'Hardware',
  subcategory: 'Printer',
  created_at: '2026-11-19T08:00:00Z',
  accepted_at: null,
  resolved_at: null,
  closed_at: null,
  sla_due_at: '2026-11-25T18:00:00Z',
  resolution_summary: '',
  history: [{
    action: 'PRIORITY_CHANGED',
    label: 'Priority changed',
    by: 'Sam',
    role: 'Department Supervisor',
    change: 'Medium → High',
    reason: 'Classes begin soon',
    at: '2026-11-19T10:00:00Z',
  }],
});

const httpError = (status: number, data: unknown) =>
  Object.assign(new Error(`Request failed with status ${status}`), {
    isAxiosError: true,
    response: { status, data },
  });

/**
 * Every plain GET the page makes. The certificate routes are answered here too:
 * the banner asks which certificate belongs to the ticket, then asks for that
 * certificate so its button can name the step it opens.
 */
const answerRequests = ({
  summary,
  detail,
}: {
  summary: CertificateSummary | null;
  detail?: StaffCertificate;
}) => {
  vi.spyOn(apiClient, 'get').mockImplementation((async (url: string) => {
    if (detail && url.includes(`/certificates/${detail.certificate_no}/`)) {
      return { data: detail };
    }
    if (url.includes('/certificates/')) {
      const results = summary ? [summary] : [];
      return {
        data: { count: results.length, awaiting_my_signature: results.length, results },
      };
    }
    return {
      data: url.endsWith('/details/')
        ? ticketDetails()
        : url.endsWith('/attachments/')
          ? { attachments: [] }
          : {},
    };
  }) as never);
};

interface RenderOptions {
  campus?: string;
  department?: string;
  role?: string;
}

const renderAt = (path = '/officer', options: RenderOptions = {}) => {
  const role = options.role ?? 'Campus Action Officer';
  const permissions = permissionsFor(role);
  const value = {
    profile: {
      fullName: 'Grace Achieng',
      username: 'gachieng',
      email: 'grace.achieng@greenhill.ac.ke',
      phone: '',
      campus: options.campus ?? 'Main Campus',
      department: options.department ?? 'ICT',
      role,
      bio: '',
      avatar: '',
    },
    dto: { id: ME },
    permissions,
    can: (permission: string) => permissions.includes(permission as never),
  } as unknown as UserContextValue;

  // The certificate cards ask through React Query, so every page needs a client.
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <UserContext.Provider value={value}>
          <Routes>
            <Route path="/officer" element={<CampusActionOfficer />} />
            <Route path="/officer/incidents" element={<CampusActionOfficer kind="incident" />} />
            <Route
              path="/officer/service-requests"
              element={<CampusActionOfficer kind="service" />}
            />
            <Route path="/officer/tickets/:ticketId" element={<CampusActionOfficer />} />
          </Routes>
        </UserContext.Provider>
      </MemoryRouter>
    </QueryClientProvider>
  );
};

const rowIds = () =>
  screen
    .getAllByTestId(/^officer-row-/)
    .map((row) => within(row).getByText(/^INC-/).textContent);

/** The base queue plus a few extra tickets, for one-off cases. */
const queueWith = (...extra: OfficerQueueItemDto[]): OfficerQueueDto => ({
  ...QUEUE,
  count: QUEUE.count + extra.length,
  results: [...QUEUE.results, ...extra],
});

beforeEach(() => {
  vi.stubEnv('VITE_SSO_ENABLED', 'true');
  answerRequests({ summary: null });
  fetchOfficerQueue.mockReset().mockResolvedValue(QUEUE);
  claimTicket.mockReset().mockResolvedValue(assignment());
  acceptTicket.mockReset().mockResolvedValue(assignment({ ticket_number: 'INC-20261104-0021' }));
  updateOfficerTicketStatus.mockReset().mockResolvedValue(statusResult());
  fetchWorkNotes.mockReset().mockResolvedValue([]);
  createWorkNote.mockReset();
  applyRequestLifecycle.mockReset();
  // By default the request is a task: nothing in stock to compare.
  fetchRequestReview.mockReset().mockResolvedValue({
    kind: 'task',
    asked: { quantity: null, starts_at: null, ends_at: null, needed_by: null },
    options: null,
    provider: { name: 'Grace Achieng', email: 'grace@example.com', phone: '+256700000000', role: 'Campus Action Officer', department: 'Transport' },
    schedule: { open: 3, waiting_review: 1, slots: [], clashes: [] },
    procurement_url: 'https://procurement.example.com',
  });
  // By default there is no stock on the register, so approving is one click.
  fetchResourceOptions.mockReset().mockResolvedValue({
    borrowed: true,
    needs_resource: false,
    quantity: 1,
    starts_at: null,
    ends_at: null,
    suggested_id: null,
    can_override: false,
    resources: [],
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe('Campus Action Officer queue', () => {
  it('lists the queue the ticket service answers with', async () => {
    renderAt();

    expect(await screen.findByTestId('officer-row-INC-20261104-0014')).toBeInTheDocument();
    expect(screen.getByTestId('officer-row-INC-20261104-0021')).toBeInTheDocument();
    expect(screen.getByTestId('officer-row-INC-20261104-0018')).toBeInTheDocument();
    expect(screen.getByTestId('officer-ticket-count')).toHaveTextContent('3 of 3');
    expect(fetchOfficerQueue).toHaveBeenCalledTimes(1);
  });

  it('counts closed tickets on the COMPLETED card and filters the queue to them', async () => {
    fetchOfficerQueue.mockResolvedValue({
      ...QUEUE,
      count: 4,
      results: [
        ...QUEUE.results,
        ticket({
          ticket_number: 'INC-20261104-0025',
          title: 'Lab desktop in Block C will not boot',
          status: 'CLOSED',
          state: 'CLOSED',
          state_label: 'Closed',
          assigned_to_id: ME,
          assigned_to_name: 'Grace Achieng',
          accepted_at: hoursAgo(50),
          created_at: hoursAgo(72),
          age_days: 3,
        }),
      ],
    });
    renderAt();
    await screen.findByTestId('officer-row-INC-20261104-0014');

    // A closed ticket counts as completed only, never as resolved.
    expect(screen.getByTestId('officer-stat-resolved')).toHaveTextContent('0');
    const completed = screen.getByTestId('officer-stat-completed');
    expect(completed.tagName).toBe('BUTTON');
    expect(completed).toHaveTextContent('COMPLETED');
    expect(completed).toHaveTextContent('1');
    expect(completed).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(completed);

    expect(completed).toHaveAttribute('aria-pressed', 'true');
    expect(rowIds()).toEqual(['INC-20261104-0025']);
    expect(screen.getByTestId('officer-ticket-count')).toHaveTextContent('1 of 1');
  });

  it('shows a resolved ticket as Resolved plus "Awaiting confirmation"', async () => {
    fetchOfficerQueue.mockResolvedValue(
      queueWith(
        ticket({
          ticket_number: 'INC-20261104-0031',
          title: 'Lab desktop in Block C will not boot',
          status: 'RESOLVED',
          state: 'RESOLVED',
          state_label: 'Resolved',
          assigned_to_id: ME,
          assigned_to_name: 'Grace Achieng',
          accepted_at: hoursAgo(30),
          created_at: hoursAgo(50),
          age_days: 2,
        })
      )
    );
    renderAt();
    await screen.findByTestId('officer-row-INC-20261104-0014');

    const status = screen.getByTestId('officer-status-INC-20261104-0031');
    expect(status).toHaveClass('gh-status-stack');
    expect(status).toHaveAttribute('aria-label', 'Resolved, awaiting confirmation');
    expect(within(status).getByText('Resolved')).toBeInTheDocument();
    const waiting = within(status).getByText('Awaiting confirmation');
    expect(waiting).toHaveClass('gh-status', 'gh-status--awaiting');
    // The outlined badge swaps the status dot for a clock icon.
    expect(waiting.querySelector('svg')).not.toBeNull();
  });

  it('keeps a closed ticket on the single Closed badge', async () => {
    fetchOfficerQueue.mockResolvedValue(
      queueWith(
        ticket({
          ticket_number: 'INC-20261104-0025',
          title: 'Lab desktop in Block C will not boot',
          status: 'CLOSED',
          state: 'CLOSED',
          state_label: 'Closed',
          assigned_to_id: ME,
          assigned_to_name: 'Grace Achieng',
          accepted_at: hoursAgo(50),
          created_at: hoursAgo(72),
          age_days: 3,
        })
      )
    );
    renderAt();
    await screen.findByTestId('officer-row-INC-20261104-0014');

    const status = screen.getByTestId('officer-status-INC-20261104-0025');
    expect(status).toHaveTextContent('Closed');
    expect(status).toHaveClass('gh-status', 'closed');
    expect(status).not.toHaveClass('gh-status-stack');
    expect(status).not.toHaveAttribute('aria-label');
    expect(status.querySelector('.gh-status--awaiting')).toBeNull();
    expect(screen.queryByText('Awaiting confirmation')).not.toBeInTheDocument();
  });

  it('trusts the backend closed flag over a stale resolved status', async () => {
    fetchOfficerQueue.mockResolvedValue(
      queueWith(
        ticket({
          ticket_number: 'INC-20261104-0033',
          title: 'Projector in the main hall is dead',
          status: 'RESOLVED',
          state: 'RESOLVED',
          state_label: 'Resolved',
          closed: true,
          awaiting_confirmation: false,
          assigned_to_id: ME,
          assigned_to_name: 'Grace Achieng',
          accepted_at: hoursAgo(30),
          created_at: hoursAgo(50),
          age_days: 2,
        })
      )
    );
    renderAt();
    await screen.findByTestId('officer-row-INC-20261104-0014');

    const status = screen.getByTestId('officer-status-INC-20261104-0033');
    expect(status).toHaveTextContent('Closed');
    expect(status).not.toHaveClass('gh-status-stack');
    expect(screen.queryByText('Awaiting confirmation')).not.toBeInTheDocument();
  });

  it('shows the backend resolver, or the suggestion when nobody holds the ticket', async () => {
    renderAt();
    await screen.findByTestId('officer-row-INC-20261104-0014');

    const suggested = screen.getByTestId('officer-row-INC-20261104-0014');
    expect(within(suggested).getByText('Sharon M.')).toBeInTheDocument();
    expect(within(suggested).getByText('Suggested')).toBeInTheDocument();
    expect(within(suggested).getByText(/Lowest active workload \(0 tickets\)/)).toBeInTheDocument();

    const held = screen.getByTestId('officer-row-INC-20261104-0018');
    expect(within(held).getByText('Grace Achieng')).toBeInTheDocument();
    expect(within(held).getByText('Assigned')).toBeInTheDocument();
    expect(screen.getByTestId('officer-status-INC-20261104-0018')).toHaveTextContent('In Progress');
  });

  it('offers Assign on an unassigned ticket and Accept on one waiting to be accepted', async () => {
    renderAt();
    await screen.findByTestId('officer-row-INC-20261104-0014');

    expect(screen.getByTestId('queue-assign-INC-20261104-0014')).toBeInTheDocument();
    expect(screen.queryByTestId('queue-accept-INC-20261104-0014')).not.toBeInTheDocument();
    expect(screen.getByTestId('queue-accept-INC-20261104-0021')).toBeInTheDocument();
    // Already accepted: neither action is offered again.
    expect(screen.queryByTestId('queue-accept-INC-20261104-0018')).not.toBeInTheDocument();
  });

  it('claims an unassigned ticket for the officer', async () => {
    renderAt();
    await screen.findByTestId('officer-row-INC-20261104-0014');

    fireEvent.click(screen.getByTestId('queue-assign-INC-20261104-0014'));

    await waitFor(() => expect(claimTicket).toHaveBeenCalledWith('INC-20261104-0014'), SETTLE);
    expect(await screen.findByText('INC-20261104-0014 assigned to you')).toBeInTheDocument();
    expect(screen.getByTestId('officer-status-INC-20261104-0014')).toHaveTextContent('In Progress');
    expect(screen.queryByTestId('queue-assign-INC-20261104-0014')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('queue-view-mine'));
    expect(screen.getByTestId('officer-row-INC-20261104-0014')).toBeInTheDocument();
  });

  it('accepts a ticket that was already assigned to the officer', async () => {
    renderAt();
    await screen.findByTestId('officer-row-INC-20261104-0021');

    fireEvent.click(screen.getByTestId('queue-accept-INC-20261104-0021'));

    await waitFor(() => expect(acceptTicket).toHaveBeenCalledWith('INC-20261104-0021'), SETTLE);
    expect(await screen.findByText('INC-20261104-0021 accepted')).toBeInTheDocument();
    expect(screen.getByTestId('officer-status-INC-20261104-0021')).toHaveTextContent('In Progress');
    expect(screen.queryByTestId('queue-accept-INC-20261104-0021')).not.toBeInTheDocument();
  });

  it('reports why a ticket could not be claimed', async () => {
    claimTicket.mockRejectedValue(
      httpError(409, { detail: 'This ticket is already assigned to someone else.' })
    );
    renderAt();
    await screen.findByTestId('officer-row-INC-20261104-0014');

    fireEvent.click(screen.getByTestId('queue-assign-INC-20261104-0014'));

    expect(
      await screen.findByText('This ticket is already assigned to someone else.')
    ).toBeInTheDocument();
    expect(screen.getByTestId('queue-assign-INC-20261104-0014')).toBeInTheDocument();
  });

  it('filters the queue by search, status, priority, and assignee', async () => {
    renderAt();
    await screen.findByTestId('officer-row-INC-20261104-0014');

    fireEvent.change(screen.getByTestId('queue-filter-search'), { target: { value: 'printer' } });
    expect(rowIds()).toEqual(['INC-20261104-0014']);

    fireEvent.click(screen.getByTestId('queue-filter-clear'));
    fireEvent.change(screen.getByTestId('queue-filter-status'), { target: { value: 'In Progress' } });
    expect(rowIds()).toEqual(['INC-20261104-0018']);

    fireEvent.click(screen.getByTestId('queue-filter-clear'));
    fireEvent.change(screen.getByTestId('queue-filter-priority'), { target: { value: 'Critical' } });
    expect(rowIds()).toEqual(['INC-20261104-0018']);

    fireEvent.click(screen.getByTestId('queue-filter-clear'));
    fireEvent.change(screen.getByTestId('queue-filter-assignee'), { target: { value: 'unassigned' } });
    expect(rowIds()).toEqual(['INC-20261104-0014']);
  });

  it('sorts tickets by a selected column in either direction', async () => {
    renderAt();
    await screen.findByTestId('officer-row-INC-20261104-0014');

    const reportedOnHeader = screen.getByTestId('queue-sort-reportedOn').closest('th');
    expect(reportedOnHeader).toHaveAttribute('aria-sort', 'descending');
    expect(rowIds()).toEqual([
      'INC-20261104-0014',
      'INC-20261104-0018',
      'INC-20261104-0021',
    ]);

    const idHeader = screen.getByTestId('queue-sort-id').closest('th');
    expect(idHeader).toHaveAttribute('aria-sort', 'none');

    fireEvent.click(screen.getByTestId('queue-sort-id'));
    expect(idHeader).toHaveAttribute('aria-sort', 'ascending');
    expect(rowIds()).toEqual([
      'INC-20261104-0014',
      'INC-20261104-0018',
      'INC-20261104-0021',
    ]);

    fireEvent.click(screen.getByTestId('queue-sort-id'));
    expect(idHeader).toHaveAttribute('aria-sort', 'descending');
    expect(rowIds()[0]).toBe('INC-20261104-0021');
    expect(rowIds().at(-1)).toBe('INC-20261104-0014');
  });
});

describe('Campus Action Officer ticket page', () => {
it('calls the card Request details for a service request, and Incident details for an incident', async () => {
    fetchOfficerQueue.mockResolvedValue({
      count: 1,
      scope: QUEUE.scope,
      results: [
        ticket({
          ticket_number: 'REQ-20261127-0010',
          kind: 'service',
          title: 'Replace a classroom projector',
          priority: null,
        }),
      ],
    });
    renderAt('/officer/tickets/REQ-20261127-0010');

    const card = await screen.findByTestId('incident-details-card');
    expect(within(card).getByRole('heading', { name: 'Request details' })).toBeInTheDocument();
    expect(within(card).queryByText('Incident details')).not.toBeInTheDocument();
    expect(within(card).getByText('Request title')).toBeInTheDocument();
    // A request has no location; an incident does (checked below).
    expect(within(card).queryByText('Location')).not.toBeInTheDocument();
    cleanup();

    fetchOfficerQueue.mockResolvedValue(QUEUE);
    renderAt('/officer/tickets/INC-20261104-0014');
    const incidentCard = await screen.findByTestId('incident-details-card');
    expect(within(incidentCard).getByRole('heading', { name: 'Incident details' })).toBeInTheDocument();
    expect(within(incidentCard).getByText('Incident title')).toBeInTheDocument();
    expect(within(incidentCard).getByText('Location')).toBeInTheDocument();
  });

it('puts the details on the left and the status, notes and history on the right', async () => {
    renderAt('/officer/tickets/INC-20261104-0014');

    const page = await screen.findByTestId('officer-ticket-page');
    const [main, side] = Array.from(page.children) as HTMLElement[];
    expect(main).toHaveClass('co-ticket-main');
    expect(side).toHaveClass('co-ticket-side');
    expect(within(main).getByTestId('incident-details-card')).toBeInTheDocument();
    expect(side.children[0]).toHaveAttribute('data-testid', 'ticket-status-card');
    expect(side.children[1]).toHaveAttribute('data-testid', 'ticket-tabs-card');

    const incident = screen.getByTestId('incident-details-card');
    expect(within(incident).getByText('INC-20261104-0014')).toBeInTheDocument();
    expect(within(incident).getByText('Printer on the third floor is offline')).toBeInTheDocument();
    expect(await within(incident).findByText('No files were attached to this ticket.')).toBeInTheDocument();

    for (const field of ['Reported on', 'Due by', 'Category', 'Location', 'Reported by', 'Routing reason', 'Description']) {
      expect(within(incident).getByText(field)).toBeInTheDocument();
    }
    expect(within(incident).getByRole('link', { name: 'mary@example.test' })).toHaveAttribute(
      'href',
      'mailto:mary@example.test'
    );
    expect(within(incident).getByText('Public form')).toBeInTheDocument();
    expect(within(incident).getByText('The printer is unavailable before the afternoon lecture.')).toBeInTheDocument();

    const statusCard = screen.getByTestId('ticket-status-card');
    expect(within(statusCard).getByRole('heading', { name: 'Current Status', level: 3 })).toBeInTheDocument();
    expect(within(statusCard).getByText('Nobody is assigned to this ticket yet.')).toBeInTheDocument();

    const notesPanel = screen.getByTestId('work-notes');
    expect(within(notesPanel).getByRole('heading', { name: 'Internal notes' })).toBeInTheDocument();
    expect(within(notesPanel).getByText('Internal')).toBeInTheDocument();
    expect(within(notesPanel).getByText(/Only your team can see these notes/)).toBeInTheDocument();
    expect(within(notesPanel).getByRole('button', { name: 'Add internal note' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'History' }));
    const history = screen.getByTestId('ticket-history-card');
    expect(history).toBeVisible();
    expect(within(history).getByText('Priority changed')).toBeInTheDocument();
    expect(within(history).getByText(/Sam/)).toHaveTextContent('Sam (Department Supervisor)');
    expect(within(history).getByText('“Classes begin soon”')).toBeInTheDocument();
  });

  it('keeps Escalate and Accept with distinct styles and no cancel action', async () => {
    renderAt('/officer/tickets/INC-20261104-0021');

    const escalate = await screen.findByTestId('escalate-open-INC-20261104-0021');
    const accept = screen.getByTestId('accept-INC-20261104-0021');
    expect(escalate).toHaveClass('co-escalate-button');
    expect(escalate).toHaveClass('gh-btn-outline');
    expect(accept).toHaveClass('gh-btn-primary');
    expect(escalate.className).not.toBe(accept.className);
    expect(screen.queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument();
    expect(screen.getByTestId('ticket-status-card')).toHaveTextContent(
      'This ticket is assigned to you and is waiting to be accepted.'
    );
  });

  it('hides Accept after the ticket is accepted and leaves the status actions available', async () => {
    renderAt('/officer/tickets/INC-20261104-0018');

    await screen.findByTestId('officer-ticket-page');
    expect(screen.queryByTestId('accept-INC-20261104-0018')).not.toBeInTheDocument();
    expect(screen.getByTestId('status-INC-20261104-0018-resolved')).toBeInTheDocument();
    expect(screen.getByTestId('escalate-open-INC-20261104-0018')).toBeInTheDocument();
  });

  it('shows the queue suggestion and offers to claim the ticket', async () => {
    renderAt('/officer/tickets/INC-20261104-0014');

    expect(await screen.findByTestId('officer-ticket-page')).toBeInTheDocument();
    expect(screen.getByTestId('ticket-resolver-INC-20261104-0014')).toHaveTextContent('Sharon M.');
    expect(screen.getByTestId('ticket-resolver-INC-20261104-0014')).toHaveTextContent('Suggested');
    expect(screen.getByTestId('ticket-routing-reason-INC-20261104-0014')).toHaveTextContent(
      /Lowest active workload \(0 tickets\)/
    );
    expect(screen.getByTestId('assign-INC-20261104-0014')).toBeInTheDocument();
    expect(screen.queryByTestId('status-INC-20261104-0014-resolved')).not.toBeInTheDocument();
  });

  it('gives the officer the status controls once they claim the ticket', async () => {
    renderAt('/officer/tickets/INC-20261104-0014');
    await screen.findByTestId('officer-ticket-page');

    fireEvent.click(screen.getByTestId('assign-INC-20261104-0014'));

    // Claiming assigns *and* accepts, so the next step is the status, not Accept.
    await waitFor(
      () => expect(screen.getByTestId('ticket-status')).toHaveTextContent('In Progress'),
      SETTLE
    );
    expect(screen.getByRole('group', { name: 'Set status' })).toBeInTheDocument();
    expect(screen.queryByTestId('accept-INC-20261104-0014')).not.toBeInTheDocument();
  });

  it('offers only the statuses other than the current one', async () => {
    renderAt('/officer/tickets/INC-20261104-0018');
    await screen.findByTestId('officer-ticket-page');

    const group = screen.getByRole('group', { name: 'Set status' });
    expect(within(group).getAllByRole('button').map((button) => button.textContent?.trim())).toEqual(
      ['Pending', 'Resolved']
    );
  });

  it('sends the resolution summary to the status endpoint', async () => {
    updateOfficerTicketStatus.mockResolvedValue(
      statusResult({ resolution_summary: 'Replaced the faulty HDMI cable.' })
    );
    renderAt('/officer/tickets/INC-20261104-0018');
    await screen.findByTestId('officer-ticket-page');

    fireEvent.click(screen.getByTestId('status-INC-20261104-0018-resolved'));
    fireEvent.change(screen.getByTestId('status-message-INC-20261104-0018'), {
      target: { value: 'Replaced the faulty HDMI cable.' },
    });
    fireEvent.click(screen.getByTestId('status-submit-INC-20261104-0018'));

    await waitFor(
      () =>
        expect(updateOfficerTicketStatus).toHaveBeenCalledWith('INC-20261104-0018', {
          status: 'RESOLVED',
          resolutionSummary: 'Replaced the faulty HDMI cable.',
          holdReason: undefined,
        }),
      SETTLE
    );
    expect(await screen.findByTestId('resolution-summary')).toHaveTextContent(
      'Replaced the faulty HDMI cable.'
    );
    expect(screen.getByTestId('ticket-status')).toHaveTextContent(
      'Resolved – Awaiting Confirmation'
    );
  });

  it('sends the hold reason when the ticket is put on hold', async () => {
    updateOfficerTicketStatus.mockResolvedValue(
      statusResult({ status: 'PENDING_PARTS', status_label: 'Pending parts' })
    );
    renderAt('/officer/tickets/INC-20261104-0018');
    await screen.findByTestId('officer-ticket-page');

    fireEvent.click(screen.getByTestId('status-INC-20261104-0018-pending'));
    fireEvent.change(screen.getByTestId('status-message-INC-20261104-0018'), {
      target: { value: 'Waiting for the replacement module.' },
    });
    fireEvent.click(screen.getByTestId('status-submit-INC-20261104-0018'));

    await waitFor(
      () =>
        expect(updateOfficerTicketStatus).toHaveBeenCalledWith('INC-20261104-0018', {
          status: 'PENDING_PARTS',
          resolutionSummary: undefined,
          holdReason: 'Waiting for the replacement module.',
        }),
      SETTLE
    );
    await waitFor(
      () => expect(screen.getByTestId('ticket-status')).toHaveTextContent('Pending'),
      SETTLE
    );
  });

  it('shows the backend field error and keeps the explanation', async () => {
    updateOfficerTicketStatus.mockRejectedValue(
      httpError(400, { resolution_summary: ['Explain what was done in more detail.'] })
    );
    renderAt('/officer/tickets/INC-20261104-0018');
    await screen.findByTestId('officer-ticket-page');

    fireEvent.click(screen.getByTestId('status-INC-20261104-0018-resolved'));
    fireEvent.change(screen.getByTestId('status-message-INC-20261104-0018'), {
      target: { value: 'Fixed it somehow.' },
    });
    fireEvent.click(screen.getByTestId('status-submit-INC-20261104-0018'));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Explain what was done in more detail.'
    );
    expect(screen.getByTestId('status-message-INC-20261104-0018')).toHaveValue('Fixed it somehow.');
    expect(screen.getByTestId('ticket-status')).toHaveTextContent('In Progress');
  });

  it('does not let the officer change a ticket held by someone else', async () => {
    fetchOfficerQueue.mockResolvedValue({
      ...QUEUE,
      results: [
        ...QUEUE.results,
        ticket({
          ticket_number: 'INC-20261104-0019',
          title: 'Badge reader rejects every card',
          assigned_to_id: 44,
          assigned_to_name: 'Grace K.',
          accepted_at: hoursAgo(3),
          picked_up: true,
        }),
      ],
    });
    renderAt('/officer/tickets/INC-20261104-0019');

    expect(await screen.findByText('Grace K. is working on this ticket.')).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Set status' })).not.toBeInTheDocument();
  });

  it('explains that a ticket outside the queue is not available', async () => {
    renderAt('/officer/tickets/INC-20260101-0001');

    expect(
      await screen.findByText('This ticket is not in your campus department queue.')
    ).toBeInTheDocument();
  });

  it('labels work notes internal and stores them on the server', async () => {
    fetchWorkNotes.mockResolvedValue([
      note({ created_at: hoursAgo(5) }),
      note({ id: 6, body: 'Checked the paper tray.', created_at: hoursAgo(1) }),
    ]);
    createWorkNote.mockImplementation((_ticketNumber: string, body: string) =>
      Promise.resolve(note({ id: 8, body }))
    );
    renderAt('/officer/tickets/INC-20261104-0018');
    await screen.findByTestId('officer-ticket-page');

    const panel = screen.getByTestId('work-notes');
    expect(within(panel).getByText('Internal')).toBeInTheDocument();
    expect(await within(panel).findByText('Ordered a new fuser unit.')).toBeInTheDocument();
    expect(
      Array.from(panel.querySelectorAll('.co-note-list li strong')).map((author) =>
        author.parentElement?.textContent?.trim()
      )
    ).toEqual([
      expect.stringContaining('Checked the paper tray.'),
      expect.stringContaining('Ordered a new fuser unit.'),
    ]);
    expect(fetchWorkNotes).toHaveBeenCalledWith('INC-20261104-0018', expect.anything());

    fireEvent.change(screen.getByTestId('work-note-input-INC-20261104-0018'), {
      target: { value: 'Replaced the fuser unit and tested 20 pages.' },
    });
    fireEvent.click(screen.getByTestId('work-note-submit-INC-20261104-0018'));

    await waitFor(
      () =>
        expect(createWorkNote).toHaveBeenCalledWith(
          'INC-20261104-0018',
          'Replaced the fuser unit and tested 20 pages.'
        ),
      SETTLE
    );
    expect(
      await within(panel).findByText('Replaced the fuser unit and tested 20 pages.')
    ).toBeInTheDocument();
    expect(screen.getByTestId('work-note-input-INC-20261104-0018')).toHaveValue('');
    expect(window.localStorage.getItem('ismp.work-notes')).toBeNull();
  });

  it('reports why the work notes could not be loaded', async () => {
    fetchWorkNotes.mockRejectedValue(httpError(404, { detail: 'Not found.' }));
    renderAt('/officer/tickets/INC-20261104-0018');
    await screen.findByTestId('officer-ticket-page');

    expect(await within(screen.getByTestId('work-notes')).findByRole('alert')).toHaveTextContent(
      'Not found.'
    );
  });
});

describe('An administrator opening the campus queue', () => {
  it('sees the queue without a campus or department of their own', async () => {
    renderAt('/officer', { role: 'Administrator', campus: '', department: '' });

    expect(await screen.findAllByTestId(/^officer-row-/)).not.toHaveLength(0);
    expect(screen.queryByTestId('officer-missing-scope')).not.toBeInTheDocument();
    expect(fetchOfficerQueue).toHaveBeenCalled();
  });

  it('still asks a supervisor without a place to be given one', async () => {
    renderAt('/officer', { role: 'Department Supervisor', campus: '', department: '' });

    expect(await screen.findByTestId('officer-missing-scope')).toBeInTheDocument();
    expect(fetchOfficerQueue).not.toHaveBeenCalled();
  });
});

describe('Campus Action Officer without queue access', () => {
  it('asks for a campus and department when the profile has none', async () => {
    renderAt('/officer', { campus: '', department: '' });

    expect(await screen.findByTestId('officer-missing-scope')).toHaveTextContent(
      'Ask your administrator to set your campus and department'
    );
    expect(fetchOfficerQueue).not.toHaveBeenCalled();
  });

  it('asks for a campus and department when only the department is missing', async () => {
    renderAt('/officer', { department: '' });

    expect(await screen.findByTestId('officer-missing-scope')).toBeInTheDocument();
    expect(fetchOfficerQueue).not.toHaveBeenCalled();
  });

  it('asks the officer to sign in when single sign-on is off', async () => {
    vi.stubEnv('VITE_SSO_ENABLED', 'false');
    renderAt();

    const notice = await screen.findByTestId('officer-sign-in-required');
    expect(notice).toHaveTextContent('Sign-in required');
    expect(screen.queryByTestId('officer-sign-in-required-retry')).not.toBeInTheDocument();
    expect(fetchOfficerQueue).not.toHaveBeenCalled();
  });

  it('asks for a new session when the queue answers 401, then loads on retry', async () => {
    fetchOfficerQueue.mockRejectedValueOnce(httpError(401, { detail: 'Authentication required.' }));
    renderAt();

    const notice = await screen.findByTestId('officer-sign-in-required');
    expect(notice).toHaveTextContent('Your session is missing or has expired.');

    fireEvent.click(screen.getByTestId('officer-sign-in-required-retry'));

    await waitFor(() => expect(fetchOfficerQueue).toHaveBeenCalledTimes(2), SETTLE);
    expect(await screen.findByTestId('officer-row-INC-20261104-0014')).toBeInTheDocument();
  });

  it('reports the backend reason when the officer has no queue access', async () => {
    fetchOfficerQueue.mockRejectedValue(
      httpError(403, { detail: 'You do not have access to a campus department queue.' })
    );
    renderAt();

    const notice = await screen.findByTestId('officer-no-access');
    expect(notice).toHaveTextContent('You do not have access to a campus department queue.');
    expect(screen.getByTestId('officer-no-access-retry')).toBeInTheDocument();
  });

  it('shows a load error with a retry for any other failure', async () => {
    fetchOfficerQueue.mockRejectedValueOnce(new Error('Network down'));
    renderAt();

    const notice = await screen.findByTestId('officer-load-error');
    expect(notice).toHaveTextContent('Network down');

    fireEvent.click(screen.getByTestId('officer-load-error-retry'));

    await waitFor(() => expect(fetchOfficerQueue).toHaveBeenCalledTimes(2), SETTLE);
    expect(await screen.findByTestId('officer-row-INC-20261104-0014')).toBeInTheDocument();
  });
});


// --- Incidents and service requests are two queues ---------------------------

const request = (overrides: Partial<OfficerQueueItemDto> = {}): OfficerQueueItemDto =>
  ticket({
    ticket_number: 'REQ-20261204-0001',
    kind: 'service',
    title: 'Classroom chairs',
    priority: null,
    category: 'Facilities Management',
    subcategory: 'Request furniture',
    location: '',
    required_by: '2026-12-02T08:00:00Z',
    reported_by: 'Sarah N.',
    details: [
      { key: 'item', label: 'Item', type: 'select', value: 'Chair' },
      { key: 'quantity', label: 'Quantity', type: 'number', value: '24' },
      { key: 'room', label: 'Room or office', type: 'text', value: 'Science Block S2' },
      { key: 'reason', label: 'Reason', type: 'select', value: 'Extra need' },
    ],
    ...overrides,
  });

const MIXED: OfficerQueueDto = {
  ...QUEUE,
  count: QUEUE.count + 2,
  results: [
    ...QUEUE.results,
    request(),
    request({
      ticket_number: 'REQ-20261204-0002',
      title: 'Hall projector',
      subcategory: 'Borrow projector or screen',
      required_by: null,
      details: [],
      assigned_to_id: ME,
      assigned_to_name: 'Grace Achieng',
      status: 'IN_PROGRESS',
      state: 'IN_PROGRESS',
      state_label: 'In progress',
      accepted_at: hoursAgo(1),
      picked_up: true,
    }),
  ],
};

const requestIds = () =>
  screen.getAllByTestId(/^officer-row-/).map((row) => within(row).getByText(/^REQ-/).textContent);

describe('Incidents and service requests are separate queues', () => {
  beforeEach(() => {
    fetchOfficerQueue.mockResolvedValue(MIXED);
  });

  it('opens on the incidents and keeps requests out of the list', async () => {
    renderAt('/officer');

    expect(await screen.findByTestId('officer-row-INC-20261104-0014')).toBeInTheDocument();
    expect(screen.queryByTestId('officer-row-REQ-20261204-0001')).not.toBeInTheDocument();
    expect(screen.getByTestId('officer-ticket-count')).toHaveTextContent('3 of 3');
    expect(screen.getByRole('heading', { name: 'Incidents' })).toBeInTheDocument();
  });

  it('shows both kinds in the switch, each with how many are still open', async () => {
    renderAt('/officer');
    await screen.findByTestId('officer-row-INC-20261104-0014');

    expect(within(screen.getByTestId('officer-kind-incident')).getByText('3')).toBeInTheDocument();
    expect(within(screen.getByTestId('officer-kind-service')).getByText('2')).toBeInTheDocument();
    expect(screen.getByTestId('officer-kind-incident')).toHaveAttribute('aria-current', 'page');
    expect(screen.getByTestId('officer-kind-service')).not.toHaveAttribute('aria-current');
  });

  it('lists only the requests on the service requests page, with their own columns', async () => {
    renderAt('/officer/service-requests');

    expect(await screen.findByTestId('officer-row-REQ-20261204-0001')).toBeInTheDocument();
    expect(requestIds().sort()).toEqual(['REQ-20261204-0001', 'REQ-20261204-0002']);
    expect(screen.getByRole('heading', { name: 'Service requests' })).toBeInTheDocument();

    // No priority for a request; its answers and its date take that place.
    expect(screen.queryByRole('button', { name: /sort by priority/i })).not.toBeInTheDocument();
    expect(screen.queryByTestId('queue-filter-priority')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /sort by needed by/i })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Answers' })).toBeInTheDocument();
  });

  it('shows what the requester answered, the first three, and says how many more', async () => {
    renderAt('/officer/service-requests');
    const answers = await screen.findByTestId('officer-answers-REQ-20261204-0001');

    expect(within(answers).getByText('Item')).toBeInTheDocument();
    expect(within(answers).getByText('Chair')).toBeInTheDocument();
    expect(within(answers).getByText('Quantity')).toBeInTheDocument();
    expect(within(answers).getByText('24')).toBeInTheDocument();
    expect(within(answers).getByText('Science Block S2')).toBeInTheDocument();
    // The fourth answer is on the request itself.
    expect(within(answers).queryByText('Extra need')).not.toBeInTheDocument();
    expect(within(answers).getByText(/\+1 more on the request/)).toBeInTheDocument();

    // A request with no answers says so, and a request with no date says that too.
    expect(
      within(screen.getByTestId('officer-answers-REQ-20261204-0002')).getByText('No answers')
    ).toBeInTheDocument();
    expect(
      within(screen.getByTestId('officer-needed-REQ-20261204-0002')).getByText('No date')
    ).toBeInTheDocument();
    expect(screen.getByTestId('officer-needed-REQ-20261204-0001')).toHaveTextContent('2026');
  });

  it('names the service under the request title', async () => {
    renderAt('/officer/service-requests');
    const row = await screen.findByTestId('officer-row-REQ-20261204-0001');

    expect(within(row).getByText('Request furniture')).toBeInTheDocument();
  });

  it('searches a request by what was answered', async () => {
    renderAt('/officer/service-requests');
    await screen.findByTestId('officer-row-REQ-20261204-0001');

    fireEvent.change(screen.getByTestId('queue-filter-search'), {
      target: { value: 'science block' },
    });

    expect(requestIds()).toEqual(['REQ-20261204-0001']);
  });

  it('counts the cards from the requests only', async () => {
    renderAt('/officer/service-requests');
    await screen.findByTestId('officer-row-REQ-20261204-0001');

    // Two requests: one unassigned, one in progress and mine.
    expect(within(screen.getByTestId('officer-stat-unassigned')).getByText('1')).toBeInTheDocument();
    expect(within(screen.getByTestId('officer-stat-in-progress')).getByText('1')).toBeInTheDocument();
  });

  it('moves between the two with the switch', async () => {
    renderAt('/officer/incidents');
    await screen.findByTestId('officer-row-INC-20261104-0014');

    fireEvent.click(screen.getByTestId('officer-kind-service'));

    expect(await screen.findByTestId('officer-row-REQ-20261204-0001')).toBeInTheDocument();
    expect(screen.queryByTestId('officer-row-INC-20261104-0014')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('officer-kind-incident'));
    expect(await screen.findByTestId('officer-row-INC-20261104-0014')).toBeInTheDocument();
  });

  it('starts each side clean, so a filter from one does not hide the other', async () => {
    renderAt('/officer/incidents');
    await screen.findByTestId('officer-row-INC-20261104-0014');
    fireEvent.change(screen.getByTestId('queue-filter-priority'), { target: { value: 'High' } });

    fireEvent.click(screen.getByTestId('officer-kind-service'));

    expect(await screen.findByTestId('officer-row-REQ-20261204-0001')).toBeInTheDocument();
    expect(screen.getByTestId('officer-ticket-count')).toHaveTextContent('2 of 2');
  });

  it('goes back to the side the ticket was opened from', async () => {
    renderAt('/officer/service-requests');
    fireEvent.click(await screen.findByTestId('queue-open-REQ-20261204-0001'));
    fireEvent.click(await screen.findByRole('button', { name: /back/i }));

    expect(await screen.findByTestId('officer-row-REQ-20261204-0001')).toBeInTheDocument();
    expect(screen.queryByTestId('officer-row-INC-20261104-0014')).not.toBeInTheDocument();
  });

  it('says so when a side has nothing in it', async () => {
    fetchOfficerQueue.mockResolvedValue(QUEUE);
    renderAt('/officer/service-requests');

    expect(
      await screen.findByText(/there are no service requests in this queue yet/i)
    ).toBeInTheDocument();
  });
});


// --- The steps of a service request ------------------------------------------

const BORROWED_DETAILS = [
  { key: 'item', label: 'Item', type: 'select', value: 'Projector' },
  { key: 'quantity', label: 'Quantity', type: 'number', value: '1' },
  { key: 'return_by', label: 'Return by', type: 'datetime-local', value: '2026-12-03T17:00' },
];

const step = (overrides: Partial<OfficerQueueItemDto> = {}) =>
  request({
    ticket_number: 'REQ-20261205-0001',
    title: 'Projector for the hall',
    subcategory: 'Borrow projector or screen',
    details: BORROWED_DETAILS,
    lifecycle: 'pending',
    assigned_to_id: ME,
    assigned_to_name: 'Grace Achieng',
    accepted_at: hoursAgo(1),
    picked_up: true,
    ...overrides,
  });

const queueOf = (...rows: OfficerQueueItemDto[]): OfficerQueueDto => ({
  ...QUEUE,
  count: rows.length,
  results: rows,
});

const stage = (id: string) => within(screen.getByTestId(`officer-status-${id}`));

describe('Service request steps', () => {
  it('shows each request in its stage', async () => {
    fetchOfficerQueue.mockResolvedValue(
      queueOf(
        step(),
        step({ ticket_number: 'REQ-2', lifecycle: 'approved', approved_at: hoursAgo(1) }),
        step({ ticket_number: 'REQ-3', lifecycle: 'provided', provided_at: hoursAgo(1) }),
        step({
          ticket_number: 'REQ-4',
          lifecycle: 'completed',
          status: 'RESOLVED',
          state: 'RESOLVED',
          state_label: 'Resolved',
          awaiting_confirmation: true,
        }),
        step({
          ticket_number: 'REQ-5',
          lifecycle: 'declined',
          status: 'CLOSED',
          state: 'CLOSED',
          state_label: 'Closed',
          closed: true,
          decline_reason: 'No projector is free that day.',
        })
      )
    );
    renderAt('/officer/service-requests');
    await screen.findByTestId('officer-row-REQ-20261205-0001');

    expect(stage('REQ-20261205-0001').getByText('Pending')).toBeInTheDocument();
    expect(stage('REQ-2').getByText('Approved')).toBeInTheDocument();
    expect(stage('REQ-3').getByText('Provided')).toBeInTheDocument();
    expect(stage('REQ-4').getByText('Completed')).toBeInTheDocument();
    expect(stage('REQ-4').getByText('Awaiting confirmation')).toBeInTheDocument();
    expect(stage('REQ-5').getByText('Declined')).toBeInTheDocument();
    expect(stage('REQ-5').queryByText('Closed')).not.toBeInTheDocument();
  });

  it('offers the next step for the stage, and nothing once it is finished', async () => {
    fetchOfficerQueue.mockResolvedValue(
      queueOf(
        step(),
        step({ ticket_number: 'REQ-2', lifecycle: 'approved', approved_at: hoursAgo(1) }),
        step({ ticket_number: 'REQ-3', lifecycle: 'provided', provided_at: hoursAgo(1) }),
        step({ ticket_number: 'REQ-4', lifecycle: 'completed', status: 'RESOLVED', state: 'RESOLVED' }),
        step({ ticket_number: 'REQ-5', lifecycle: 'declined', status: 'CLOSED', state: 'CLOSED', closed: true })
      )
    );
    renderAt('/officer/service-requests');
    await screen.findByTestId('officer-row-REQ-20261205-0001');

    expect(screen.getByTestId('act-review-REQ-20261205-0001')).toBeEnabled();
    expect(screen.getByTestId('act-forward-REQ-20261205-0001')).toBeEnabled();
    expect(screen.getByTestId('act-decline-REQ-20261205-0001')).toBeEnabled();
    expect(screen.queryByTestId('act-provide-REQ-20261205-0001')).not.toBeInTheDocument();

    expect(screen.getByTestId('act-provide-REQ-2')).toHaveTextContent('Mark as provided / issued');
    expect(screen.getByTestId('act-complete-REQ-2')).toBeInTheDocument();
    expect(screen.getByTestId('act-decline-REQ-2')).toBeInTheDocument();

    expect(screen.getByTestId('act-complete-REQ-3')).toHaveTextContent('Complete / confirm return');
    expect(screen.queryByTestId('act-provide-REQ-3')).not.toBeInTheDocument();

    expect(screen.queryByTestId('request-actions-REQ-4')).not.toBeInTheDocument();
    expect(screen.queryByTestId('request-actions-REQ-5')).not.toBeInTheDocument();
  });

  it('says Complete, not confirm return, for a request with nothing to bring back', async () => {
    fetchOfficerQueue.mockResolvedValue(
      queueOf(
        step({
          lifecycle: 'provided',
          provided_at: hoursAgo(1),
          details: [{ key: 'where', label: 'Where', type: 'text', value: 'Block B' }],
        })
      )
    );
    renderAt('/officer/service-requests');

    const button = await screen.findByTestId('act-complete-REQ-20261205-0001');
    expect(button).toHaveTextContent(/^Complete$/);
  });

  it('keeps the steps off a request that nobody has accepted', async () => {
    fetchOfficerQueue.mockResolvedValue(
      queueOf(step({ assigned_to_id: null, assigned_to_name: '', accepted_at: null, picked_up: false }))
    );
    renderAt('/officer/service-requests');

    expect(await screen.findByTestId('act-review-REQ-20261205-0001')).toBeDisabled();
  });

  it('keeps the steps off a request held by someone else', async () => {
    fetchOfficerQueue.mockResolvedValue(
      queueOf(step({ assigned_to_id: 99, assigned_to_name: 'Sam O.' }))
    );
    renderAt('/officer/service-requests');

    expect(await screen.findByTestId('act-review-REQ-20261205-0001')).toBeDisabled();
  });

  it('never shows the steps on an incident', async () => {
    fetchOfficerQueue.mockResolvedValue(QUEUE);
    renderAt('/officer/incidents');
    await screen.findByTestId('officer-row-INC-20261104-0014');

    expect(screen.queryByTestId(/^request-actions-/)).not.toBeInTheDocument();
  });

  it('asks why before declining, then closes the request as declined', async () => {
    fetchOfficerQueue.mockResolvedValue(queueOf(step()));
    applyRequestLifecycle.mockResolvedValue(
      step({
        lifecycle: 'declined',
        declined_at: hoursAgo(0),
        decline_reason: 'No projector is free that day.',
        status: 'CLOSED',
        state: 'CLOSED',
        closed: true,
      })
    );
    renderAt('/officer/service-requests');

    fireEvent.click(await screen.findByTestId('act-decline-REQ-20261205-0001'));
    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByText('No completion certificate will be issued.')
    ).toBeInTheDocument();
    fireEvent.click(within(dialog).getByTestId('act-dialog-confirm'));
    expect(await within(dialog).findByText(/say why it is declined/i)).toBeInTheDocument();
    expect(applyRequestLifecycle).not.toHaveBeenCalled();

    fireEvent.change(within(dialog).getByLabelText('Reason'), {
      target: { value: 'No projector is free that day.' },
    });
    fireEvent.click(within(dialog).getByTestId('act-dialog-confirm'));

    await waitFor(() =>
      expect(applyRequestLifecycle).toHaveBeenCalledWith('REQ-20261205-0001', {
        action: 'decline',
        reason: 'No projector is free that day.',
      })
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(stage('REQ-20261205-0001').getByText('Declined')).toBeInTheDocument();
  });

  it('lists a declined request under Declined, not under Completed', async () => {
    fetchOfficerQueue.mockResolvedValue(
      queueOf(
        step({
          ticket_number: 'REQ-DECL',
          lifecycle: 'declined',
          status: 'CLOSED',
          state: 'CLOSED',
          closed: true,
        }),
        step({
          ticket_number: 'REQ-DONE',
          lifecycle: 'completed',
          status: 'CLOSED',
          state: 'CLOSED',
          closed: true,
        })
      )
    );
    renderAt('/officer/service-requests');
    await screen.findByTestId('officer-row-REQ-DECL');

    expect(within(screen.getByTestId('officer-stat-completed')).getByText('1')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('queue-view-declined'));
    expect(screen.getByTestId('officer-row-REQ-DECL')).toBeInTheDocument();
    expect(screen.queryByTestId('officer-row-REQ-DONE')).not.toBeInTheDocument();
  });

  it('completes a borrowed request by confirming what came back', async () => {
    fetchOfficerQueue.mockResolvedValue(
      queueOf(step({ lifecycle: 'provided', provided_at: hoursAgo(2) }))
    );
    applyRequestLifecycle.mockResolvedValue(
      step({
        lifecycle: 'completed',
        status: 'RESOLVED',
        state: 'RESOLVED',
        state_label: 'Resolved',
        awaiting_confirmation: true,
      })
    );
    renderAt('/officer/service-requests');

    fireEvent.click(await screen.findByTestId('act-complete-REQ-20261205-0001'));
    const dialog = await screen.findByRole('dialog', { name: /complete \/ confirm return/i });
    fireEvent.change(within(dialog).getByLabelText(/what came back/i), {
      target: { value: 'The projector came back clean and working.' },
    });
    fireEvent.click(within(dialog).getByTestId('act-dialog-confirm'));

    await waitFor(() =>
      expect(applyRequestLifecycle).toHaveBeenCalledWith('REQ-20261205-0001', {
        action: 'complete',
        summary: 'The projector came back clean and working.',
      })
    );
    const status = await within(screen.getByTestId('officer-status-REQ-20261205-0001')).findByText('Completed');
    expect(status).toBeInTheDocument();
    expect(stage('REQ-20261205-0001').getByText('Awaiting confirmation')).toBeInTheDocument();
  });

  it('needs a real summary before it completes', async () => {
    fetchOfficerQueue.mockResolvedValue(
      queueOf(step({ lifecycle: 'provided', provided_at: hoursAgo(2) }))
    );
    renderAt('/officer/service-requests');

    fireEvent.click(await screen.findByTestId('act-complete-REQ-20261205-0001'));
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/what came back/i), { target: { value: 'ok' } });
    fireEvent.click(within(dialog).getByTestId('act-dialog-confirm'));

    expect(await within(dialog).findByText(/at least 10 characters/i)).toBeInTheDocument();
    expect(applyRequestLifecycle).not.toHaveBeenCalled();
  });

  it('puts the steps, the answers and the stage on the request page', async () => {
    fetchOfficerQueue.mockResolvedValue(
      queueOf(step({ lifecycle: 'approved', approved_at: hoursAgo(3) }))
    );
    renderAt('/officer/tickets/REQ-20261205-0001');

    const steps = await screen.findByTestId('request-steps');
    expect(within(steps).getByText(/^Approved/)).toBeInTheDocument();
    expect(within(steps).getByTestId('act-provide-REQ-20261205-0001')).toBeInTheDocument();
    expect(within(screen.getByTestId('request-answers')).getByText('Projector')).toBeInTheDocument();
    expect(screen.getByTestId('stage-approved')).toBeInTheDocument();
  });

  it('hides Mark as provided, and the Provided step, on a request with nothing to hand over', async () => {
    fetchOfficerQueue.mockResolvedValue(
      queueOf(step({ lifecycle: 'approved', approved_at: hoursAgo(3), details: [] }))
    );
    renderAt('/officer/tickets/REQ-20261205-0001');

    const steps = await screen.findByTestId('request-steps');
    expect(within(steps).getByText(/^Approved/)).toBeInTheDocument();
    expect(within(steps).queryByText(/^Provided/)).not.toBeInTheDocument();
    expect(within(steps).queryByTestId('act-provide-REQ-20261205-0001')).not.toBeInTheDocument();
    expect(within(steps).getByTestId('act-complete-REQ-20261205-0001')).toBeInTheDocument();
  });

  it('gives the status its own wide tile on a request, so a long status is not cut off', async () => {
    fetchOfficerQueue.mockResolvedValue(queueOf(step({ lifecycle: 'approved', approved_at: hoursAgo(3) })));
    renderAt('/officer/tickets/REQ-20261205-0001');

    const status = await screen.findByTestId('ticket-status');

    expect(status.closest('.co-ticket-status-tile')).not.toBeNull();
  });

  it('calls the person on a request page the one who requested it, not the one who reported it', async () => {
    fetchOfficerQueue.mockResolvedValue(queueOf(step({ lifecycle: 'approved', approved_at: hoursAgo(3) })));
    renderAt('/officer/tickets/REQ-20261205-0001');

    const card = await screen.findByTestId('incident-details-card');
    expect(within(card).getByText('Requested by')).toBeInTheDocument();
    expect(within(card).getByText('Requested on')).toBeInTheDocument();
    expect(within(card).getByText('Request title')).toBeInTheDocument();
    expect(within(card).queryByText('Reported by')).not.toBeInTheDocument();
    expect(within(card).queryByText('Reported on')).not.toBeInTheDocument();
  });

  it('shows why a request was declined on its page, with no steps left', async () => {
    fetchOfficerQueue.mockResolvedValue(
      queueOf(
        step({
          lifecycle: 'declined',
          status: 'CLOSED',
          state: 'CLOSED',
          closed: true,
          decline_reason: 'No projector is free that day.',
        })
      )
    );
    renderAt('/officer/tickets/REQ-20261205-0001');

    expect(await screen.findByTestId('decline-reason')).toHaveTextContent('No projector is free that day.');
    expect(screen.queryByTestId('request-actions-REQ-20261205-0001')).not.toBeInTheDocument();
  });
});


// --- Setting units aside from the register -----------------------------------

const STOCK = {
  borrowed: true,
  needs_resource: true,
  quantity: 5,
  starts_at: '2026-12-03T08:00:00Z',
  ends_at: '2026-12-03T17:00:00Z',
  suggested_id: 4,
  can_override: false,
  resources: [
    { id: 4, code: 'AST-004', name: 'Projectors', total: 14, under_repair: 0, free: 14 },
    { id: 5, code: 'AST-005', name: 'PA systems', total: 5, under_repair: 1, free: 2 },
  ],
};

const reserved = {
  id: 1,
  resource_id: 4,
  resource: 'Projectors',
  code: 'AST-004',
  quantity: 5,
  status: 'RESERVED' as const,
  starts_at: '2026-12-03T08:00:00Z',
  ends_at: '2026-12-03T17:00:00Z',
  condition: '',
  over_capacity: false,
};


describe('Taking a loan back', () => {
  const out = () =>
    step({
      lifecycle: 'provided',
      provided_at: hoursAgo(2),
      allocation: { ...reserved, status: 'ISSUED' },
    });

  it('asks what condition it came back in, and sends it', async () => {
    fetchOfficerQueue.mockResolvedValue(queueOf(out()));
    applyRequestLifecycle.mockResolvedValue(
      step({
        lifecycle: 'completed',
        status: 'RESOLVED',
        state: 'RESOLVED',
        awaiting_confirmation: true,
        allocation: { ...reserved, status: 'RETURNED', condition: 'DAMAGED' },
      })
    );
    renderAt('/officer/service-requests');

    fireEvent.click(await screen.findByTestId('act-complete-REQ-20261205-0001'));
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/what came back/i), {
      target: { value: 'One projector has a cracked lens.' },
    });
    fireEvent.click(within(dialog).getByTestId('act-dialog-confirm'));
    expect(await within(dialog).findByText('Say what condition it came back in.')).toBeInTheDocument();
    expect(applyRequestLifecycle).not.toHaveBeenCalled();

    fireEvent.change(within(dialog).getByLabelText(/condition it came back in/i), { target: { value: 'damaged' } });
    fireEvent.click(within(dialog).getByTestId('act-dialog-confirm'));

    await waitFor(() =>
      expect(applyRequestLifecycle).toHaveBeenCalledWith('REQ-20261205-0001', {
        action: 'complete',
        summary: 'One projector has a cracked lens.',
        condition: 'damaged',
      })
    );
    expect(await screen.findByTestId('officer-stock-REQ-20261205-0001')).toHaveTextContent('Returned');
    expect(screen.getByTestId('officer-stock-REQ-20261205-0001')).toHaveTextContent('came back damaged');
  });
  it('does not ask a booked room for a condition, or say the requester confirms', async () => {
    fetchOfficerQueue.mockResolvedValue(
      queueOf(step({ lifecycle: 'provided', provided_at: hoursAgo(1), allocation: { ...reserved, status: 'ISSUED', bookable: true } }))
    );
    applyRequestLifecycle.mockResolvedValue(step({ lifecycle: 'completed', status: 'CLOSED', state: 'CLOSED' }));
    renderAt('/officer/service-requests');

    fireEvent.click(await screen.findByTestId('act-complete-REQ-20261205-0001'));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).queryByLabelText(/condition it came back in/i)).not.toBeInTheDocument();
    expect(within(dialog).queryByText(/requester then confirms/i)).not.toBeInTheDocument();

    fireEvent.change(within(dialog).getByLabelText(/what was done/i), {
      target: { value: 'The lab was used for the class.' },
    });
    fireEvent.click(within(dialog).getByTestId('act-dialog-confirm'));

    await waitFor(() => expect(applyRequestLifecycle).toHaveBeenCalled());
    const [, payload] = applyRequestLifecycle.mock.calls[0];
    expect(payload.condition).toBeUndefined();
  });

  it('offers good, damaged and lost', async () => {
    fetchOfficerQueue.mockResolvedValue(queueOf(out()));
    renderAt('/officer/service-requests');

    fireEvent.click(await screen.findByTestId('act-complete-REQ-20261205-0001'));
    const dialog = await screen.findByRole('dialog');

    const choices = within(within(dialog).getByLabelText(/condition it came back in/i)).getAllByRole('option');
    expect(choices.map((option) => option.textContent)).toEqual([
      'Choose…',
      'Good',
      'Damaged, needs repair',
      'Lost, not returned',
    ]);
  });

  it('does not ask for a condition when nothing was set aside', async () => {
    fetchOfficerQueue.mockResolvedValue(queueOf(step({ lifecycle: 'provided', provided_at: hoursAgo(1) })));
    renderAt('/officer/service-requests');

    fireEvent.click(await screen.findByTestId('act-complete-REQ-20261205-0001'));
    const dialog = await screen.findByRole('dialog');

    expect(within(dialog).queryByLabelText(/condition it came back in/i)).not.toBeInTheDocument();
  });
});

describe('Who may take the steps', () => {
  const held = () =>
    step({ assigned_to_id: 99, assigned_to_name: 'Sam O.', accepted_at: hoursAgo(1) });

  it('keeps an officer off a request another officer holds', async () => {
    fetchOfficerQueue.mockResolvedValue(queueOf(held()));
    renderAt('/officer/service-requests');

    expect(await screen.findByTestId('act-review-REQ-20261205-0001')).toBeDisabled();
  });

  it.each(['Department Supervisor', 'Administrator'])('lets a %s act on it', async (role) => {
    fetchOfficerQueue.mockResolvedValue(queueOf(held()));
    renderAt('/officer/service-requests', { role });

    expect(await screen.findByTestId('act-review-REQ-20261205-0001')).toBeEnabled();
  });

  it('shows what a request has set aside on its page, with a link to the resource', async () => {
    fetchOfficerQueue.mockResolvedValue(
      queueOf(step({ lifecycle: 'approved', approved_at: hoursAgo(1), allocation: reserved }))
    );
    renderAt('/officer/tickets/REQ-20261205-0001');

    const stock = await screen.findByTestId('request-stock');
    expect(stock).toHaveTextContent('Reserved: 5 × Projectors (AST-004)');
    expect(within(stock).getByRole('link',{ name: /view resource/i })).toHaveAttribute('href', '/resources/4');
  });
});


// --- Approving a booking of a venue ------------------------------------------

const VENUES = {
  borrowed: false,
  booking: true,
  needs_resource: true,
  quantity: null,
  starts_at: '2026-12-03T08:00:00Z',
  ends_at: '2026-12-03T10:00:00Z',
  suggested_id: 7,
  can_override: false,
  resources: [
    { id: 7, code: 'AST-007', name: 'Assembly hall', total: 1, under_repair: 0, free: 1, is_bookable: true, clashes: [] },
    {
      id: 8,
      code: 'AST-008',
      name: 'Conference Room 1',
      total: 1,
      under_repair: 0,
      free: 0,
      is_bookable: true,
      clashes: [{ ticket_number: '', title: 'Staff briefing', starts_at: '2026-12-03T07:30:00Z', ends_at: '2026-12-03T09:00:00Z' }],
    },
  ],
};

const venueRequest = () =>
  step({
    title: 'Hall for the parents',
    subcategory: 'Meeting room / venue booking',
    details: [
      { key: 'venue_wanted', label: 'Venue wanted', type: 'text', value: 'Hall' },
      { key: 'start', label: 'Start', type: 'datetime-local', value: '2026-12-03T11:00' },
      { key: 'end', label: 'End', type: 'datetime-local', value: '2026-12-03T13:00' },
    ],
  });

// --- Review, Confirm, Approve --------------------------------------------------

const PROVIDER = {
  name: 'Grace Achieng',
  email: 'grace@example.com',
  phone: '+256700000000',
  role: 'Campus Action Officer',
  department: 'Transport',
};

const reviewOf = (kind: 'task' | 'stock' | 'booking', extra: Record<string, unknown> = {}) => ({
  kind,
  asked: { quantity: null, starts_at: null, ends_at: null, needed_by: null },
  options: null,
  provider: PROVIDER,
  schedule: { open: 3, waiting_review: 1, slots: [], clashes: [] },
  procurement_url: 'https://procurement.example.com',
  ...extra,
});

const stockReview = (options: Record<string, unknown> = STOCK) =>
  reviewOf('stock', {
    asked: { quantity: 5, starts_at: STOCK.starts_at, ends_at: STOCK.ends_at, needed_by: null },
    options,
  });

const venueReview = (options: Record<string, unknown> = VENUES) =>
  reviewOf('booking', {
    asked: { quantity: null, starts_at: VENUES.starts_at, ends_at: VENUES.ends_at, needed_by: null },
    options,
  });

const REQ = 'REQ-20261205-0001';

const openReview = async () => {
  fireEvent.click(await screen.findByTestId(`act-review-${REQ}`));
  return screen.findByRole('dialog', { name: /review this request/i });
};
const goNext = (dialog: HTMLElement) => fireEvent.click(within(dialog).getByTestId('review-next'));
/** Review, then Confirm: the screen where the officer says what they offer. */
const toConfirm = async () => {
  const dialog = await openReview();
  goNext(dialog);
  return dialog;
};
const approveNow = (dialog: HTMLElement) => fireEvent.click(within(dialog).getByTestId('review-approve'));

describe('Review, Confirm, Approve: a task', () => {
  beforeEach(() => {
    fetchOfficerQueue.mockResolvedValue(
      queueOf(step({ title: 'Back up my laptop', subcategory: 'Data backup or restore', details: [{ key: 'what', label: 'What is needed', type: 'text', value: 'My laptop' }] }))
    );
    fetchRequestReview.mockResolvedValue(reviewOf('task'));
  });

  it('opens on the Review screen with the three steps, and looks at this request', async () => {
    renderAt('/officer/service-requests');
    const dialog = await openReview();

    expect(fetchRequestReview).toHaveBeenCalledWith(REQ);
    expect(within(dialog).getByRole('list', { name: 'Steps' })).toHaveTextContent(/Review.*Confirm.*Approve/);
    expect(within(dialog).getByTestId('review-step-review')).toBeInTheDocument();
    expect(within(dialog).getByText('My laptop')).toBeInTheDocument();
    expect(applyRequestLifecycle).not.toHaveBeenCalled();
  });

  it("shows the officer's workload and what is already booked on their calendar", async () => {
    fetchRequestReview.mockResolvedValue(
      reviewOf('task', {
        asked: { quantity: null, starts_at: '2026-12-03T08:00:00Z', ends_at: '2026-12-03T10:00:00Z', needed_by: null },
        schedule: {
          open: 4,
          waiting_review: 2,
          slots: [{ ticket_number: 'REQ-BUSY-1', title: 'Set up the lab', starts_at: '2026-12-03T09:00:00Z', ends_at: '2026-12-03T11:00:00Z' }],
          clashes: [{ ticket_number: 'REQ-BUSY-1', title: 'Set up the lab', starts_at: '2026-12-03T09:00:00Z', ends_at: '2026-12-03T11:00:00Z' }],
        },
      })
    );
    renderAt('/officer/service-requests');
    const dialog = await openReview();
    const officer = within(dialog).getByTestId('review-officer');

    expect(officer).toHaveTextContent('Grace Achieng');
    expect(officer).toHaveTextContent('4open tickets');
    expect(officer).toHaveTextContent('2waiting for review');
    // The numbers sit in the shared stat grid, so a phone shows two across
    // instead of stacking them one per row.
    const stats = officer.querySelector('.stat-grid');
    expect(stats).not.toBeNull();
    expect(stats?.children).toHaveLength(3);
    expect(officer).toHaveTextContent('Set up the lab');
    expect(within(dialog).getByTestId('review-clash')).toHaveTextContent('One booking already overlap');
  });

  it('approves in three steps with no time, and shows the new stage', async () => {
    applyRequestLifecycle.mockResolvedValue(
      step({ lifecycle: 'approved', approved_at: hoursAgo(0), status: 'IN_PROGRESS', state: 'IN_PROGRESS' })
    );
    renderAt('/officer/service-requests');
    const dialog = await toConfirm();

    expect(within(dialog).getByTestId('review-step-confirm')).toBeInTheDocument();
    expect(within(dialog).getByText(/no time set/i)).toBeInTheDocument();
    goNext(dialog);
    expect(within(dialog).getByTestId('review-step-approve')).toBeInTheDocument();
    approveNow(dialog);

    await waitFor(() => expect(applyRequestLifecycle).toHaveBeenCalledWith(REQ, { action: 'approve' }));
    expect(await within(screen.getByTestId(`officer-status-${REQ}`)).findByText('Approved')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.queryByTestId(`act-review-${REQ}`)).not.toBeInTheDocument();
  });

  it('sends the time and the note, and warns when the time clashes with other work', async () => {
    fetchRequestReview.mockResolvedValue(
      reviewOf('task', {
        schedule: {
          open: 4,
          waiting_review: 0,
          slots: [{ ticket_number: 'REQ-BUSY-1', title: 'Set up the lab', starts_at: '2026-12-03T09:00:00', ends_at: '2026-12-03T11:00:00' }],
          clashes: [],
        },
      })
    );
    applyRequestLifecycle.mockResolvedValue(step({ lifecycle: 'approved' }));
    renderAt('/officer/service-requests');
    const dialog = await toConfirm();

    fireEvent.change(within(dialog).getByLabelText(/^start/i), { target: { value: '2026-12-03T10:00' } });
    expect(within(dialog).getByTestId('task-clash')).toHaveTextContent('Set up the lab');
    fireEvent.change(within(dialog).getByLabelText(/^start/i), { target: { value: '2026-12-04T10:00' } });
    expect(within(dialog).queryByTestId('task-clash')).not.toBeInTheDocument();
    fireEvent.change(within(dialog).getByLabelText(/a note for the requester/i), { target: { value: 'Bring your charger.' } });
    goNext(dialog);
    approveNow(dialog);

    await waitFor(() => expect(applyRequestLifecycle).toHaveBeenCalled());
    const [, payload] = applyRequestLifecycle.mock.calls[0];
    expect(payload.action).toBe('approve');
    expect(payload.message).toBe('Bring your charger.');
    expect(new Date(payload.scheduled_start).getTime()).toBe(new Date('2026-12-04T10:00').getTime());
    expect(payload.scheduled_end).toBeUndefined();
  });

    it('shows the start and the end of the offered time against what was asked', async () => {
    applyRequestLifecycle.mockResolvedValue(step({ lifecycle: 'approved' }));
    renderAt('/officer/service-requests');
    const dialog = await toConfirm();

    fireEvent.change(within(dialog).getByLabelText(/^start/i), { target: { value: '2026-12-04T10:00' } });
    fireEvent.change(within(dialog).getByLabelText(/^end/i), { target: { value: '2026-12-04T10:30' } });

    expect(within(dialog).getByTestId('review-compare')).toHaveTextContent(/10:00.*to.*10:30/);
    goNext(dialog);
    expect(within(dialog).getByTestId('review-compare')).toHaveTextContent(/10:00.*to.*10:30/);
    approveNow(dialog);

    await waitFor(() => expect(applyRequestLifecycle).toHaveBeenCalled());
    const [, payload] = applyRequestLifecycle.mock.calls[0];
    expect(new Date(payload.scheduled_end).getTime()).toBe(new Date('2026-12-04T10:30').getTime());
  });

  it('refuses an end that is not after the start', async () => {
    renderAt('/officer/service-requests');
    const dialog = await toConfirm();

    fireEvent.change(within(dialog).getByLabelText(/^start/i), { target: { value: '2026-12-04T10:00' } });
    fireEvent.change(within(dialog).getByLabelText(/^end/i), { target: { value: '2026-12-04T09:00' } });
    goNext(dialog);

    expect(await within(dialog).findByText('The end must be after the start.')).toBeInTheDocument();
    expect(within(dialog).getByTestId('review-step-confirm')).toBeInTheDocument();
  });

  it('shows the requester the email they will get, with the officer to contact', async () => {
    renderAt('/officer/service-requests');
    const dialog = await toConfirm();
    fireEvent.change(within(dialog).getByLabelText(/a note for the requester/i), { target: { value: 'Come to the ICT office.' } });
    goNext(dialog);

    const mail = within(dialog).getByTestId('review-step-approve');
    expect(mail).toHaveTextContent(`${REQ}: Approved`);
    expect(mail).toHaveTextContent('Your request has been approved.');
    expect(mail).toHaveTextContent('Grace Achieng');
    expect(mail).toHaveTextContent('grace@example.com');
    expect(mail).toHaveTextContent('+256700000000');
    expect(mail).toHaveTextContent('Come to the ICT office.');
  });

  it('goes back a step without losing what was typed', async () => {
    renderAt('/officer/service-requests');
    const dialog = await toConfirm();
    fireEvent.change(within(dialog).getByLabelText(/a note for the requester/i), { target: { value: 'Keep this.' } });
    goNext(dialog);

    fireEvent.click(within(dialog).getByTestId('review-back'));

    expect((within(dialog).getByLabelText(/a note for the requester/i) as HTMLTextAreaElement).value).toBe('Keep this.');
  });

  it('changes nothing when the window is closed', async () => {
    renderAt('/officer/service-requests');
    const dialog = await toConfirm();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(applyRequestLifecycle).not.toHaveBeenCalled();
  });

  it('shows the reason the backend gives when the approval is refused', async () => {
    applyRequestLifecycle.mockRejectedValue(httpError(409, { detail: 'This request has already been approved.' }));
    renderAt('/officer/service-requests');
    const dialog = await toConfirm();
    goNext(dialog);

    approveNow(dialog);

    expect(await within(dialog).findByText('This request has already been approved.')).toBeInTheDocument();
  });
});

describe('Review, Confirm, Approve: something from stock', () => {
  beforeEach(() => {
    fetchOfficerQueue.mockResolvedValue(
      queueOf(step({ details: [{ key: 'quantity', label: 'Quantity', type: 'number', value: '5' }, ...BORROWED_DETAILS.slice(2)] }))
    );
    fetchRequestReview.mockResolvedValue(stockReview());
  });

  it('sets the quantity asked against what is free for each item', async () => {
    renderAt('/officer/service-requests');
    const dialog = await openReview();

    const projectors = within(dialog).getByTestId('review-resource-4');
    expect(projectors).toHaveTextContent('Projectors');
    expect(projectors).toHaveTextContent('Best match');
    expect(projectors).toHaveTextContent('Enough');
    expect(projectors).toHaveTextContent('14 free of 14');
    expect(projectors).toHaveTextContent('5 asked');
    const pa = within(dialog).getByTestId('review-resource-5');
    expect(pa).toHaveTextContent('Short by 3');
    expect(pa).toHaveTextContent('2 free of 4');
  });

  it('suggests the likely item and the quantity asked on the Confirm screen', async () => {
    renderAt('/officer/service-requests');
    const dialog = await toConfirm();

    expect((within(dialog).getByLabelText(/where it comes from/i) as HTMLSelectElement).value).toBe('4');
    expect((within(dialog).getByLabelText(/how many you will provide/i) as HTMLInputElement).value).toBe('5');
    expect(within(dialog).getByRole('option', { name: /Projectors \(AST-004\) · 14 free/ })).toBeInTheDocument();
    expect(within(dialog).getByRole('option', { name: 'Not tracked in the register' })).toBeInTheDocument();
    expect(within(dialog).getByTestId('stock-line')).toHaveTextContent('14 of 14 Projectors are free.');
    expect(within(dialog).getByTestId('review-compare')).toHaveTextContent('Quantity55');
  });

  it('reserves the units and shows what was set aside', async () => {
    applyRequestLifecycle.mockResolvedValue(
      step({ lifecycle: 'approved', approved_at: hoursAgo(0), status: 'IN_PROGRESS', state: 'IN_PROGRESS', allocation: reserved })
    );
    renderAt('/officer/service-requests');
    const dialog = await toConfirm();
    goNext(dialog);

    approveNow(dialog);

    await waitFor(() =>
      expect(applyRequestLifecycle).toHaveBeenCalledWith(REQ, { action: 'approve', resource: 4, quantity: 5 })
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByTestId(`officer-stock-${REQ}`)).toHaveTextContent('Reserved: 5 × Projectors (AST-004)');
  });

  it('lets the officer offer fewer, and says so to the requester', async () => {
    applyRequestLifecycle.mockResolvedValue(step({ lifecycle: 'approved', allocation: { ...reserved, quantity: 3 } }));
    renderAt('/officer/service-requests');
    const dialog = await toConfirm();

    fireEvent.change(within(dialog).getByLabelText(/how many you will provide/i), { target: { value: '3' } });
    expect(within(dialog).getByTestId('review-compare')).toHaveTextContent('Changed');
        // A different offer cannot go on without a note.
    goNext(dialog);
    expect(within(dialog).getByRole('alert')).toHaveTextContent(/write a note/i);
    expect(within(dialog).queryByTestId('review-step-approve')).not.toBeInTheDocument();

    fireEvent.change(within(dialog).getByLabelText(/note for the requester/i), {
      target: { value: 'Only 3 are charged.' },
    });
    goNext(dialog);
    expect(within(dialog).getByTestId('review-step-approve')).toHaveTextContent('You asked for');
    expect(within(dialog).getByTestId('review-step-approve')).toHaveTextContent('Changed');
    approveNow(dialog);

    await waitFor(() =>
      expect(applyRequestLifecycle).toHaveBeenCalledWith(REQ, {
        action: 'approve',
        resource: 4,
        quantity: 3,
        message: 'Only 3 are charged.',
      })
    );
  });

  it('blocks the approval when not enough is free, and says what to do', async () => {
    renderAt('/officer/service-requests');
    const dialog = await toConfirm();

    fireEvent.change(within(dialog).getByLabelText(/where it comes from/i), { target: { value: '5' } });
    // Only 2 are free, so 2 is what is offered until the officer asks for more.
    expect((within(dialog).getByLabelText(/how many you will provide/i) as HTMLInputElement).value).toBe('2');
    expect(within(dialog).getByTestId('stock-line')).toHaveTextContent('2 of 4 PA systems are free.');
    fireEvent.change(within(dialog).getByLabelText(/how many you will provide/i), { target: { value: '5' } });

    expect(within(dialog).getByTestId('stock-line')).toHaveTextContent(
      'Only 2 of 4 PA systems are free, and 5 are being offered.'
    );
    expect(within(dialog).getByTestId('stock-blocked')).toHaveTextContent(/department head or administrator/i);
    expect(within(dialog).getByTestId('review-next')).toBeDisabled();
    expect(within(dialog).queryByLabelText(/why approve more than is free/i)).not.toBeInTheDocument();
  });

  it('lets a department head approve over capacity, with a reason', async () => {
    fetchRequestReview.mockResolvedValue(stockReview({ ...STOCK, can_override: true }));
    applyRequestLifecycle.mockResolvedValue(
      step({ lifecycle: 'approved', allocation: { ...reserved, resource_id: 5, resource: 'PA systems', code: 'AST-005', over_capacity: true } })
    );
    renderAt('/officer/service-requests', { role: 'Department Head' });
    const dialog = await toConfirm();
    fireEvent.change(within(dialog).getByLabelText(/where it comes from/i), { target: { value: '5' } });
    fireEvent.change(within(dialog).getByLabelText(/how many you will provide/i), { target: { value: '5' } });

    expect(within(dialog).getByTestId('review-next')).toBeEnabled();
    goNext(dialog);
    expect(await within(dialog).findByText('Say why you are approving more than is free.')).toBeInTheDocument();
    expect(applyRequestLifecycle).not.toHaveBeenCalled();

    fireEvent.change(within(dialog).getByLabelText(/why approve more than is free/i), {
      target: { value: 'The prize-giving needs them all.' },
    });
    goNext(dialog);
    expect(within(dialog).getByTestId('review-approve')).toHaveTextContent('Approve over capacity');
    approveNow(dialog);

    await waitFor(() =>
      expect(applyRequestLifecycle).toHaveBeenCalledWith(REQ, {
        action: 'approve',
        resource: 5,
        quantity: 5,
        override_reason: 'The prize-giving needs them all.',
      })
    );
    expect(await screen.findByTestId(`officer-stock-${REQ}`)).toHaveTextContent('approved over capacity');
  });

  it('can approve without tracking it in the register', async () => {
    applyRequestLifecycle.mockResolvedValue(step({ lifecycle: 'approved' }));
    renderAt('/officer/service-requests');
    const dialog = await toConfirm();

    fireEvent.change(within(dialog).getByLabelText(/where it comes from/i), { target: { value: '__not_tracked__' } });
    expect(within(dialog).queryByLabelText(/how many you will provide/i)).not.toBeInTheDocument();
    goNext(dialog);
    approveNow(dialog);

    await waitFor(() => expect(applyRequestLifecycle).toHaveBeenCalledWith(REQ, { action: 'approve', untracked: true }));
  });

  it('will not go on until a choice is made', async () => {
    fetchRequestReview.mockResolvedValue(stockReview({ ...STOCK, suggested_id: null }));
    renderAt('/officer/service-requests');
    const dialog = await toConfirm();

    goNext(dialog);

    expect(await within(dialog).findByText(/choose where it comes from/i)).toBeInTheDocument();
    expect(within(dialog).getByTestId('review-step-confirm')).toBeInTheDocument();
    expect(applyRequestLifecycle).not.toHaveBeenCalled();
  });

  it('shows the reason the server gives when the stock was taken meanwhile', async () => {
    applyRequestLifecycle.mockRejectedValue(
      httpError(409, { detail: 'Only 1 of 14 Projectors are free for those dates, and 5 were asked for.' })
    );
    renderAt('/officer/service-requests');
    const dialog = await toConfirm();
    goNext(dialog);

    approveNow(dialog);

    expect(await within(dialog).findByText(/Only 1 of 14 Projectors are free/)).toBeInTheDocument();
  });

  it('still reviews and approves when nothing on the register matches', async () => {
    fetchRequestReview.mockResolvedValue(stockReview({ ...STOCK, needs_resource: false, resources: [] }));
    applyRequestLifecycle.mockResolvedValue(step({ lifecycle: 'approved' }));
    renderAt('/officer/service-requests');
    const dialog = await openReview();

    expect(within(dialog).getByTestId('review-untracked')).toBeInTheDocument();
    goNext(dialog);
    goNext(dialog);
    approveNow(dialog);

    await waitFor(() => expect(applyRequestLifecycle).toHaveBeenCalledWith(REQ, { action: 'approve' }));
  });
});

describe('Review, Confirm, Approve: a booking', () => {
  beforeEach(() => {
    fetchOfficerQueue.mockResolvedValue(queueOf(venueRequest()));
    fetchRequestReview.mockResolvedValue(venueReview());
  });

  it('shows the calendar of each venue: free, booked, and who holds the time', async () => {
    renderAt('/officer/service-requests');
    const dialog = await openReview();

    expect(within(dialog).getByTestId('review-resource-7')).toHaveTextContent('Free at that time');
    const room = within(dialog).getByTestId('review-resource-8');
    expect(room).toHaveTextContent('Booked');
    expect(room).toHaveTextContent('Staff briefing');
  });

  it('lists the other requests waiting for the venue, so the officer can see the demand', async () => {
    fetchRequestReview.mockResolvedValue(
      venueReview({
        ...VENUES,
        resources: VENUES.resources.map((item) =>
          item.id === 7
            ? {
                ...item,
                waiting: [{ ticket_number: 'REQ-OTHER-2', title: 'Away match', starts_at: '2026-12-03T08:00:00Z', ends_at: '2026-12-03T12:00:00Z' }],
              }
            : item
        ),
      })
    );
    renderAt('/officer/service-requests');
    const dialog = await openReview();

    const waiting = within(dialog).getByTestId('stock-waiting');
    expect(waiting).toHaveTextContent('Also waiting for Assembly hall');
    expect(waiting).toHaveTextContent('REQ-OTHER-2');
    expect(waiting).toHaveTextContent('Away match');
    expect(waiting).toHaveTextContent(/approved first gets it/i);
  });

  it('shows no waiting list when nobody else is waiting', async () => {
    renderAt('/officer/service-requests');
    const dialog = await openReview();

    expect(within(dialog).queryByTestId('stock-waiting')).not.toBeInTheDocument();
  });

  it('books the venue with no quantity sent', async () => {
    applyRequestLifecycle.mockResolvedValue(
      step({ lifecycle: 'approved', allocation: { ...reserved, resource_id: 7, resource: 'Assembly hall', code: 'AST-007', quantity: 1 } })
    );
    renderAt('/officer/service-requests');
    const dialog = await toConfirm();

    expect(within(dialog).queryByLabelText(/how many you will provide/i)).not.toBeInTheDocument();
    expect(within(dialog).getByTestId('stock-line')).toHaveTextContent('Assembly hall is free at the times asked for.');
    goNext(dialog);
    approveNow(dialog);

    await waitFor(() => expect(applyRequestLifecycle).toHaveBeenCalledWith(REQ, { action: 'approve', resource: 7 }));
  });

  it('can offer different times, which are sent with the approval', async () => {
    applyRequestLifecycle.mockResolvedValue(step({ lifecycle: 'approved' }));
    renderAt('/officer/service-requests');
    const dialog = await toConfirm();

    fireEvent.change(within(dialog).getByLabelText(/^from/i), { target: { value: '2026-12-03T13:00' } });
    fireEvent.change(within(dialog).getByLabelText(/^until/i), { target: { value: '2026-12-03T15:00' } });
    expect(within(dialog).getByText(/whether they are free is checked when you approve/i)).toBeInTheDocument();
    fireEvent.change(within(dialog).getByLabelText(/note for the requester/i), {
      target: { value: 'The hall is free from 1 pm.' },
    });
    goNext(dialog);
    expect(within(dialog).getByTestId('review-step-approve')).toHaveTextContent('Changed');
    approveNow(dialog);

    await waitFor(() => expect(applyRequestLifecycle).toHaveBeenCalled());
    const [, payload] = applyRequestLifecycle.mock.calls[0];
    expect(payload.resource).toBe(7);
    expect(new Date(payload.starts_at).getTime()).toBe(new Date('2026-12-03T13:00').getTime());
    expect(new Date(payload.ends_at).getTime()).toBe(new Date('2026-12-03T15:00').getTime());
  });

  it('names who holds the time when the venue is taken, and blocks an officer', async () => {
    renderAt('/officer/service-requests');
    const dialog = await toConfirm();

    fireEvent.change(within(dialog).getByLabelText(/where it comes from/i), { target: { value: '8' } });

    expect(within(dialog).getByTestId('stock-line')).toHaveTextContent('Conference Room 1 is already booked at the times asked for.');
    expect(within(dialog).getByTestId('stock-blocked')).toHaveTextContent(/approve it over the clash, or decline/i);
    expect(within(dialog).getByTestId('review-next')).toBeDisabled();
  });

  it('lets a head approve over the clash with a reason', async () => {
    fetchRequestReview.mockResolvedValue(venueReview({ ...VENUES, can_override: true }));
    applyRequestLifecycle.mockResolvedValue(step({ lifecycle: 'approved' }));
    renderAt('/officer/service-requests', { role: 'Department Head' });
    const dialog = await toConfirm();
    fireEvent.change(within(dialog).getByLabelText(/where it comes from/i), { target: { value: '8' } });

    fireEvent.change(within(dialog).getByLabelText(/why approve over the clash/i), { target: { value: 'The Head asked.' } });
    goNext(dialog);
    approveNow(dialog);

    await waitFor(() =>
      expect(applyRequestLifecycle).toHaveBeenCalledWith(REQ, {
        action: 'approve',
        resource: 8,
        override_reason: 'The Head asked.',
      })
    );
  });

  it('reviews a bus booking, because Departure and Return are its start and end', async () => {
    fetchOfficerQueue.mockResolvedValue(
      queueOf(
        step({
          title: 'Class field trip',
          subcategory: 'School bus booking for field trip or sport fixture',
          details: [
            { key: 'which_bus', label: 'Which bus', type: 'select', value: 'Large bus' },
            { key: 'departure', label: 'Departure', type: 'datetime-local', value: '2026-12-04T06:00' },
            { key: 'return', label: 'Return', type: 'datetime-local', value: '2026-12-04T22:00' },
          ],
        })
      )
    );
    fetchRequestReview.mockResolvedValue(
      venueReview({
        ...VENUES,
        suggested_id: 7,
        resources: [{ id: 7, code: 'AST-006', name: 'Large Bus', total: 1, under_repair: 0, free: 1, is_bookable: true, clashes: [] }],
      })
    );
    renderAt('/officer/service-requests');
    const dialog = await openReview();

    expect(within(dialog).getByTestId('review-resource-7')).toHaveTextContent('Large Bus');
    expect(within(dialog).getByText('Large bus')).toBeInTheDocument();
    expect(applyRequestLifecycle).not.toHaveBeenCalled();
  });
});

describe('Forward to Procurement', () => {
  const forwarded = () =>
    step({
      lifecycle: 'completed',
      status: 'CLOSED',
      state: 'CLOSED',
      state_label: 'Closed',
      closed: true,
    });

  it('sits beside Review on a request that has been accepted, and nowhere else', async () => {
    fetchOfficerQueue.mockResolvedValue(
      queueOf(step(), step({ ticket_number: 'REQ-2', lifecycle: 'approved', approved_at: hoursAgo(1) }))
    );
    renderAt('/officer/service-requests');

    expect(await screen.findByTestId(`act-forward-${REQ}`)).toHaveTextContent('Forward to Procurement');
    expect(screen.getByTestId(`act-review-${REQ}`)).toBeInTheDocument();
    expect(screen.queryByTestId('act-forward-REQ-2')).not.toBeInTheDocument();
  });

  it('is kept off a request nobody has accepted', async () => {
    fetchOfficerQueue.mockResolvedValue(
      queueOf(step({ assigned_to_id: null, assigned_to_name: '', accepted_at: null, picked_up: false }))
    );
    renderAt('/officer/service-requests');

    expect(await screen.findByTestId(`act-forward-${REQ}`)).toBeDisabled();
  });

  it('says what will happen, sends it with the note, and closes the request', async () => {
    fetchOfficerQueue.mockResolvedValue(queueOf(step()));
    applyRequestLifecycle.mockResolvedValue(forwarded());
    renderAt('/officer/service-requests');

    fireEvent.click(await screen.findByTestId(`act-forward-${REQ}`));
    const dialog = await screen.findByRole('dialog', { name: /forward to procurement/i });
    expect(within(dialog).getByText(/emailed the link to the procurement system/i)).toBeInTheDocument();
    expect(
      within(dialog).getByText('No completion certificate will be issued.')
    ).toBeInTheDocument();
    fireEvent.change(within(dialog).getByLabelText(/note for the record/i), { target: { value: 'Needs a quotation first.' } });
    fireEvent.click(within(dialog).getByTestId('act-dialog-confirm'));

    await waitFor(() =>
      expect(applyRequestLifecycle).toHaveBeenCalledWith(REQ, {
        action: 'forward_procurement',
        reason: 'Needs a quotation first.',
      })
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.queryByTestId(`request-actions-${REQ}`)).not.toBeInTheDocument();
  });

    it('needs a note: it will not send without one', async () => {
    fetchOfficerQueue.mockResolvedValue(queueOf(step()));
    applyRequestLifecycle.mockResolvedValue(forwarded());
    renderAt('/officer/service-requests');

    fireEvent.click(await screen.findByTestId(`act-forward-${REQ}`));
    const dialog = await screen.findByRole('dialog', { name: /forward to procurement/i });
    expect(dialog).not.toHaveTextContent(/\(optional\)/i);

    fireEvent.click(within(dialog).getByTestId('act-dialog-confirm'));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      /say why this is being sent to procurement/i
    );
    expect(applyRequestLifecycle).not.toHaveBeenCalled();

    fireEvent.change(within(dialog).getByLabelText(/note for the record/i), { target: { value: '     ' } });
    fireEvent.click(within(dialog).getByTestId('act-dialog-confirm'));
    expect(applyRequestLifecycle).not.toHaveBeenCalled();

    fireEvent.change(within(dialog).getByLabelText(/note for the record/i), {
      target: { value: 'Needs a quotation first.' },
    });
    fireEvent.click(within(dialog).getByTestId('act-dialog-confirm'));
    await waitFor(() =>
      expect(applyRequestLifecycle).toHaveBeenCalledWith(REQ, {
        action: 'forward_procurement',
        reason: 'Needs a quotation first.',
      })
    );
  });

  it('keeps the queue search below the page header, not inside it', async () => {
    renderAt();
    await screen.findByTestId('officer-row-INC-20261104-0014');

    const header = screen.getByTestId('page-header');

    expect(header).not.toContainElement(screen.getByTestId('queue-filter-search'));
    expect(within(header).getByRole('heading', { level: 1 })).toHaveTextContent('Action queue');
    expect(header).not.toHaveTextContent('Your tickets, and where they stand.');
  });
});
describe('The action queue summary cards', () => {
  it('keeps its five numbers in the shared two-per-row grid', async () => {
    renderAt();
    await screen.findByTestId('officer-row-INC-20261104-0014');

    const grids = document.querySelectorAll('.stat-grid');
    expect(grids).toHaveLength(1);
    expect(grids[0]).toHaveClass('co-metrics');
    expect(
      Array.from(grids[0].querySelectorAll('.stat-tile')).map((tile) =>
        tile.getAttribute('data-testid')
      )
    ).toEqual([
      'officer-stat-unassigned',
      'officer-stat-in-progress',
      'officer-stat-pending',
      'officer-stat-resolved',
      'officer-stat-completed',
    ]);
  });
});

describe('The completion certificate after resolving', () => {
  /** A certificate the officer still has to sign, as the API answers it. */
  const awaitingOfficer = () => ({
    summary: certificateSummary({
      certificate_no: 'CC-2026-0007',
      request_number: 'INC-20261104-0018',
    }),
    detail: staffCertificate({
      certificate_no: 'CC-2026-0007',
      request_number: 'INC-20261104-0018',
      status: 'awaiting_officer',
      status_display: 'Awaiting officer',
      awaiting_step: 'officer',
      can: {
        edit_work_done: true,
        sign_as_officer: true,
        sign_as_supervisor: false,
        sign_as_head: false,
        return_for_changes: false,
        change_public_enabled: false,
      },
    }),
  });

  /** Resolves INC-20261104-0018 the way the officer does on the ticket page. */
  const resolve = async () => {
    renderAt('/officer/tickets/INC-20261104-0018');
    await screen.findByTestId('officer-ticket-page');
    fireEvent.click(screen.getByTestId('status-INC-20261104-0018-resolved'));
    fireEvent.change(screen.getByTestId('status-message-INC-20261104-0018'), {
      target: { value: 'Replaced the faulty HDMI cable.' },
    });
    fireEvent.click(screen.getByTestId('status-submit-INC-20261104-0018'));
    return screen.findByTestId('certificate-ready-banner');
  };

  it('brings the signing button to the officer without leaving the ticket', async () => {
    answerRequests(awaitingOfficer());

    const banner = await resolve();

    const sign = within(banner).getByTestId('certificate-ready-sign');
    expect(sign).toHaveTextContent('Sign the completion certificate');
    // The certificate opens with the signing dialog already up.
    await waitFor(
      () => expect(sign).toHaveAttribute('href', '/certificates/CC-2026-0007?sign=1'),
      SETTLE
    );
  });

  it('still offers a way in before the certificate number has arrived', async () => {
    const banner = await resolve();

    const sign = within(banner).getByTestId('certificate-ready-sign');
    expect(sign).toHaveTextContent('Sign the completion certificate');
    expect(sign).toHaveAttribute('href', '/certificates');
  });

  it('goes away when the officer dismisses it', async () => {
    const banner = await resolve();

    fireEvent.click(within(banner).getByRole('button', { name: 'Dismiss' }));

    await waitFor(
      () => expect(screen.queryByTestId('certificate-ready-banner')).not.toBeInTheDocument(),
      SETTLE
    );
  });
});
