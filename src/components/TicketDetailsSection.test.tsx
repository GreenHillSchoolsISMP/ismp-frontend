import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '../api/client';
import { TicketDetailsSection } from './TicketDetailsSection';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const details = (overrides = {}) => ({
  ticket_number: 'INC-1',
  kind: 'incident',
  title: 'Wi-Fi down',
  status: 'IN_PROGRESS',
  description: 'No signal since 8am.',
  location: 'Library',
  raised_by: 'Belinda',
  raised_by_email: 'belinda@example.com',
  raised_by_phone: '',
  source: 'Signed in',
  category: 'Network',
  subcategory: 'Wi-Fi',
  created_at: '2026-11-19T08:00:00Z',
  accepted_at: '2026-11-19T09:00:00Z',
  resolved_at: null,
  closed_at: null,
  sla_due_at: null,
  resolution_summary: '',
  history: [
    {
      action: 'PRIORITY_CHANGED',
      label: 'Priority changed',
      by: 'Sam',
      role: 'Department Supervisor',
      change: 'Medium → Critical',
      reason: 'Exams tomorrow',
      at: '2026-11-19T10:00:00Z',
    },
  ],
  ...overrides,
});

describe('TicketDetailsSection', () => {
  it('shows the description, who raised it, the dates and the history', async () => {
    const get = vi.spyOn(apiClient, 'get').mockResolvedValue({ data: details() } as never);
    render(<TicketDetailsSection ticketNumber="INC-1" />);

    expect(await screen.findByText('No signal since 8am.')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith(
      '/technician/tickets/INC-1/details/',
      expect.anything()
    );
    expect(screen.getByRole('link', { name: 'belinda@example.com' })).toHaveAttribute(
      'href',
      'mailto:belinda@example.com'
    );
    expect(screen.getByText('Reported')).toBeInTheDocument();
    expect(screen.queryByText('Resolved')).not.toBeInTheDocument();
    expect(screen.getByText('Priority changed')).toBeInTheDocument();
    expect(screen.getByText(/Medium → Critical/)).toBeInTheDocument();
    expect(screen.getByText('“Exams tomorrow”')).toBeInTheDocument();
  });

  it('shows how it was resolved once it is', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: details({ resolution_summary: 'Replaced the router.' }),
    } as never);
    render(<TicketDetailsSection ticketNumber="INC-1" />);
    expect(await screen.findByText('Replaced the router.')).toBeInTheDocument();
  });

  it('can leave the description to the page that already shows it', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ data: details() } as never);
    render(<TicketDetailsSection ticketNumber="INC-1" withoutDescription />);
    await screen.findByText('Raised by');
    expect(screen.queryByText('No signal since 8am.')).not.toBeInTheDocument();
  });

  it('can leave out the email icon while keeping the address a link', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ data: details() } as never);
    render(<TicketDetailsSection ticketNumber="INC-1" hideEmailIcon />);

    const link = await screen.findByRole('link', { name: 'belinda@example.com' });
    expect(link).toHaveAttribute('href', 'mailto:belinda@example.com');
    expect(link.closest('.td-contact')?.querySelector('svg')).toBeNull();
  });

  it('says so when the history is empty', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ data: details({ history: [] }) } as never);
    render(<TicketDetailsSection ticketNumber="INC-1" />);
    expect(await screen.findByText(/Nothing has been done/)).toBeInTheDocument();
  });

  it('says what went wrong when it cannot load', async () => {
    vi.spyOn(apiClient, 'get').mockRejectedValue(new Error('boom'));
    render(<TicketDetailsSection ticketNumber="INC-1" />);
    expect(await screen.findByRole('alert')).toHaveTextContent(/Could not load the ticket details/);
  });
});
