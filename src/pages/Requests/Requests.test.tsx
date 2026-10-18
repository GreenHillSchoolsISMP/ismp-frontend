import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AppProviders } from '../../context/AppProviders';
import { seedTickets } from '../../test/ticketFixtures';
import Requests from './Requests';
import TicketDetailPage from '../incidentreportticket';

function renderRequests() {
  return render(
    <AppProviders>
      <MemoryRouter initialEntries={['/requests']}>
        <Routes>
          <Route path="/requests" element={<Requests />} />
          <Route path="/tickets/:ticketId" element={<TicketDetailPage />} />
        </Routes>
      </MemoryRouter>
    </AppProviders>
  );
}

describe('Requests list', () => {
  beforeEach(() => {
    window.localStorage.clear();
    seedTickets();
  });

  afterEach(() => {
    cleanup();
    window.localStorage.clear();
  });

  test('opens the ticket details when a ticket is clicked', () => {
    renderRequests();

    fireEvent.click(screen.getByText('Projector will not power on'));

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Projector will not power on',
      })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Assigned to' })
    ).toBeInTheDocument();
    expect(screen.getByText('Daniel Mensah')).toBeInTheDocument();
  });
});
