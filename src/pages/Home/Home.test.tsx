// import React from 'react';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { describe, it, expect, afterEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { AppProviders } from '../../context/AppProviders';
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
  afterEach(() => {
    cleanup();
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
    expect(screen.getByText("Something isn't right? Let us know.")).toBeInTheDocument();
    expect(screen.getByText("Need something done? Submit a request.")).toBeInTheDocument();

    const learnMoreElements = screen.getAllByText(/Learn more/i);
    expect(learnMoreElements.length).toBe(2);
  });

  it('renders the FAQs section', () => {
    renderHome();
    expect(screen.getByText('FAQs')).toBeInTheDocument();
    expect(screen.getByText('How do I report an incident?')).toBeInTheDocument();
  });

  it('renders the bottom navigation', () => {
    renderHome();
    expect(screen.getByText('Home')).toBeInTheDocument();
    expect(screen.getByText('Requests')).toBeInTheDocument();
    expect(screen.getByText('Notifications')).toBeInTheDocument();
    expect(screen.getByText('Profile')).toBeInTheDocument();
  });
});