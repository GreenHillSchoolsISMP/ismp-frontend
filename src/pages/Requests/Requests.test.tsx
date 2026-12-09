import { render, screen, fireEvent, cleanup, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AppProviders } from '../../context/AppProviders';
import { FIXTURES, installApiMock } from '../../test/apiMock';
import { hasUnsavedInput, trackUnsavedInput } from '../../utils/unsavedInput';
import Requests from './Requests';
import RequestDetail from './RequestDetail';

function renderRequests() {
  return render(
    <MemoryRouter initialEntries={['/requests']}>
      <AppProviders>
        <Routes>
          <Route path="/requests" element={<Requests />} />
          <Route path="/requests/:ticketId" element={<RequestDetail />} />
        </Routes>
      </AppProviders>
    </MemoryRouter>
  );
}

function renderDetailFrom(from?: string) {
  return render(
    <MemoryRouter
      initialEntries={[
        { pathname: '/requests/INC-TEST-1', state: from ? { from } : undefined },
      ]}
    >
      <AppProviders>
        <Routes>
          <Route path="/requests" element={<p>Requests list page</p>} />
          <Route path="/notifications" element={<p>Notifications page</p>} />
          <Route path="/requests/:ticketId" element={<RequestDetail />} />
        </Routes>
      </AppProviders>
    </MemoryRouter>
  );
}

