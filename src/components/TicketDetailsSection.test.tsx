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
    expect(screen.getByText('Reported on')).toBeInTheDocument();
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
    await screen.findByText('Reported by');
    expect(screen.queryByText('No signal since 8am.')).not.toBeInTheDocument();
  });

  it('shows plain labels and values, with no boxed cards for the fields', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ data: details({ raised_by_phone: '+256700000001' }) } as never);
    const { container } = render(<TicketDetailsSection ticketNumber="INC-1" />);

    const link = await screen.findByRole('link', { name: 'belinda@example.com' });
    expect(link).toHaveAttribute('href', 'mailto:belinda@example.com');
    expect(screen.getByRole('link', { name: '+256700000001' })).toHaveAttribute('href', 'tel:+256700000001');
    expect(container.querySelector('svg.lucide-mail, svg.lucide-phone, svg.lucide-user')).toBeNull();
    expect(container.querySelectorAll('.td-fields dt').length).toBeGreaterThanOrEqual(6);
  });

  it('puts the fields in the officer page order, and the longest across the row', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: details({ sla_due_at: '2026-11-20T08:00:00Z', resolved_at: '2026-11-19T12:00:00Z' }),
    } as never);
    const { container } = render(<TicketDetailsSection ticketNumber="INC-1" />);
    await screen.findByText('Reported by');

    const labels = [...container.querySelectorAll('.td-fields dt')].map((node) => node.textContent);
    expect(labels).toEqual([
      'Description',
      'Reported on',
      'Due by',
      'Picked up',
      'Resolved',
      'Category',
      'Location',
      'Reported by',
    ]);
    expect(container.querySelectorAll('.td-field--wide')).toHaveLength(2);
  });

  it('says reported on an incident, with its place', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ data: details() } as never);
    render(<TicketDetailsSection ticketNumber="INC-1" />);

    expect(await screen.findByText('Reported by')).toBeInTheDocument();
    expect(screen.getByText('Reported on')).toBeInTheDocument();
    expect(screen.getByText('Location')).toBeInTheDocument();
    expect(screen.getByText('Library')).toBeInTheDocument();
    expect(screen.queryByText('Requested by')).not.toBeInTheDocument();
  });

  it('says requested on a service request, which has no place', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: details({ kind: 'service', ticket_number: 'REQ-1', category: 'Borrow IT equipment', location: '' }),
    } as never);
    render(<TicketDetailsSection ticketNumber="REQ-1" />);

    expect(await screen.findByText('Requested by')).toBeInTheDocument();
    expect(screen.getByText('Requested on')).toBeInTheDocument();
    expect(screen.queryByText('Reported by')).not.toBeInTheDocument();
    expect(screen.queryByText('Reported on')).not.toBeInTheDocument();
    expect(screen.queryByText('Location')).not.toBeInTheDocument();
  });

  it('marks a report that came through the public form, and not a signed-in one', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ data: details({ source: 'Public form' }) } as never);
    render(<TicketDetailsSection ticketNumber="INC-1" />);
    expect(await screen.findByText('Public form')).toBeInTheDocument();
    cleanup();

    vi.spyOn(apiClient, 'get').mockResolvedValue({ data: details({ source: 'Signed in' }) } as never);
    render(<TicketDetailsSection ticketNumber="INC-1" />);
    await screen.findByText('Reported by');
    expect(screen.queryByText('Public form')).not.toBeInTheDocument();
    expect(screen.queryByText('Signed in')).not.toBeInTheDocument();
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
