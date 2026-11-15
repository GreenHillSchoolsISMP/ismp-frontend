import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AppProviders } from '../../context/AppProviders';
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

/** The names of the type tabs that are currently selected. */
async function selectedTypeTabs(): Promise<string[]> {
  const group = await screen.findByLabelText('Filter by request type');
  return Array.from(group.querySelectorAll('[aria-selected]'))
    .filter((tab) => tab.getAttribute('aria-selected') === 'true')
    .map((tab) => tab.textContent?.trim() ?? '');
}

describe('Requests list starting filter', () => {
  beforeEach(() => {
    installApiMock();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  test('starts on All when nothing is asked for', async () => {
    renderListWith();

    const selected = await selectedTypeTabs();
    expect(selected).toHaveLength(1);
    expect(selected[0]).toMatch(/^All/);
  });

  test('starts on Incidents when the dashboard asks for incidents', async () => {
    renderListWith({ kind: 'incident' });

    const selected = await selectedTypeTabs();
    expect(selected).toHaveLength(1);
    expect(selected[0]).toMatch(/^Incidents/);
  });

  test('starts on Service requests when the dashboard asks for service requests', async () => {
    renderListWith({ kind: 'service' });

    const selected = await selectedTypeTabs();
    expect(selected).toHaveLength(1);
    expect(selected[0]).toMatch(/^Service requests/);
  });

  test('starts on All when it is asked for a type it does not know', async () => {
    renderListWith({ kind: 'nonsense' });

    const selected = await selectedTypeTabs();
    expect(selected).toHaveLength(1);
    expect(selected[0]).toMatch(/^All/);
  });
});