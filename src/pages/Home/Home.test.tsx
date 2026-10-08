// import React from 'react';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { describe, it, expect, afterEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import Home from './Home';

describe('Home Component', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders the main greeting text', () => {
    render(<MemoryRouter><Home /></MemoryRouter>);
    const greetingElement = screen.getByText(/What do you need help with today\?/i);
    expect(greetingElement).toBeInTheDocument();
  });

  it('renders the school brand name', () => {
    render(<MemoryRouter><Home /></MemoryRouter>);
    expect(screen.getByText('GreenHill Schools')).toBeInTheDocument();
  });

  it('renders the Track Ticket section', () => {
    render(<MemoryRouter><Home /></MemoryRouter>);
    expect(screen.getByText('Track Ticket')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Enter ticket number...')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Track/i })).toBeInTheDocument();
  });

  it('updates the track ticket input value on change', () => {
    render(<MemoryRouter><Home /></MemoryRouter>);
    const input = screen.getByPlaceholderText('Enter ticket number...') as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'TICKET-123' } });
    expect(input.value).toBe('TICKET-123');
  });

  it('renders the action cards with learn more options', () => {
    render(<MemoryRouter><Home /></MemoryRouter>);
    expect(screen.getByText("Something isn't right? Let us know.")).toBeInTheDocument();
    expect(screen.getByText("Need something done? Submit a request.")).toBeInTheDocument();
    
    const learnMoreElements = screen.getAllByText(/Learn more/i);
    expect(learnMoreElements.length).toBe(2);
  });

  it('renders the FAQs section', () => {
    render(<MemoryRouter><Home /></MemoryRouter>);
    expect(screen.getByText('FAQs')).toBeInTheDocument();
    expect(screen.getByText('How do I report an incident?')).toBeInTheDocument();
  });

  it('renders the bottom navigation', () => {
    render(<MemoryRouter><Home /></MemoryRouter>);
    expect(screen.getByText('Home')).toBeInTheDocument();
    expect(screen.getByText('Requests')).toBeInTheDocument();
    expect(screen.getByText('Notifications')).toBeInTheDocument();
    expect(screen.getByText('Profile')).toBeInTheDocument();
  });
});