describe('Request details opened from a notification', () => {
  beforeEach(() => {
    installApiMock();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  test('loads the full ticket from its number alone', async () => {
    renderDetailFrom('/notifications');

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Projector will not power on',
      })
    ).toBeInTheDocument();
  });

  test('closes with an X and goes back to the notifications', async () => {
    renderDetailFrom('/notifications');
    await screen.findByRole('heading', { level: 1, name: 'Projector will not power on' });

    fireEvent.click(screen.getByRole('button', { name: 'Close ticket details' }));

    expect(screen.getByText('Notifications page')).toBeInTheDocument();
  });

  test('the back button names where it goes', async () => {
    renderDetailFrom('/notifications');
    await screen.findByRole('heading', { level: 1, name: 'Projector will not power on' });

    expect(screen.getByRole('button', { name: 'Notifications' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'All requests' })).toBeNull();
  });

  test('applies dashboard spacing when opened from the admin dashboard', async () => {
    const { container } = renderDetailFrom('/admin');
    await screen.findByRole('heading', { level: 1, name: 'Projector will not power on' });

    expect(container.querySelector('.ticket-detail-page--admin')).toBeInTheDocument();
  });

  test('the X goes to the requests list when nothing sent the person here', async () => {
    renderDetailFrom();
    await screen.findByRole('heading', { level: 1, name: 'Projector will not power on' });

    fireEvent.click(screen.getByRole('button', { name: 'Close ticket details' }));

    expect(screen.getByText('Requests list page')).toBeInTheDocument();
  });

  test('does not offer an attachment button in the message composer', async () => {
    renderDetailFrom('/notifications');
    await screen.findByRole('heading', { level: 1, name: 'Projector will not power on' });

    expect(screen.queryByRole('button', { name: 'Attach a file' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Send message' })).toBeInTheDocument();
  });
});

describe('A ticket the person did not submit', () => {
  function renderMissingTicket() {
    return render(
      <MemoryRouter
        initialEntries={[
          { pathname: '/requests/REQ-NOT-MINE', state: { from: '/notifications' } },
        ]}
      >
        <AppProviders>
          <Routes>
            <Route path="/requests/:ticketId" element={<RequestDetail />} />
            <Route
              path="/officer/tickets/:ticketId"
              element={<p>Officer ticket page</p>}
            />
          </Routes>
        </AppProviders>
      </MemoryRouter>
    );
  }

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  test('opens the work page for someone on the team, such as an assigned officer', async () => {
    installApiMock({
      profile: { ...FIXTURES.profile, role: 'Campus Action Officer' },
    });
    renderMissingTicket();

    expect(await screen.findByText('Officer ticket page')).toBeInTheDocument();
  });

  test('still says it was not found for an ordinary member of staff', async () => {
    installApiMock();
    renderMissingTicket();

    expect(await screen.findByText(/could not load this request/i)).toBeInTheDocument();
    expect(screen.queryByText('Officer ticket page')).toBeNull();
  });
});

describe('Requests list', () => {
  beforeEach(() => {
    installApiMock();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  test('lists incidents and service requests from the API', async () => {
    renderRequests();

    expect(
      screen.getByRole('heading', { level: 1, name: 'My tickets' })
    ).toBeInTheDocument();

    expect(
      await screen.findByText('Projector will not power on')
    ).toBeInTheDocument();
    expect(screen.getAllByText('New ID Badge').length).toBeGreaterThan(0);
    expect(screen.getAllByText('INC-TEST-1').length).toBeGreaterThan(0);
    expect(screen.getAllByText('SRV-TEST-1').length).toBeGreaterThan(0);
  });

  test('opens the request details when a row is clicked', async () => {
    renderRequests();

    fireEvent.click(await screen.findByText('Projector will not power on'));

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Projector will not power on',
      })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Assigned to' })
    ).toBeInTheDocument();
    expect(screen.getAllByText('Classroom 2A').length).toBeGreaterThan(0);
  });

  test('loads the full record of a service request', async () => {
    renderRequests();

    fireEvent.click((await screen.findAllByText('New ID Badge'))[0]);

    const title = await screen.findByRole('heading', {
      level: 1,
      name: 'New ID Badge',
    });
    expect(title).toBeInTheDocument();
    expect(title.closest('.detail-head')).not.toHaveTextContent('Ticket #');
    expect(title.closest('.detail-head')).not.toHaveTextContent('SRV-TEST-1');

    await waitFor(() =>
      expect(
        screen.getByText('Replacement badge after a name change.')
      ).toBeInTheDocument()
    );
    expect(screen.getByText('Access Control')).toBeInTheDocument();
    expect(screen.queryByText('35')).not.toBeInTheDocument();
    // Show the location supplied with the service request.
    expect(screen.getByText('Location')).toBeInTheDocument();
    expect(screen.getByText('Administration block')).toBeInTheDocument();
  });

  test('narrows the list with the status filter', async () => {
    renderRequests();

    await screen.findByText('Projector will not power on');

    fireEvent.change(screen.getByLabelText(/filter by status/i), {
      target: { value: 'rejected' },
    });

    await waitFor(() =>
      expect(
        screen.queryByText('Projector will not power on')
      ).not.toBeInTheDocument()
    );
    expect(screen.getByText(/no requests match/i)).toBeInTheDocument();
  });
});

describe('Requests overview', () => {
  beforeEach(() => {
    installApiMock();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  test('starts as a short list of each kind, not one long table', async () => {
    renderRequests();

    const incidents = await screen.findByRole('region', { name: 'Incidents' });
    const services = await screen.findByRole('region', { name: 'Service requests' });

    expect(
      await within(incidents).findByText('Projector will not power on')
    ).toBeInTheDocument();
    expect((await within(services).findAllByText('New ID Badge')).length).toBeGreaterThan(0);
    // A service request is not listed among the incidents, nor the reverse.
    expect(within(incidents).queryByText('New ID Badge')).toBeNull();
    expect(within(services).queryByText('Projector will not power on')).toBeNull();
  });

  test('each section has a View all button that opens that kind in full', async () => {
    renderRequests();
    const incidents = await screen.findByRole('region', { name: 'Incidents' });

    fireEvent.click(await within(incidents).findByRole('button', { name: 'View all incidents' }));

    await waitFor(() =>
      expect(screen.queryByRole('region', { name: 'Incidents' })).toBeNull()
    );
    expect(screen.getByRole('tab', { name: 'Incidents' })).toHaveAttribute('aria-selected', 'true');
    expect(await screen.findByText('Projector will not power on')).toBeInTheDocument();
    expect(screen.queryByText('New ID Badge')).toBeNull();
  });

  test('the service requests section opens the full service list', async () => {
    renderRequests();
    const services = await screen.findByRole('region', { name: 'Service requests' });

    fireEvent.click(
      await within(services).findByRole('button', { name: 'View all service requests' })
    );

    await waitFor(() =>
      expect(screen.getByRole('tab', { name: 'Service requests' })).toHaveAttribute(
        'aria-selected',
        'true'
      )
    );
    expect((await screen.findAllByText('New ID Badge')).length).toBeGreaterThan(0);
    expect(screen.queryByText('Projector will not power on')).toBeNull();
  });

  test('the All requests card brings the overview back', async () => {
    renderRequests();
    const incidents = await screen.findByRole('region', { name: 'Incidents' });
    fireEvent.click(await within(incidents).findByRole('button', { name: 'View all incidents' }));
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Incidents' })).toBeNull());

    fireEvent.click(screen.getByRole('button', { name: /all requests/i }));

    expect(await screen.findByRole('region', { name: 'Incidents' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Service requests' })).toBeInTheDocument();
  });

  test('a status card still opens the matching full list', async () => {
    renderRequests();
    await screen.findByRole('region', { name: 'Incidents' });

        fireEvent.click(screen.getByRole('button', { name: /^completed/i }));

    await waitFor(() => expect(screen.queryByRole('region', { name: 'Incidents' })).toBeNull());
  });
});

describe('Requests data mapping', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  test('never shows an invented assignee or invented attachment rows', async () => {
    installApiMock();
    renderRequests();

    const incidentRow = await screen.findByLabelText(
      'Open INC-TEST-1 Projector will not power on'
    );
    expect(within(incidentRow).getByText('—')).toBeInTheDocument();

    fireEvent.click(within(incidentRow).getByText('Projector will not power on'));

    await screen.findByRole('heading', { level: 1, name: 'Projector will not power on' });

    expect(screen.queryByText('Facilities desk')).not.toBeInTheDocument();
    expect(screen.queryByText('FD')).not.toBeInTheDocument();
    expect(screen.queryByText(/^attachment-\d+$/)).not.toBeInTheDocument();
    expect(
      screen.getByText('No assignee details are available.')
    ).toBeInTheDocument();
    expect(screen.getAllByText('No files were attached.').length).toBeGreaterThan(0);
  });

  test('hides the invented service desk assignee and approver', async () => {
    installApiMock();
    renderRequests();

    fireEvent.click((await screen.findAllByText('New ID Badge'))[0]);

    await screen.findByRole('heading', { level: 1, name: 'New ID Badge' });

    expect(screen.queryByText('Service desk')).not.toBeInTheDocument();
    expect(screen.queryByText('SD')).not.toBeInTheDocument();
    expect(screen.queryByText(/department head/i)).not.toBeInTheDocument();
    expect(
      screen.getByText('No assignee details are available.')
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /attachments/i }));

    expect(
      await screen.findByText('No files were attached to this request.')
    ).toBeInTheDocument();
  });

  test('lists the files the attachments endpoint returns', async () => {
    installApiMock({
      serviceDetail: {
        ...FIXTURES.serviceDetail,
        attachment_count: 2,
      },
      ticketAttachments: {
        [FIXTURES.serviceDetail.ticketNumber]: [
          {
            id: 1,
            original_name: 'receipt.pdf',
            content_type: 'application/pdf',
            size: 2048,
            created_at: '2026-11-17T10:00:00Z',
          },
          {
            id: 2,
            original_name: 'photo.png',
            content_type: 'image/png',
            size: 4096,
            created_at: '2026-11-17T10:01:00Z',
          },
        ],
      },
    });
    renderRequests();

    fireEvent.click((await screen.findAllByText('New ID Badge'))[0]);

    await screen.findByRole('heading', { level: 1, name: 'New ID Badge' });

    expect(await screen.findByText('receipt.pdf')).toBeInTheDocument();
    expect(screen.getByText('photo.png')).toBeInTheDocument();
    expect(
      screen.getAllByRole('button', { name: 'Open' }).length
    ).toBeGreaterThan(0);
  });
  
  test('shows the officer named by the tracking payload', async () => {
    installApiMock({
      failWith: { '/incidents/INC-TEST-1/': 403 },
      track: {
        'INC-TEST-1': {
          ...FIXTURES.tickets['INC-TEST-1'],
          is_assigned: true,
          assigned_to_name: 'Grace K.',
        },
      },
    });
    renderRequests();

    fireEvent.click(await screen.findByText('Projector will not power on'));

    await screen.findByRole('heading', { level: 1, name: 'Projector will not power on' });

    expect(await screen.findByText('Grace K.')).toBeInTheDocument();
    expect(screen.getByText('GK')).toBeInTheDocument();
    expect(screen.getByText('ICT')).toBeInTheDocument();
  });

  test('says the ticket is unassigned when tracking reports no assignee', async () => {
    installApiMock({
      failWith: { '/incidents/INC-TEST-1/': 403 },
      track: {
        'INC-TEST-1': {
          ...FIXTURES.tickets['INC-TEST-1'],
          is_assigned: false,
          assigned_to_name: null,
        },
      },
    });
    renderRequests();

    fireEvent.click(await screen.findByText('Projector will not power on'));

    expect(await screen.findByText('Not assigned yet.')).toBeInTheDocument();
  });

  test('shows the empty state when the account has no requests', async () => {
    const empty = { count: 0, next: null, previous: null, results: [] };
    installApiMock({ incidentHistory: empty, serviceHistory: empty });
    renderRequests();

    expect(
      await screen.findByText('You have not submitted any requests yet')
    ).toBeInTheDocument();
  });

  test('shows an error state when the history cannot be loaded', async () => {
    installApiMock({
      failWith: {
        '/incidents/history/': 500,
        '/service-requests/': 500,
      },
    });
    renderRequests();

    expect(
      await screen.findByText('We could not load your requests')
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /try again/i })
    ).toBeInTheDocument();
  });
});

describe('A declined service request, opened by the person who made it', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  function renderService(serviceDetail: unknown) {
    installApiMock({ serviceDetail });
    return render(
      <MemoryRouter initialEntries={['/requests/SRV-TEST-1']}>
        <AppProviders>
          <Routes>
            <Route path="/requests/:ticketId" element={<RequestDetail />} />
          </Routes>
        </AppProviders>
      </MemoryRouter>
    );
  }

  test('says why it was declined', async () => {
    renderService({
      ...FIXTURES.serviceDetail,
      status: 'CLOSED',
      declined_at: new Date().toISOString(),
      decline_reason: 'The bus is booked for an exam trip that day.',
    });

    const box = await screen.findByTestId('decline-reason');

    expect(box).toHaveTextContent('Why it was declined');
    expect(box).toHaveTextContent('The bus is booked for an exam trip that day.');
  });

  test('shows no such box for a request that was not declined', async () => {
    renderService({ ...FIXTURES.serviceDetail, status: 'CLOSED' });

    await screen.findByRole('heading', { level: 1 });

    expect(screen.queryByTestId('decline-reason')).not.toBeInTheDocument();
  });
});

