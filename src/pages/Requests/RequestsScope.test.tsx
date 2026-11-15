import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AppProviders } from '../../context/AppProviders';
import { apiClient } from '../../api/client';
import { installApiMock } from '../../test/apiMock';
import Requests from './Requests';

function renderListWith(state?: unknown) {
  return render(
    <MemoryRouter initialEntries={[{ pathname: '/requests', state }]}>
      <AppProviders>
        <Routes>
          <Route path="/requests" element={<Requests />} />
        </Routes>
      </AppProviders>
    </MemoryRouter>
  );
}

/** Watches the calls without changing what the test API answers. */
function watchHistoryCalls() {
  const previous = apiClient.get;
  const spy = vi
    .spyOn(apiClient, 'get')
    .mockImplementation(((url: string, config?: unknown) =>
      (previous as (u: string, c?: unknown) => unknown).call(
        apiClient,
        url,
        config
      )) as never);
  return () =>
    spy.mock.calls.filter(([url]) =>
      ['/incidents/history/', '/service-requests/'].includes(String(url))
    );
}

describe('Requests list scope', () => {
  beforeEach(() => {
    installApiMock();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  test('is My tickets and asks only for its own tickets by default', async () => {
    const historyCalls = watchHistoryCalls();
    renderListWith();

    expect(
      await screen.findByRole('heading', { name: 'My tickets' })
    ).toBeInTheDocument();
    const calls = historyCalls();
    expect(calls.length).toBeGreaterThan(0);
    for (const [, config] of calls) {
      expect((config as { params: object }).params).not.toHaveProperty('scope');
    }
  });

  test('is All tickets and asks for everyone when the dashboard sends scope all', async () => {
    const historyCalls = watchHistoryCalls();
    renderListWith({ kind: 'incident', scope: 'all' });

    expect(
      await screen.findByRole('heading', { name: 'All tickets' })
    ).toBeInTheDocument();
    const calls = historyCalls();
    expect(calls.length).toBeGreaterThan(0);
    for (const [, config] of calls) {
      expect((config as { params: object }).params).toMatchObject({
        scope: 'all',
      });
    }
  });

  test('ignores a scope it does not know', async () => {
    renderListWith({ scope: 'everything' });

    expect(
      await screen.findByRole('heading', { name: 'My tickets' })
    ).toBeInTheDocument();
  });
});