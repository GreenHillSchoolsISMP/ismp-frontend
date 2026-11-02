import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TicketTracker } from './TicketTracker';
import type { TicketView } from './types';

afterEach(cleanup);

function view(overrides: Partial<TicketView> = {}): TicketView {
  return {
    ticketNumber: 'INC-20261102-0008',
    title: 'Socket sparks in Science Lab',
    status: 'In progress',
    kind: 'incident',
    department: 'ICT / Technology',
    category: 'Electrical',
    campus: 'GreenHill Main Campus',
    location: 'Science Lab',
    lastUpdated: '2026-11-02T10:15:00.000Z',
    updates: [],
    attachments: [],
    ...overrides,
  };
}

function steps(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>('.tt-step'));
}

describe('TicketTracker steps', () => {
  const cases = [
    { status: 'Reported', index: 0, pill: 'reported' },
    { status: 'In progress', index: 1, pill: 'progress' },
    { status: 'On hold', index: 2, pill: 'hold' },
    { status: 'Resolved', index: 3, pill: 'progress' },
  ] as const;

  it.each(cases)(
    'highlights the right step for $status',
    ({ status, index, pill }) => {
      const { container } = render(
        <TicketTracker variant="staff" ticket={view({ status })} />
      );
      const items = steps(container);

      expect(items).toHaveLength(4);
      items.forEach((step, position) => {
        expect(step).toHaveClass(
          position < index
            ? 'tt-step--done'
            : position === index
              ? 'tt-step--current'
              : 'tt-step--todo'
        );
        expect(step.querySelector('.tt-dot')).toHaveClass(
          position < index
            ? 'tt-dot--done'
            : position === index
              ? 'tt-dot--current'
              : 'tt-dot--todo'
        );
      });

      expect(items[index]).toHaveAttribute('aria-current', 'step');
      expect(items[index]?.querySelector('.tt-dot--current svg')).not.toBeNull();
      const railWidth = Number.parseFloat(
        container.querySelector<HTMLElement>('.tt-rail-fill')?.style.width ?? ''
      );
      expect(railWidth).toBeCloseTo((index / 3) * 100, 4);
      expect(container.querySelector('.tt-pill')).toHaveClass(
        `tt-pill--${pill}`
      );
      expect(
        screen.getByText(`Current stage: ${status}`)
      ).toBeInTheDocument();
    }
  );

  it('marks every completed step with a tick', () => {
    const { container } = render(
      <TicketTracker variant="staff" ticket={view({ status: 'Resolved' })} />
    );
    const dots = container.querySelectorAll('.tt-dot--done');

    expect(dots).toHaveLength(3);
    dots.forEach((dot) => expect(dot.querySelector('svg')).not.toBeNull());
  });

  it('uses the pause icon when the ticket is on hold', () => {
    const { container } = render(
      <TicketTracker variant="staff" ticket={view({ status: 'On hold' })} />
    );
    const path = container
      .querySelector('.tt-dot--current svg path')
      ?.getAttribute('d');

    expect(path).toBe('M9 6v12M15 6v12');
  });

  it('puts the date under reached steps only', () => {
    const { container } = render(
      <TicketTracker
        variant="staff"
        ticket={view({
          status: 'In progress',
          stageDates: {
            Reported: '2026-11-02T09:30:00.000Z',
            'In progress': '2026-11-02T10:00:00.000Z',
            'On hold': '2026-11-02T11:00:00.000Z',
            Resolved: '2026-11-02T12:00:00.000Z',
          },
        })}
      />
    );
    const dates = Array.from(
      container.querySelectorAll<HTMLElement>('.tt-step-date')
    ).map((cell) => cell.textContent);

    expect(dates[0]).not.toBe('\u00a0');
    expect(dates[1]).not.toBe('\u00a0');
    expect(dates[2]).toBe('\u00a0');
    expect(dates[3]).toBe('\u00a0');
  });
});

