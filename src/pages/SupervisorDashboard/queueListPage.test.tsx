import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '../../api/client';
import { RoleProvider } from '../../test/RoleProvider';
import { QueueListPage } from './QueueListPage';
import { queueAnswer, queueItem, serviceItem } from './queueFixtures';

type Params = Record<string, unknown>;

/** Answers the queue with whatever `answer` builds from the request's params. */
function mockQueue(answer: (params: Params) => unknown) {
  return vi.spyOn(apiClient, 'get').mockImplementation((async (
    url: string,
    config?: { params?: Params }
  ) => {
    if (url === '/technician/queue/') return { data: answer(config?.params ?? {}) };
    throw new Error('not mocked in this test');
  }) as never);
}

function lastParams(spy: ReturnType<typeof mockQueue>): Params {
  const calls = spy.mock.calls;
  return (calls[calls.length - 1][1] as { params: Params }).params;
}

function Where() {
  const location = useLocation();
  const state = location.state as { from?: string; ticket?: { id: string } } | null;
  return (
    <div data-testid="where">
      {location.pathname}|{state?.from}|{state?.ticket?.id}
    </div>
  );
}

function renderPage(
  kind: 'incident' | 'service',
  entries: string[] = ['/dashboard', '/dashboard/all'],
  index = entries.length - 1
) {
  return render(
    <MemoryRouter initialEntries={entries} initialIndex={index}>
      <RoleProvider role="Department Supervisor">
        <Routes>
          <Route path="/dashboard" element={<div>The dashboard</div>} />
          <Route path="/dashboard/all" element={<QueueListPage kind={kind} />} />
          <Route path="/requests/:ticketId" element={<Where />} />
        </Routes>
      </RoleProvider>
    </MemoryRouter>
  );
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('QueueListPage', () => {
  it('lists the incidents a page at a time, newest first', async () => {
    const spy = mockQueue(() =>
      queueAnswer([queueItem({ ticket_number: 'INC-P1' })], 30)
    );
    renderPage('incident');

    expect(await screen.findByTestId('all-incident-INC-P1')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'All incidents' })).toBeInTheDocument();
    expect(screen.getByTestId('queue-total')).toHaveTextContent('30 in total');
    expect(screen.getByTestId('queue-page')).toHaveTextContent('Page 1 of 2');
    expect(lastParams(spy)).toMatchObject({
      kind: 'incident',
      page: 1,
      page_size: 25,
      ordering: '-created_at',
    });
  });

    it('shows the status of each incident, finished ones included', async () => {
    mockQueue(() =>
      queueAnswer([
        queueItem({ ticket_number: 'INC-R1', state: 'RESOLVED', state_label: 'Resolved' }),
      ])
    );
    renderPage('incident');

    const row = await screen.findByTestId('all-incident-INC-R1');
    expect(row).toHaveTextContent('Resolved');
  });

  it('moves to the next page and back', async () => {
    const spy = mockQueue((params) =>
      queueAnswer(
        [queueItem({ ticket_number: params.page === 2 ? 'INC-P2' : 'INC-P1' })],
        30
      )
    );
    renderPage('incident');
    await screen.findByTestId('all-incident-INC-P1');
    expect(screen.getByTestId('queue-prev')).toBeDisabled();

    fireEvent.click(screen.getByTestId('queue-next'));

    expect(await screen.findByTestId('all-incident-INC-P2')).toBeInTheDocument();
    expect(lastParams(spy)).toMatchObject({ page: 2 });
    expect(screen.getByTestId('queue-next')).toBeDisabled();

    fireEvent.click(screen.getByTestId('queue-prev'));
    expect(await screen.findByTestId('all-incident-INC-P1')).toBeInTheDocument();
  });

  it('lists service requests, with their service and status', async () => {
    const spy = mockQueue(() => queueAnswer([serviceItem({ ticket_number: 'REQ-P1' })]));
    renderPage('service');

    const row = await screen.findByTestId('all-request-REQ-P1');
    expect(row).toHaveTextContent('Book a bus');
    expect(row).toHaveTextContent('Bus booking');
    expect(row).toHaveTextContent('Open');
    expect(screen.getByRole('heading', { name: 'All service requests' })).toBeInTheDocument();
    expect(lastParams(spy)).toMatchObject({ kind: 'service' });
  });

  it('says so when the list cannot load, and loads on Retry', async () => {
    let healthy = false;
    mockQueue(() => {
      if (!healthy) throw new Error('offline');
      return queueAnswer([queueItem({ ticket_number: 'INC-P1' })]);
    });
    renderPage('incident');

    expect(await screen.findByRole('alert')).toHaveTextContent(/Could not load/);

    healthy = true;
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByTestId('all-incident-INC-P1')).toBeInTheDocument();
  });

  it('goes back to the page it came from with the back arrow', async () => {
    mockQueue(() => queueAnswer([queueItem()]));
    renderPage('incident', ['/dashboard', '/dashboard/all']);
    await screen.findByTestId('all-incident-INC-1');

    fireEvent.click(screen.getByRole('button', { name: 'Back' }));

    expect(screen.getByText('The dashboard')).toBeInTheDocument();
  });

  it('goes to the dashboard when the page was opened directly', async () => {
    mockQueue(() => queueAnswer([queueItem()]));
    renderPage('incident', ['/dashboard/all']);
    await screen.findByTestId('all-incident-INC-1');

    fireEvent.click(screen.getByRole('button', { name: 'Back' }));

    expect(screen.getByText('The dashboard')).toBeInTheDocument();
  });

  it('opens a ticket and remembers this list as the way back', async () => {
    mockQueue(() => queueAnswer([queueItem({ ticket_number: 'INC-P1' })]));
    renderPage('incident');

    fireEvent.click(await screen.findByTestId('all-incident-open-INC-P1'));

    expect(screen.getByTestId('where')).toHaveTextContent(
      '/requests/INC-P1|/dashboard/all|INC-P1'
    );
  });
});
describe('QueueListPage — the state cards', () => {
  it('keeps its five cards in the shared two-per-row grid', async () => {
    mockQueue(() => queueAnswer([queueItem({ ticket_number: 'INC-P1' })]));
    renderPage('incident');

    await screen.findByTestId('all-incident-open-INC-P1');

    const grids = document.querySelectorAll('.stat-grid');
    expect(grids).toHaveLength(1);
    expect(grids[0]).toHaveClass('qs-cards');
    expect(grids[0]).toHaveAttribute('aria-label', 'Ticket summary');
    expect(
      Array.from(grids[0].querySelectorAll('.stat-tile')).map((tile) =>
        tile.getAttribute('data-testid')
      )
    ).toEqual([
      'queue-card-all',
      'queue-card-open',
      'queue-card-in-progress',
      'queue-card-resolved',
      'queue-card-closed',
    ]);
  });
});
