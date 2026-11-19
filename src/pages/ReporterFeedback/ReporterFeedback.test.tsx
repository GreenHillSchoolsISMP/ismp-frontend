import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AppProviders } from '../../context/AppProviders';
import { queryClient } from '../../api/queryClient';
import { apiClient } from '../../api/client';
import { installApiMock } from '../../test/apiMock';
import ReporterFeedback from './ReporterFeedback';
import RateByLink from './RateByLink';

const ticket = (overrides = {}) => ({
  ticket_number: 'INC-101',
  title: 'Projector not working',
  kind: 'incident',
  status: 'RESOLVED',
  department: 'ICT',
  can_rate: true,
  feedback: null,
  ...overrides,
});

function mockFeedbackApi(initial = ticket()) {
  const get = vi.fn(async () => ({ data: initial }));
  const post = vi.fn(async (_url: string, body: { rating: number }) => ({
    data: ticket({
      can_rate: false,
      feedback: { rating: body.rating, comment: '', channel: 'app', created_at: '' },
    }),
  }));
  const realGet = apiClient.get;
  const realPost = apiClient.post;
  vi.spyOn(apiClient, 'get').mockImplementation(((url: string, ...rest: unknown[]) =>
    url.includes('/feedback/')
      ? get()
      : (realGet as (...args: unknown[]) => unknown)(url, ...rest)) as never);
  vi.spyOn(apiClient, 'post').mockImplementation(((url: string, body: never, ...rest: unknown[]) =>
    url.includes('/feedback/')
      ? post(url, body)
      : (realPost as (...args: unknown[]) => unknown)(url, body, ...rest)) as never);
  return { get, post };
}

function renderFeedbackPage(initialEntry = '/reporterFeedback/INC-101') {
  return render(
    <AppProviders>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route
            path="/reporterFeedback/:ticketId"
            element={<ReporterFeedback />}
          />
          <Route
            path="/requests/:ticketId"
            element={<p>Ticket details opened</p>}
          />
        </Routes>
      </MemoryRouter>
    </AppProviders>
  );
}

describe('ReporterFeedback', () => {
  beforeEach(() => {
    installApiMock();
    queryClient.clear();
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
    vi.restoreAllMocks();
  });

  it('saves a star rating and optional comment through the API', async () => {
    const { post } = mockFeedbackApi();
    renderFeedbackPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Rate 4 stars' }));
    fireEvent.change(screen.getByLabelText(/additional comments/i), {
      target: { value: 'The issue was resolved quickly.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /submit feedback/i }));

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Thank you. Your feedback has been saved.'
    );
    expect(post).toHaveBeenCalledWith('/tickets/INC-101/feedback/', {
      rating: 4,
      comment: 'The issue was resolved quickly.',
    });
  });

  it('asks for a rating before submitting', async () => {
    const { post } = mockFeedbackApi();
    renderFeedbackPage();

    fireEvent.click(await screen.findByRole('button', { name: /submit feedback/i }));

    expect(screen.getByRole('alert')).toHaveTextContent(/choose a star rating/i);
    expect(post).not.toHaveBeenCalled();
  });

  it('shows the rating already given instead of the form', async () => {
    mockFeedbackApi(
      ticket({
        can_rate: false,
        feedback: { rating: 5, comment: 'Great', channel: 'app', created_at: '' },
      })
    );
    renderFeedbackPage();

    expect(await screen.findByText(/already rated this ticket/i)).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Rated 5 out of 5' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /submit feedback/i })).not.toBeInTheDocument();
  });

  it('says a ticket that is not resolved cannot be rated yet', async () => {
    mockFeedbackApi(ticket({ can_rate: false, status: 'IN_PROGRESS' }));
    renderFeedbackPage();

    expect(await screen.findByText(/once it has been resolved/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /submit feedback/i })).not.toBeInTheDocument();
  });

  it('returns to the ticket details when the reporter re-opens the ticket', async () => {
    mockFeedbackApi();
    renderFeedbackPage();

    fireEvent.click(await screen.findByRole('button', { name: /re-open ticket/i }));

    expect(screen.getByText('Ticket details opened')).toBeInTheDocument();
  });
});

describe('RateByLink', () => {
  beforeEach(() => installApiMock());
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  const renderLink = (path = '/rate/tok123?rating=4') =>
    render(
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/rate/:token" element={<RateByLink />} />
        </Routes>
      </MemoryRouter>
    );

  it('opens with the star from the email chosen and saves it on submit', async () => {
    const { post } = mockFeedbackApi();
    renderLink();

    const four = await screen.findByRole('button', { name: 'Rate 4 stars' });
    expect(four).toHaveAttribute('aria-pressed', 'true');
    expect(post).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /submit feedback/i }));

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith('/feedback/link/tok123/', {
        rating: 4,
        comment: '',
      })
    );
  });

  it('explains a link that is not valid or has expired', async () => {
    vi.spyOn(apiClient, 'get').mockRejectedValue({
      isAxiosError: true,
      response: { status: 404, data: { detail: 'This feedback link is not valid or has expired.' } },
    });
    renderLink();

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /submit feedback/i })).not.toBeInTheDocument();
  });
});
