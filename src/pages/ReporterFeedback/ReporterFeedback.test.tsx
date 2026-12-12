import { cleanup, configure, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AppProviders } from '../../context/AppProviders';
import { queryClient } from '../../api/queryClient';
import { apiClient } from '../../api/client';
import { installApiMock } from '../../test/apiMock';
import ReporterFeedback from './ReporterFeedback';
import RateByLink from './RateByLink';

/**
 * The staff shell is lazy and this file renders the whole app twice, so a busy
 * full-suite run can exceed the 1 s default query timeout. Wait instead.
 */
configure({ asyncUtilTimeout: 15_000 });
vi.setConfig({ testTimeout: 20_000 });

const ticket = (overrides = {}) => ({
  ticket_number: 'INC-101',
  title: 'Projector not working',
  kind: 'incident',
  status: 'RESOLVED',
  closed_by: null,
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
    url.includes('/feedback/') || /\/(confirm|reopen)\/$/.test(url)
      ? post(url, body)
      : (realPost as (...args: unknown[]) => unknown)(url, body, ...rest)) as never);
  return { get, post };
}

/**
 * Answer the close request the way the API does when the ticket was already
 * confirmed and closed by another request.
 */
function rejectConfirmWith(
  body: Record<string, unknown> = {
    code: 'ticket_already_closed',
    detail: 'Ticket INC-101 has been confirmed and closed.',
    ticket_number: 'INC-101',
    closed_by: 'requester',
  }
) {
  return vi.spyOn(apiClient, 'post').mockImplementation(((url: string) =>
    /\/(confirm|reopen)\/$/.test(url)
      ? Promise.reject({
          isAxiosError: true,
          response: { status: 409, data: body },
        })
      : Promise.resolve({
          data: ticket({
            can_rate: false,
            feedback: { rating: 5, comment: '', channel: 'app', created_at: '' },
          }),
        })) as never);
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

    it('offers no way to change a rating unless the server allows it', async () => {
    mockFeedbackApi(
      ticket({
        can_rate: false,
        feedback: { rating: 2, comment: 'Not fixed', channel: 'app', created_at: '' },
      })
    );
    renderFeedbackPage();

    await screen.findByText(/already rated this ticket/i);
    expect(screen.queryByTestId('change-rating')).toBeNull();
  });

  it('opens the form with the earlier stars and comment when the rating can be changed', async () => {
    mockFeedbackApi(
      ticket({
        can_rate: false,
        can_change_rating: true,
        feedback: { rating: 2, comment: 'Not fixed', channel: 'app', created_at: '' },
      })
    );
    renderFeedbackPage();

    fireEvent.click(await screen.findByTestId('change-rating'));

    expect(
      screen.getByRole('button', { name: 'Rate 2 stars' }).getAttribute('aria-pressed')
    ).toBe('true');
    expect((screen.getByLabelText(/additional comments/i) as HTMLTextAreaElement).value).toBe(
      'Not fixed'
    );
    expect(screen.getByRole('button', { name: /save rating/i })).toBeTruthy();

    fireEvent.click(screen.getByTestId('cancel-change-rating'));
    expect(await screen.findByText(/already rated this ticket/i)).toBeTruthy();
  });

  it('sends the new rating when it is changed', async () => {
    const { post } = mockFeedbackApi(
      ticket({
        can_rate: false,
        can_change_rating: true,
        feedback: { rating: 2, comment: 'Not fixed', channel: 'app', created_at: '' },
      })
    );
    renderFeedbackPage();

    fireEvent.click(await screen.findByTestId('change-rating'));
    fireEvent.click(screen.getByRole('button', { name: 'Rate 5 stars' }));
    fireEvent.click(screen.getByRole('button', { name: /save rating/i }));

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        expect.stringContaining('/feedback/'),
        { rating: 5, comment: 'Not fixed' }
      )
    );
  });

  it('says a ticket that is not resolved cannot be rated yet', async () => {
    mockFeedbackApi(ticket({ can_rate: false, status: 'IN_PROGRESS' }));
    renderFeedbackPage();

    expect(await screen.findByText(/once it has been resolved/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /submit feedback/i })).not.toBeInTheDocument();
  });

  it('asks whether the problem is fixed after the rating is saved', async () => {
    mockFeedbackApi();
    renderFeedbackPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Rate 2 stars' }));
    fireEvent.click(screen.getByRole('button', { name: /submit feedback/i }));

    const dialog = await screen.findByRole('dialog', { name: /is the problem fixed/i });
    expect(within(dialog).getByRole('radio', { name: /close ticket/i })).toBeInTheDocument();
    expect(within(dialog).getByRole('radio', { name: /reopen ticket/i })).toBeInTheDocument();
  });

  it('asks a service requester whether they got what they asked for', async () => {
    mockFeedbackApi(ticket({ ticket_number: 'INC-101', title: 'School bus booking', kind: 'service' }));
    renderFeedbackPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Rate 2 stars' }));
    fireEvent.click(screen.getByRole('button', { name: /submit feedback/i }));

    const dialog = await screen.findByRole('dialog', { name: /did you get what you asked for/i });
    expect(within(dialog).getByText(/what should happen to your request/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/i received what i asked for/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/something is missing or not as i asked/i)).toBeInTheDocument();
    expect(within(dialog).queryByText(/problem is fixed/i)).not.toBeInTheDocument();
    // The two choices keep their names.
    expect(within(dialog).getByRole('radio', { name: /close ticket/i })).toBeInTheDocument();
    expect(within(dialog).getByRole('radio', { name: /reopen ticket/i })).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('radio', { name: /reopen ticket/i }));
    expect(within(dialog).getByLabelText(/what is missing or wrong/i)).toBeInTheDocument();
  });

  it('keeps asking about the problem for an incident', async () => {
    mockFeedbackApi();
    renderFeedbackPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Rate 2 stars' }));
    fireEvent.click(screen.getByRole('button', { name: /submit feedback/i }));

    const dialog = await screen.findByRole('dialog', { name: /is the problem fixed/i });
    expect(within(dialog).getByText(/the problem is fixed/i)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('radio', { name: /reopen ticket/i }));
    expect(within(dialog).getByLabelText(/why are you reopening it/i)).toBeInTheDocument();
  });

  it('says a service ticket closed at the return was closed, not confirmed', async () => {
    mockFeedbackApi(
      ticket({ kind: 'service', status: 'CLOSED', closed_by: 'return', can_rate: true })
    );
    renderFeedbackPage();

    expect(await screen.findByText('Ticket INC-101 has been closed.')).toBeInTheDocument();
  });

  it('only offers to close the ticket when the reporter rated it three stars or more', async () => {
    const { post } = mockFeedbackApi();
    renderFeedbackPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Rate 4 stars' }));
    fireEvent.click(screen.getByRole('button', { name: /submit feedback/i }));

    const dialog = await screen.findByRole('dialog', { name: /is the problem fixed/i });
    expect(within(dialog).getByRole('radio', { name: /close ticket/i })).toBeInTheDocument();
    expect(
      within(dialog).queryByRole('radio', { name: /reopen ticket/i })
    ).not.toBeInTheDocument();
    expect(
      within(dialog).queryByRole('button', { name: /^reopen ticket$/i })
    ).not.toBeInTheDocument();

    // Closing is already picked, so the dialog can be finished straight away.
    fireEvent.click(within(dialog).getByRole('button', { name: /^close ticket$/i }));

    expect(
      await screen.findByRole('heading', { name: /your ticket is closed/i })
    ).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith('/tickets/INC-101/confirm/', {});
  });

  it('shows what the server said when closing fails', async () => {
    mockFeedbackApi();
    const post = vi.spyOn(apiClient, 'post').mockImplementation(((url: string) => {
      if (/\/confirm\/$/.test(url)) {
        return Promise.reject({
          isAxiosError: true,
          response: { status: 404, data: { detail: 'Ticket not found.' } },
        });
      }
      return Promise.resolve({
        data: ticket({
          can_rate: false,
          feedback: { rating: 5, comment: '', channel: 'app', created_at: '' },
        }),
      });
    }) as never);
    renderFeedbackPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Rate 5 stars' }));
    fireEvent.click(screen.getByRole('button', { name: /submit feedback/i }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: /^close ticket$/i }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Ticket not found.'
    );
    expect(post).toHaveBeenCalledWith('/tickets/INC-101/confirm/', {});
  });

  it('closes the ticket when the reporter is satisfied', async () => {
    const { post } = mockFeedbackApi();
    renderFeedbackPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Rate 5 stars' }));
    fireEvent.click(screen.getByRole('button', { name: /submit feedback/i }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('radio', { name: /close ticket/i }));
    fireEvent.click(within(dialog).getByRole('button', { name: /^close ticket$/i }));

    expect(
      await screen.findByRole('heading', {
        name: /thank you, your ticket is closed/i,
      })
    ).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith('/tickets/INC-101/confirm/', {});
  });

  it('replaces the form with the done state and keeps the ticket pill', async () => {
    mockFeedbackApi();
    renderFeedbackPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Rate 5 stars' }));
    fireEvent.click(screen.getByRole('button', { name: /submit feedback/i }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('radio', { name: /close ticket/i }));
    fireEvent.click(within(dialog).getByRole('button', { name: /^close ticket$/i }));

    await screen.findByRole('heading', { name: /your ticket is closed/i });

    // The ticket under "How did we do?" is still shown in the same pill.
    expect(screen.getByText('INC-101')).toBeInTheDocument();
    expect(screen.getByText('Projector not working')).toBeInTheDocument();
    expect(screen.getByText(/you can now close this tab/i)).toBeInTheDocument();

    // Nothing of the form is left behind.
    expect(
      screen.queryByRole('button', { name: /submit feedback/i })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /feedback submitted/i })
    ).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/additional comments/i)).not.toBeInTheDocument();
    expect(
      screen.queryByRole('group', { name: /rate your experience/i })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /close or reopen this ticket/i })
    ).not.toBeInTheDocument();
  });

  it('moves focus to the done heading when the ticket is closed', async () => {
    mockFeedbackApi();
    renderFeedbackPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Rate 5 stars' }));
    fireEvent.click(screen.getByRole('button', { name: /submit feedback/i }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('radio', { name: /close ticket/i }));
    fireEvent.click(within(dialog).getByRole('button', { name: /^close ticket$/i }));

    const heading = await screen.findByRole('heading', {
      name: /thank you, your ticket is closed/i,
    });
    // Focus lands once the dialog has finished closing, not in the same tick.
    await waitFor(() => expect(heading).toHaveFocus());
  });

  it('reopens the ticket with a reason when the reporter is not satisfied', async () => {
    const { post } = mockFeedbackApi();
    renderFeedbackPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Rate 2 stars' }));
    fireEvent.click(screen.getByRole('button', { name: /submit feedback/i }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('radio', { name: /reopen ticket/i }));

    // A reason is required.
    fireEvent.click(within(dialog).getByRole('button', { name: /^reopen ticket$/i }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/what is still wrong/i);
    expect(post).not.toHaveBeenCalledWith('/tickets/INC-101/reopen/', expect.anything());

    fireEvent.change(within(dialog).getByLabelText(/why are you reopening/i), {
      target: { value: 'It broke again this morning.' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: /^reopen ticket$/i }));

    expect(
      await screen.findByRole('heading', {
        name: /we've reopened your ticket/i,
      })
    ).toBeInTheDocument();
    expect(screen.getByText('INC-101')).toBeInTheDocument();
    expect(screen.getByText(/you can now close this tab/i)).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /submit feedback/i })
    ).not.toBeInTheDocument();
    expect(post).toHaveBeenCalledWith('/tickets/INC-101/reopen/', {
      reason: 'It broke again this morning.',
    });
  });

  it('lets a reporter who rated earlier still close or reopen a resolved ticket', async () => {
    mockFeedbackApi(
      ticket({
        can_rate: false,
        feedback: { rating: 2, comment: '', channel: 'app', created_at: '' },
      })
    );
    renderFeedbackPage();

    fireEvent.click(await screen.findByRole('button', { name: /close or reopen this ticket/i }));

    const dialog = await screen.findByRole('dialog', { name: /is the problem fixed/i });
    expect(within(dialog).getByRole('radio', { name: /reopen ticket/i })).toBeInTheDocument();
  });

  it('only lets a reporter who rated earlier close when the rating was three stars or more', async () => {
    mockFeedbackApi(
      ticket({
        can_rate: false,
        feedback: { rating: 5, comment: '', channel: 'app', created_at: '' },
      })
    );
    renderFeedbackPage();

    fireEvent.click(await screen.findByRole('button', { name: /^close this ticket$/i }));

    const dialog = await screen.findByRole('dialog', { name: /is the problem fixed/i });
    expect(
      within(dialog).queryByRole('radio', { name: /reopen ticket/i })
    ).not.toBeInTheDocument();
  });

  it('does not ask about a ticket that is already closed', async () => {
    mockFeedbackApi(ticket({ status: 'CLOSED', can_rate: false }));
    renderFeedbackPage();

    // Nothing to rate or decide: the page ends on the closed screen.
    expect(
      await screen.findByRole('heading', { name: /this ticket is already closed/i })
    ).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('group', { name: /rate your experience/i })
    ).not.toBeInTheDocument();
  });

  it('shows the closed screen without the form when the ticket is closed', async () => {
    mockFeedbackApi(
      ticket({ status: 'CLOSED', can_rate: false, closed_by: 'requester' })
    );
    renderFeedbackPage();

    const heading = await screen.findByRole('heading', {
      name: /this ticket is already closed/i,
    });
    await waitFor(() => expect(heading).toHaveFocus());
    expect(screen.getByText('INC-101')).toBeInTheDocument();
    expect(screen.getByText('Projector not working')).toBeInTheDocument();
    expect(
      screen.getByText('Ticket INC-101 has been confirmed and closed.')
    ).toBeInTheDocument();
    expect(screen.getByText(/you can now close this tab/i)).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /report a new issue/i })
    ).toHaveAttribute('href', '/report');

    expect(
      screen.queryByRole('group', { name: /rate your experience/i })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /submit feedback/i })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /close or reopen this ticket/i })
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('ends on the closed screen when closing finds the ticket already closed', async () => {
    mockFeedbackApi();
    rejectConfirmWith();
    renderFeedbackPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Rate 5 stars' }));
    fireEvent.click(screen.getByRole('button', { name: /submit feedback/i }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: /^close ticket$/i }));

    expect(
      await screen.findByRole('heading', { name: /this ticket is already closed/i })
    ).toBeInTheDocument();
    expect(
      screen.getByText('Ticket INC-101 has been confirmed and closed.')
    ).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /submit feedback/i })
    ).not.toBeInTheDocument();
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

    it('lets a rating be changed from the email link when the server allows it', async () => {
    const { post } = mockFeedbackApi(
      ticket({
        can_rate: false,
        can_change_rating: true,
        feedback: { rating: 2, comment: 'Not fixed', channel: 'email', created_at: '' },
      })
    );
    renderLink();

    fireEvent.click(await screen.findByTestId('change-rating'));

    expect(screen.getByRole('button', { name: 'Rate 2 stars' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    expect(screen.getByLabelText(/additional comments/i)).toHaveValue('Not fixed');

    fireEvent.click(screen.getByRole('button', { name: 'Rate 5 stars' }));
    fireEvent.click(screen.getByRole('button', { name: /save rating/i }));

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith('/feedback/link/tok123/', {
        rating: 5,
        comment: 'Not fixed',
      })
    );
  });

  it('offers no change button on the email link unless the server allows it', async () => {
    mockFeedbackApi(
      ticket({
        can_rate: false,
        feedback: { rating: 2, comment: '', channel: 'email', created_at: '' },
      })
    );
    renderLink();

    await screen.findByText(/already been rated/i);
    expect(screen.queryByTestId('change-rating')).toBeNull();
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

  it('shows the closed screen when the link points at a closed ticket', async () => {
    mockFeedbackApi(
      ticket({ status: 'CLOSED', can_rate: false, closed_by: 'requester' })
    );
    renderLink();

    expect(
      await screen.findByRole('heading', { name: /this ticket is already closed/i })
    ).toBeInTheDocument();
    expect(
      screen.getByText('Ticket INC-101 has been confirmed and closed.')
    ).toBeInTheDocument();
    expect(screen.getByText(/you can now close this tab/i)).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /report a new issue/i })
    ).toHaveAttribute('href', '/report');
    expect(
      screen.queryByRole('group', { name: /rate your experience/i })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /submit feedback/i })
    ).not.toBeInTheDocument();
  });

  it('does not claim the ticket was confirmed when it closed itself', async () => {
    mockFeedbackApi(ticket({ status: 'CLOSED', can_rate: false, closed_by: 'auto' }));
    renderLink();

    expect(
      await screen.findByRole('heading', { name: /this ticket is already closed/i })
    ).toBeInTheDocument();
    expect(screen.getByText('Ticket INC-101 has been closed.')).toBeInTheDocument();
  });

  it('ends on the closed screen when the link is used a second time', async () => {
    mockFeedbackApi();
    rejectConfirmWith();
    renderLink();

    fireEvent.click(await screen.findByRole('button', { name: /submit feedback/i }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: /^close ticket$/i }));

    expect(
      await screen.findByRole('heading', { name: /this ticket is already closed/i })
    ).toBeInTheDocument();
    expect(
      screen.getByText('Ticket INC-101 has been confirmed and closed.')
    ).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('group', { name: /rate your experience/i })
    ).not.toBeInTheDocument();
  });

  it('still lets a resolved ticket be rated and closed', async () => {
    const { post } = mockFeedbackApi();
    renderLink();

    fireEvent.click(await screen.findByRole('button', { name: /submit feedback/i }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: /^close ticket$/i }));

    expect(
      await screen.findByRole('heading', { name: /your ticket is closed/i })
    ).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith('/feedback/link/tok123/confirm/', {});
    expect(
      screen.queryByRole('heading', { name: /already closed/i })
    ).not.toBeInTheDocument();
  });
});
