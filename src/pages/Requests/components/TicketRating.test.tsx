import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { apiClient } from '../../../api/client';
import { TicketRating } from './TicketRating';

const reply = (overrides = {}) => ({
  ticket_number: 'INC-9',
  title: 'x',
  kind: 'incident',
  status: 'RESOLVED',
  department: 'ICT',
  can_rate: true,
  feedback: null,
  ...overrides,
});

function show(data: unknown) {
  vi.spyOn(apiClient, 'get').mockResolvedValue({ data } as never);
  return render(
    <MemoryRouter initialEntries={['/requests/INC-9']}>
      <Routes>
        <Route path="/requests/:id" element={<TicketRating ticketId="INC-9" />} />
        <Route path="/reporterFeedback/:id" element={<p>Rating page</p>} />
      </Routes>
    </MemoryRouter>
  );
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('TicketRating', () => {
  it('invites the requester to rate and opens the rating page', async () => {
    show(reply());
    fireEvent.click(await screen.findByRole('button', { name: 'Rate this service' }));
    expect(screen.getByText('Rating page')).toBeInTheDocument();
  });

  it('shows the rating and comment once given', async () => {
    show(reply({ can_rate: false, feedback: { rating: 2, comment: 'Slow', channel: 'app', created_at: '' } }));
    expect(await screen.findByText('Rated 2 out of 5')).toBeInTheDocument();
    expect(screen.getByText('“Slow”')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Rate this service' })).not.toBeInTheDocument();
  });

  it('shows nothing when the ticket cannot be rated and has no rating', async () => {
    const { container } = show(reply({ can_rate: false }));
    await vi.waitFor(() => expect(apiClient.get).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });

  it('shows nothing when the person may not see the rating', async () => {
    vi.spyOn(apiClient, 'get').mockRejectedValue(new Error('404'));
    const { container } = render(
      <MemoryRouter>
        <TicketRating ticketId="INC-9" />
      </MemoryRouter>
    );
    await vi.waitFor(() => expect(apiClient.get).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });
});
