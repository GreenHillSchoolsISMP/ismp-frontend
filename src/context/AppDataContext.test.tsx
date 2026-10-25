import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { AppProviders } from './AppProviders';
import { useTickets } from './AppDataContext';
import { apiClient } from '../api/client';
import { FIXTURES, installApiMock } from '../test/apiMock';

function CreateTicketProbe() {
  const { tickets, recordTicket } = useTickets();

  return (
    <div>
      <button
        type="button"
        onClick={() =>
          recordTicket({
            id: 'REQ-TEST-1',
            kind: 'service',
            categoryId: 'transport',
            categoryName: 'Transport',
            title: 'Bus leaves before pickup time',
            subcategory: 'Routing',
            location: 'Main gate',
            description: 'The afternoon bus leaves 10 minutes early.',
            campus: 'GreenHill Main Campus',
          })
        }
      >
        Create ticket
      </button>
      <p data-testid="assignee">{tickets[0]?.assignee?.name ?? 'none'}</p>
      <p data-testid="ticket-title">{tickets[0]?.title ?? 'none'}</p>
      <p data-testid="ticket-campus">{tickets[0]?.campus ?? 'none'}</p>
      <p data-testid="ticket-location">{tickets[0]?.location ?? 'none'}</p>
    </div>
  );
}

describe('AppDataContext tickets', () => {
  beforeEach(() => {
    window.localStorage.clear();
    installApiMock();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  test('routes a new ticket to the officer who owns the category', () => {
    render(
      <AppProviders>
        <CreateTicketProbe />
      </AppProviders>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Create ticket' }));

    expect(screen.getByTestId('assignee')).toHaveTextContent('Ibrahim Bello');
  });

  test('preserves submitted campus and location when refreshed ticket summary omits them', async () => {
    const serverTicket = {
      id: 'REQ-TEST-1',
      kind: 'service',
      categoryId: '35',
      categoryName: 'Access Control',
      title: 'New ID Badge',
      service_name: 'New ID Badge',
      subcategory: 'Routing',
      location: '',
      description: '',
      campus: 1,
      status: 'SUBMITTED',
      createdAt: new Date().toISOString(),
      deletedAt: null,
    };
    vi.mocked(apiClient.get).mockImplementation((async (url: string) => {
      if (url === '/tickets/')
        return { data: { count: 1, results: [serverTicket] } };
      if (url === '/tickets/bin/')
        return { data: { count: 0, results: [] } };
      if (url === '/notifications/') return { data: [] };
      if (url === '/profile/') return { data: FIXTURES.profile };
      if (url === '/profile/sessions/')
        return { data: FIXTURES.profileSessions };
      throw new Error(`Unexpected API GET: ${url}`);
    }) as never);

    render(
      <AppProviders>
        <CreateTicketProbe />
      </AppProviders>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Create ticket' }));

    expect(await screen.findByTestId('ticket-campus')).toHaveTextContent(
      'GreenHill Main Campus'
    );
    expect(await screen.findByTestId('ticket-location')).toHaveTextContent(
      'Main gate'
    );
    expect(screen.getByTestId('ticket-title')).toHaveTextContent(
      'Bus leaves before pickup time'
    );
  });
});
