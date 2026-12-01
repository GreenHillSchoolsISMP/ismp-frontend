import { cleanup, configure, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '../../api/client';
import { UserContext, type UserContextValue } from '../../context/UserContext';
import { installApiMock } from '../../test/apiMock';
import { TicketWorkOrders } from './TicketWorkOrders';

configure({ asyncUtilTimeout: 10_000 });
vi.setConfig({ testTimeout: 20_000 });

const TICKET = { id: 'INC-20261205-0001', title: 'Broken corridor light', location: 'Block A', department: 'Facilities Management', departmentId: 1, campus: 'Kibuli', campusId: 2 };

let linked: unknown[];

function renderSection(role = 'Campus Action Officer') {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <UserContext.Provider value={{ profile: { role } } as unknown as UserContextValue}>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <TicketWorkOrders ticket={TICKET} />
        </MemoryRouter>
      </QueryClientProvider>
    </UserContext.Provider>
  );
}

beforeEach(() => {
  linked = [];
  installApiMock();
  const base = vi.mocked(apiClient.get).getMockImplementation()!;
  vi.mocked(apiClient.get).mockImplementation((async (url: string, config?: unknown) => {
    if (url === '/work-orders/') {
      return { data: { summary: {}, scope: { role: '', can_create: true }, results: linked } };
    }
    if (url === '/work-orders/assignees/') return { data: { results: [] } };
    return base(url, config as never);
  }) as never);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Work orders on a ticket', () => {
  it('asks only for the work orders of this ticket', async () => {
    renderSection();
    await waitFor(() =>
      expect(vi.mocked(apiClient.get).mock.calls.some(([url, config]) => url === '/work-orders/' && (config as { params?: Record<string, string> }).params?.ticket === TICKET.id)).toBe(true)
    );
    expect(await screen.findByText('No work has been raised from this ticket.')).toBeInTheDocument();
  });

  it('lists the work already raised from it', async () => {
    linked = [
      { id: 4, code: 'WO-0004', title: 'Replace the tube', status: 'OPEN', status_label: 'Open', assignee: 'Peter Kato' },
    ];
    renderSection();

    expect(await screen.findByTestId('linked-order-4')).toHaveTextContent('WO-0004 Replace the tube');
    expect(screen.getByTestId('linked-order-4')).toHaveTextContent('Peter Kato');
  });

  it('starts the new work order from the ticket, linked to it', async () => {
    const user = userEvent.setup();
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ data: { id: 9, code: 'WO-0009' } } as never);
    renderSection();
    const button = await screen.findByTestId('create-work-order');
    await waitFor(() => expect(button).toBeEnabled());
    await user.click(button);
    const dialog = await screen.findByRole('dialog');

    expect(within(dialog).getByLabelText('Title')).toHaveValue('Broken corridor light');
    expect(within(dialog).getByLabelText('Location (optional)')).toHaveValue('Block A');
    expect(within(dialog).getByTestId('linked-ticket')).toHaveTextContent(TICKET.id);
    expect(within(dialog).queryByLabelText(/linked ticket/i)).not.toBeInTheDocument();
    expect(within(dialog).getByLabelText('Department')).toHaveValue('1');
    expect(within(dialog).getByLabelText('Campus')).toHaveValue('2');

    await user.click(within(dialog).getByRole('button', { name: /create work order/i }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0][1]).toMatchObject({ title: 'Broken corridor light', ticket_number: TICKET.id, location: 'Block A', department: 1, campus: 2 });
    expect(await screen.findByRole('status')).toHaveTextContent('WO-0009 was raised.');
  });

  it('is not shown to someone without the register', () => {
    renderSection('Staff');

    expect(screen.queryByTestId('ticket-work-orders')).not.toBeInTheDocument();
  });
});
