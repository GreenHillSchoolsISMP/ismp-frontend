// import React from 'react';
import { render, screen, fireEvent, cleanup, waitFor, within } from '@testing-library/react';
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { AppProviders } from '../../context/AppProviders';
import { installApiMock } from '../../test/apiMock';
import { apiClient } from '../../api/client';
import { queryClient } from '../../api/queryClient';
import Home from './Home';

function renderHome() {
  return render(
    <MemoryRouter>
      <AppProviders>
        <Home />
      </AppProviders>
    </MemoryRouter>
  );
}

describe('Home Component', () => {
  beforeEach(() => {
    queryClient.clear();
    installApiMock();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    queryClient.clear();
    window.localStorage.clear();
  });

  it('renders the main greeting text', () => {
    renderHome();
    const greetingElement = screen.getByText(/What do you need help with today\?/i);
    expect(greetingElement).toBeInTheDocument();
  });

  it('renders the school brand name', () => {
    renderHome();
    expect(screen.getByText('GreenHill Schools')).toBeInTheDocument();
  });

  it('renders the Track Ticket section', () => {
    renderHome();
    expect(screen.getByText('Track Ticket')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Enter ticket number...')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Track/i })).toBeInTheDocument();
  });

  it('updates the track ticket input value on change', () => {
    renderHome();
    const input = screen.getByPlaceholderText('Enter ticket number...') as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'TICKET-123' } });
    expect(input.value).toBe('TICKET-123');
  });

  it('renders the action cards with learn more options', () => {
    renderHome();
    expect(
      screen.getByRole('heading', { level: 3, name: /Report\s*Incident/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 3, name: /Request\s*Service/i })
    ).toBeInTheDocument();

    const learnMoreElements = screen.getAllByText(/Learn more/i);
    expect(learnMoreElements.length).toBe(2);
  });

  it('renders the FAQs section', async () => {
    renderHome();
    expect(screen.getByText('FAQs')).toBeInTheDocument();
    // The popular FAQs come from GET /api/v1/faqs/popular/
    expect(
      await screen.findByText('How do I report an incident?')
    ).toBeInTheDocument();
  });

  it('shows an explicit empty state when no popular FAQs are returned', async () => {
    vi.restoreAllMocks();
    installApiMock({ popularFaqs: [] });
    renderHome();

    expect(
      await screen.findByText('No popular questions are available right now.')
    ).toBeInTheDocument();
    expect(screen.queryByText('How do I report an incident?')).toBeNull();
  });

  it('offers retry when the popular FAQ endpoint fails', async () => {
    vi.restoreAllMocks();
    installApiMock({ failWith: { '/faqs/popular/': 403 } });
    renderHome();

    expect(
      await screen.findByText('Popular questions are unavailable right now.')
    ).toBeInTheDocument();
    const callsBeforeRetry = vi.mocked(apiClient.get).mock.calls.filter(
      ([url]) => url === '/faqs/popular/'
    ).length;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await screen.findByText('Popular questions are unavailable right now.');
    expect(
      vi.mocked(apiClient.get).mock.calls.filter(
        ([url]) => url === '/faqs/popular/'
      ).length
    ).toBeGreaterThan(callsBeforeRetry);
  });

  it('shows a help error and retry from the Learn more modal', async () => {
    vi.restoreAllMocks();
    installApiMock({ failWith: { '/help/report-incident/': 403 } });
    renderHome();

    fireEvent.click(screen.getAllByRole('button', { name: /Learn more/i })[0]);
    expect(
      await screen.findByText('Help content is unavailable right now.')
    ).toBeInTheDocument();
    const callsBeforeRetry = vi.mocked(apiClient.get).mock.calls.filter(
      ([url]) => url === '/help/report-incident/'
    ).length;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() =>
      expect(
        vi.mocked(apiClient.get).mock.calls.filter(
          ([url]) => url === '/help/report-incident/'
        ).length
      ).toBeGreaterThan(callsBeforeRetry)
    );
  });

  it('displays the help content returned by the backend', async () => {
    renderHome();

    fireEvent.click(screen.getAllByRole('button', { name: /Learn more/i })[0]);
    expect(
      await screen.findByText('Report an Incident')
    ).toBeInTheDocument();
    expect(
      screen.getByText('Use this option to report a problem that needs attention.')
    ).toBeInTheDocument();
  });

  it('renders the bottom navigation', () => {
    renderHome();
    // The banner also says "Home", so look inside the phone tab bar itself.
    const nav = screen.getByRole('navigation', { name: 'Primary' });
    expect(within(nav).getByText('Home')).toBeInTheDocument();
    expect(within(nav).getByText('My tickets')).toBeInTheDocument();
    expect(within(nav).getByText('Notifications')).toBeInTheDocument();
    expect(within(nav).getByText('Profile')).toBeInTheDocument();
  });
});