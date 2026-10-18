import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { AppProviders } from './AppProviders';
import { useTickets } from './AppDataContext';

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
    </div>
  );
}

describe('AppDataContext tickets', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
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
});