describe('The request summary cards', () => {
  test('sit in the shared two-per-row grid', async () => {
    renderRequests();
    await screen.findByRole('button', { name: /all requests/i });

    const grids = document.querySelectorAll('.stat-grid');
    expect(grids).toHaveLength(1);
    expect(grids[0]).toHaveClass('requests-summary');
    expect(grids[0]).toHaveAttribute('aria-label', 'Request summary');
    expect(
      Array.from(grids[0].querySelectorAll('.stat-tile')).map((tile) =>
        tile.getAttribute('data-testid')
      )
    ).toEqual([
      'stat-all-requests',
      'stat-open',
      'stat-in-progress',
      'stat-resolved',
      'stat-completed',
    ]);
  });
});

describe('a message being written on a request', () => {
  let stopTracking: () => void = () => undefined;

  beforeEach(() => {
    installApiMock();
    stopTracking = trackUnsavedInput();
  });

  afterEach(() => {
    stopTracking();
    stopTracking = () => undefined;
    cleanup();
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  test('counts as unsaved input, and stops counting once it has been sent', async () => {
    const user = userEvent.setup();
    renderDetailFrom();

    const composer = await screen.findByLabelText('Add an update or message');
    expect(hasUnsavedInput()).toBe(false);

    await user.type(composer, 'Any news on this?');

    expect(hasUnsavedInput()).toBe(true);

    await user.click(screen.getByRole('button', { name: 'Send message' }));

    // The message went out, and the box is empty again: nothing left to lose.
    expect(hasUnsavedInput()).toBe(false);
  });
});
