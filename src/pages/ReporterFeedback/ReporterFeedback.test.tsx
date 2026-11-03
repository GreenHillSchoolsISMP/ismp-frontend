import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AppProviders } from '../../context/AppProviders';
import { queryClient } from '../../api/queryClient';
import { installApiMock } from '../../test/apiMock';
import ReporterFeedback from './ReporterFeedback';

function renderFeedbackPage(initialEntry = '/reporter-feedback/INC-101') {
  return render(
    <AppProviders>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route
            path="/reporter-feedback/:ticketId"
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
    window.localStorage.removeItem('ismp.ticket-communications');
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
    window.localStorage.removeItem('ismp.ticket-communications');
  });

  it('submits a star rating and optional comment for the ticket', () => {
    renderFeedbackPage();

    fireEvent.click(screen.getByRole('button', { name: 'Rate 4 stars' }));
    fireEvent.change(screen.getByLabelText(/additional comments/i), {
      target: { value: 'The issue was resolved quickly.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /submit feedback/i }));

    expect(screen.getByRole('status')).toHaveTextContent(
      'Thank you. Your feedback has been saved.'
    );
    expect(
      JSON.parse(
        window.localStorage.getItem('ismp.ticket-communications') ?? '[]'
      )
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          ticketId: 'INC-101',
          type: 'feedback',
          message: 'Rating: 4/5 stars\n\nComment: The issue was resolved quickly.',
        }),
      ])
    );
  });

  it('returns to the ticket details when the reporter re-opens the ticket', () => {
    renderFeedbackPage();

    fireEvent.click(screen.getByRole('button', { name: /re-open ticket/i }));

    expect(screen.getByText('Ticket details opened')).toBeInTheDocument();
  });
});
