// import React from 'react';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { AppProviders } from '../../context/AppProviders';
import { installApiMock } from '../../test/apiMock';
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
    installApiMock();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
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
    // The popular FAQs come from GET /api/v1/faqs/
    expect(
      await screen.findByText('How do I request ICT support?')
    ).toBeInTheDocument();
  });

  it('renders the bottom navigation', () => {
    renderHome();
    expect(screen.getByText('Home')).toBeInTheDocument();
    expect(screen.getByText('Requests')).toBeInTheDocument();
    expect(screen.getByText('Notifications')).toBeInTheDocument();
    expect(screen.getByText('Profile')).toBeInTheDocument();
  });
});