describe('TicketTracker staff variant', () => {
  it('shows staff-only details when the data and actions are there', () => {
    const onMessageAssignee = vi.fn();
    const onAddAttachment = vi.fn();
    const onViewAttachments = vi.fn();
    const onSendUpdate = vi.fn();

    render(
      <TicketTracker
        variant="staff"
        ticket={view({
          priority: 'High',
          reportedBy: { name: 'Kofi Boateng', role: 'Student' },
          description: 'Socket sparks when the switch is flipped.',
          attachments: [{ name: 'photo.jpg', size: 2048 }],
          assignee: {
            name: 'Ama Mensah',
            role: 'Facilities officer',
            department: 'ICT / Technology',
          },
          updates: [
            {
              id: 'u1',
              message: 'An electrician has been assigned.',
              author: 'Front Office',
              at: '2026-11-02T11:00:00.000Z',
            },
          ],
        })}
        onMessageAssignee={onMessageAssignee}
        onAddAttachment={onAddAttachment}
        onViewAttachments={onViewAttachments}
        onSendUpdate={onSendUpdate}
      />
    );

    expect(screen.getAllByText('Priority').length).toBeGreaterThan(0);
    expect(screen.getAllByText('High').length).toBeGreaterThan(0);
    expect(screen.getByText('Reported by')).toBeInTheDocument();
    expect(screen.getByText('Kofi Boateng')).toBeInTheDocument();
    expect(screen.getByText('Student')).toBeInTheDocument();
    expect(screen.getByText('Description')).toBeInTheDocument();
    expect(
      screen.getByText('Socket sparks when the switch is flipped.')
    ).toBeInTheDocument();
    expect(screen.getByText('Attachments (1)')).toBeInTheDocument();
    expect(screen.getByText('Ama Mensah')).toBeInTheDocument();
    expect(screen.getByText('AM')).toBeInTheDocument();
    expect(screen.getByText('Facilities officer')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Message' })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Add attachment' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'View all' })
    ).toBeInTheDocument();
    expect(
      screen.getByPlaceholderText(/Add an update or message/)
    ).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Updates' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Attachments' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Details' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
  });

  it('hides staff-only parts the data does not provide', () => {
    render(<TicketTracker variant="staff" ticket={view({ status: 'Reported' })} />);

    expect(screen.queryByText('Priority')).toBeNull();
    expect(screen.queryByText('Reported by')).toBeNull();
    expect(screen.queryByText('Description')).toBeNull();
    expect(screen.queryByText(/Attachments/)).toBeNull();
    expect(screen.queryByRole('tab', { name: 'Attachments' })).toBeNull();
    expect(screen.queryByRole('tab', { name: 'Updates' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Message' })).toBeNull();
    expect(screen.queryByText('Add attachment')).toBeNull();
    expect(
      screen.queryByPlaceholderText(/Add an update or message/)
    ).toBeNull();
    expect(screen.getByText('Not yet assigned')).toBeInTheDocument();
  });

  it('shows the full assignee with role and department', () => {
    render(
      <TicketTracker
        variant="staff"
        ticket={view({
          assignee: {
            name: 'Ama Mensah',
            role: 'Facilities officer',
            department: 'ICT / Technology',
          },
        })}
      />
    );

    expect(screen.getByText('Ama Mensah')).toBeInTheDocument();
    expect(screen.getByText('Facilities officer')).toBeInTheDocument();
    expect(screen.getAllByText('ICT / Technology').length).toBeGreaterThan(0);
  });

  it('sends an update and clears the box', async () => {
    const onSendUpdate = vi.fn();
    render(
      <TicketTracker
        variant="staff"
        ticket={view()}
        onSendUpdate={onSendUpdate}
      />
    );

    const input = screen.getByPlaceholderText(/Add an update or message/);
    fireEvent.change(input, { target: { value: '  On my way.  ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send update' }));

    await waitFor(() =>
      expect(onSendUpdate).toHaveBeenCalledWith('On my way.')
    );
    await waitFor(() => expect(input).toHaveValue(''));
  });

  it('reports a failed update instead of losing it silently', async () => {
    const onSendUpdate = vi.fn().mockRejectedValue(new Error('offline'));
    render(
      <TicketTracker
        variant="staff"
        ticket={view()}
        onSendUpdate={onSendUpdate}
      />
    );

    fireEvent.change(screen.getByPlaceholderText(/Add an update or message/), {
      target: { value: 'Please check.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send update' }));

    expect(
      await screen.findByText(/could not be sent/i)
    ).toBeInTheDocument();
  });
});

describe('TicketTracker public variant', () => {
  it('never shows staff-only fields, even when the data carries them', () => {
    const onMessageAssignee = vi.fn();
    const onAddAttachment = vi.fn();
    const onSendUpdate = vi.fn();

    render(
      <TicketTracker
        variant="public"
        ticket={view({
          priority: 'High',
          reportedBy: { name: 'Kofi Boateng', role: 'Student' },
          description: 'Internal detail that must stay private.',
          attachments: [{ name: 'evidence.pdf', size: 4096 }],
          assignee: {
            name: 'Ama Mensah',
            role: 'Facilities officer',
            department: 'Facilities team',
          },
          updates: [
            { id: 'public', message: 'An electrician has been assigned.' },
            {
              id: 'internal',
              message: 'Internal note: do not share.',
              internal: true,
            },
          ],
        })}
        onMessageAssignee={onMessageAssignee}
        onAddAttachment={onAddAttachment}
        onSendUpdate={onSendUpdate}
      />
    );

    expect(screen.queryByText('Priority')).toBeNull();
    expect(screen.queryByText('High')).toBeNull();
    expect(screen.queryByText('Reported by')).toBeNull();
    expect(screen.queryByText('Description')).toBeNull();
    expect(screen.queryByText(/Attachments/)).toBeNull();
    expect(screen.queryByText('Ama Mensah')).toBeNull();
    expect(screen.queryByText('Facilities team')).toBeNull();
    expect(screen.queryByText('Internal note: do not share.')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Message' })).toBeNull();
    expect(screen.queryByText('Add attachment')).toBeNull();
    expect(
      screen.queryByPlaceholderText(/Add an update or message/)
    ).toBeNull();
    expect(onMessageAssignee).not.toHaveBeenCalled();
    expect(onAddAttachment).not.toHaveBeenCalled();
    expect(onSendUpdate).not.toHaveBeenCalled();
  });

  it('shows the officer as a first name and role only', () => {
    render(
      <TicketTracker
        variant="public"
        ticket={view({
          assignee: {
            name: 'Ama Mensah',
            role: 'Facilities officer',
            department: 'Facilities team',
          },
        })}
      />
    );

    expect(screen.getByText('Ama')).toBeInTheDocument();
    expect(screen.getByText('Facilities officer')).toBeInTheDocument();
    expect(screen.queryByText('Ama Mensah')).toBeNull();
    expect(screen.queryByText('Facilities team')).toBeNull();
  });

  it('leaves the assignee card out when the public data has no assignee', () => {
    render(<TicketTracker variant="public" ticket={view()} />);

    expect(screen.queryByText('Assigned to')).toBeNull();
    expect(screen.queryByText('Not yet assigned')).toBeNull();
  });

  it('offers updates but never an attachments tab', () => {
    render(
      <TicketTracker
        variant="public"
        ticket={view({
          updates: [
            { id: 'public', message: 'An electrician has been assigned.' },
            {
              id: 'internal',
              message: 'Internal note: do not share.',
              internal: true,
            },
          ],
          attachments: [{ name: 'evidence.pdf', size: 4096 }],
        })}
      />
    );

    expect(screen.getByRole('tab', { name: 'Updates' })).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Attachments' })).toBeNull();

    fireEvent.click(screen.getByRole('tab', { name: 'Updates' }));

    expect(
      screen.getAllByText('An electrician has been assigned.').length
    ).toBeGreaterThan(0);
    expect(screen.queryByText('Internal note: do not share.')).toBeNull();
  });
});

describe('TicketTracker details', () => {
  it('shows the category name, never an id', () => {
    render(
      <TicketTracker
        variant="staff"
        ticket={view({ category: '42', subcategory: '42' })}
      />
    );

    expect(screen.queryByText('42')).toBeNull();
    expect(screen.queryByText('Category')).toBeNull();
    expect(screen.queryByText('Subcategory')).toBeNull();
  });

  it('labels incident and service request tickets', () => {
    const { rerender } = render(
      <TicketTracker variant="public" ticket={view({ kind: 'incident' })} />
    );
    expect(screen.getByText('Incident')).toBeInTheDocument();

    rerender(
      <TicketTracker
        variant="public"
        ticket={view({
          kind: 'service',
          ticketNumber: 'REQ-20261030-0002',
        })}
      />
    );
    expect(screen.getByText('Service request')).toBeInTheDocument();
    expect(screen.getByText('REQ-20261030-0002')).toBeInTheDocument();
  });

  it('heads the card with the number, status and title', () => {
    render(<TicketTracker variant="public" ticket={view()} />);

    expect(screen.getByText('Ticket #')).toBeInTheDocument();
    expect(screen.getByText('INC-20261102-0008')).toBeInTheDocument();
    expect(screen.getAllByText('In progress').length).toBeGreaterThan(0);
    expect(
      screen.getByRole('heading', { name: 'Socket sparks in Science Lab' })
    ).toBeInTheDocument();
  });

  it('shows the latest update above the tabs', () => {
    render(
      <TicketTracker
        variant="public"
        ticket={view({
          updates: [
            {
              id: 'u1',
              message: 'An electrician has been assigned.',
              at: '2026-11-02T11:00:00.000Z',
            },
          ],
        })}
      />
    );

    expect(screen.getByText('Latest update')).toBeInTheDocument();
    expect(
      screen.getAllByText('An electrician has been assigned.').length
    ).toBeGreaterThan(0);
  });
});
