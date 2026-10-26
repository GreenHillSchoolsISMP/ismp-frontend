import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AppProviders } from '../../context/AppProviders';
import { installApiMock } from '../../test/apiMock';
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
      screen.getByRole('heading', { level: 1, name: 'Dashboard' })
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
