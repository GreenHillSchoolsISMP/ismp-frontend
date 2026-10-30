// import React from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import App from './App';
import { installApiMock } from './test/apiMock';

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>
  );

describe('App routes', () => {
  beforeEach(() => {
    installApiMock();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('serves the public report page at the root path', () => {
    renderAt('/');

    expect(
      screen.getByRole('heading', { name: /Report an incident/ })
    ).toBeInTheDocument();
    // No staff shell around the public page.
    expect(document.querySelector('.app-container')).toBeNull();
    expect(
      screen.queryByText(/What do you need help with today/i)
    ).not.toBeInTheDocument();
    // The public crest is untouched by the staff logo change.
    expect(document.querySelector('.staff-logo')).toBeNull();
  });

  it('keeps the public report page at /report', () => {
    renderAt('/report');

    expect(
      screen.getByRole('heading', { name: /Report an incident/ })
    ).toBeInTheDocument();
    expect(document.querySelector('.app-container')).toBeNull();
  });

  it('serves the staff home at /staff', async () => {
    renderAt('/staff');

    // Staff pages load on demand, so wait for the greeting to confirm Home.
    expect(
      await screen.findByText(/What do you need help with today/i)
    ).toBeInTheDocument();
    expect(document.querySelector('.app-container')).not.toBeNull();
  });

  it('serves the admin dashboard at /admin', async () => {
    renderAt('/admin');

    expect(
      await screen.findByRole('heading', { name: /Admin Dashboard/i })
    ).toBeInTheDocument();
    expect(document.querySelector('.admin-dashboard-wrapper')).not.toBeNull();
  });

  it('serves SLA configuration as its own page', async () => {
    renderAt('/sla-configuration');

    expect(
      await screen.findByRole('heading', { name: 'SLA Configuration' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Back to dashboard' })
    ).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('sends /login to the staff home', async () => {
    renderAt('/login');

    expect(
      await screen.findByText(/What do you need help with today/i)
    ).toBeInTheDocument();
    expect(document.querySelector('.app-container')).not.toBeNull();
  });

  it('sends unknown paths to the public report page', async () => {
    renderAt('/no-such-page');

    expect(
      await screen.findByRole('heading', { name: /Report an incident/ })
    ).toBeInTheDocument();
    expect(document.querySelector('.app-container')).toBeNull();
  });
});