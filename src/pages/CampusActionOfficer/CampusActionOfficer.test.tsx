import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { permissionsFor } from '../../utils/permissions';

/**
 * The progress and note stores cache in memory, so each test loads a fresh
 * copy of the page along with empty storage.
 */
const renderAt = async (path: string) => {
  const { CampusActionOfficer } = await import('./CampusActionOfficer');
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/officer" element={<CampusActionOfficer />} />
        <Route path="/officer/tickets/:ticketId" element={<CampusActionOfficer />} />
      </Routes>
    </MemoryRouter>
  );
};

beforeEach(() => {
  window.localStorage.clear();
  vi.resetModules();
});
afterEach(cleanup);

describe('Campus Action Officer queue', () => {
  it('lists only tickets for the officer campus and department', async () => {
    await renderAt('/officer');

    expect(screen.getByTestId('officer-row-INC-1020')).toBeInTheDocument();
    // Another campus, and another department on the same campus.
    expect(screen.queryByTestId('officer-row-INC-1021')).not.toBeInTheDocument();
    expect(screen.queryByTestId('officer-row-INC-1032')).not.toBeInTheDocument();
  });

  it('shows a workload-balanced resolver recommendation and its reason on the queue', async () => {
    await renderAt('/officer');

    const row = screen.getByTestId('officer-row-INC-1020');
    expect(within(row).getByText('Sharon M.')).toBeInTheDocument();
    expect(within(row).getByText('Suggested')).toBeInTheDocument();
    expect(within(row).getByText(/Lowest active workload \(0 tickets\) in .* · ICT/))
      .toBeInTheDocument();
  });

  it('lets the officer assign an unassigned ticket to themselves', async () => {
    await renderAt('/officer');

    expect(screen.getByTestId('officer-status-INC-1020')).toHaveTextContent('Pending');
    fireEvent.click(screen.getByTestId('queue-assign-INC-1020'));

    fireEvent.click(screen.getByTestId('queue-view-mine'));
    expect(screen.getByTestId('officer-row-INC-1020')).toBeInTheDocument();
    expect(screen.getByTestId('officer-row-INC-1030')).toBeInTheDocument();
    expect(screen.getByTestId('officer-status-INC-1020')).toHaveTextContent('Pending');
    expect(screen.queryByTestId('queue-assign-INC-1020')).not.toBeInTheDocument();
  });

  it('lets the officer accept a ticket already assigned to them', async () => {
    await renderAt('/officer');

    expect(screen.getByTestId('officer-status-INC-1030')).toHaveTextContent('Pending');
    fireEvent.click(screen.getByTestId('queue-accept-INC-1030'));

    expect(screen.getByTestId('officer-status-INC-1030')).toHaveTextContent('In Progress');
    expect(screen.queryByTestId('queue-accept-INC-1030')).not.toBeInTheDocument();
  });

  it('filters to tickets awaiting acceptance', async () => {
    await renderAt('/officer');

    fireEvent.click(screen.getByTestId('queue-view-unassigned'));

    expect(screen.getByTestId('officer-row-INC-1020')).toBeInTheDocument();
    expect(screen.queryByTestId('officer-row-INC-1019')).not.toBeInTheDocument();
  });

  it('filters the queue by search, status, priority, and assignee', async () => {
    await renderAt('/officer');

    fireEvent.change(screen.getByTestId('queue-filter-search'), {
      target: { value: 'printer' },
    });
    expect(screen.getByTestId('officer-row-INC-1030')).toBeInTheDocument();
    expect(screen.queryByTestId('officer-row-INC-1020')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('queue-filter-clear'));
    fireEvent.change(screen.getByTestId('queue-filter-status'), {
      target: { value: 'Pending' },
    });
    fireEvent.change(screen.getByTestId('queue-filter-priority'), {
      target: { value: 'High' },
    });
    expect(screen.getByTestId('officer-row-INC-1020')).toBeInTheDocument();
    expect(screen.queryByTestId('officer-row-INC-1030')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('queue-filter-clear'));
    fireEvent.change(screen.getByTestId('queue-filter-assignee'), {
      target: { value: 'unassigned' },
    });
    expect(screen.getByTestId('officer-row-INC-1020')).toBeInTheDocument();
    expect(screen.getByTestId('officer-row-INC-1031')).toBeInTheDocument();
    expect(screen.queryByTestId('officer-row-INC-1030')).not.toBeInTheDocument();

    fireEvent.change(screen.getByTestId('queue-filter-assignee'), {
      target: { value: 't1' },
    });
    expect(screen.getByTestId('officer-row-INC-1022')).toBeInTheDocument();
    expect(screen.getByTestId('officer-row-INC-1030')).toBeInTheDocument();
    expect(screen.queryByTestId('officer-row-INC-1020')).not.toBeInTheDocument();
  });

  it('sorts tickets by a selected column in either direction', async () => {
    await renderAt('/officer');

    const idHeader = screen.getByTestId('queue-sort-id').closest('th');
    expect(idHeader).toHaveAttribute('aria-sort', 'ascending');
    fireEvent.click(screen.getByTestId('queue-sort-id'));
    expect(idHeader).toHaveAttribute('aria-sort', 'descending');

    const ids = screen.getAllByTestId(/^officer-row-/).map((row) =>
      within(row).getByText(/^INC-/).textContent
    );
    expect(ids[0]).toBe('INC-1031');
    expect(ids.at(-1)).toBe('INC-1019');
  });

  it('sorts relative report times chronologically', async () => {
    await renderAt('/officer');
    fireEvent.click(screen.getByTestId('queue-sort-reportedOn'));

    const ids = screen.getAllByTestId(/^officer-row-/).map((row) =>
      within(row).getByText(/^INC-/).textContent
    );
    expect(ids[0]).toBe('INC-1022');
    expect(ids.at(-1)).toBe('INC-1030');
  });
});

describe('Status controls', () => {
  it('offers Assign to me, and no status buttons, on an unassigned ticket', async () => {
    await renderAt('/officer/tickets/INC-1020');

    expect(screen.getByTestId('ticket-resolver-INC-1020')).toHaveTextContent('Sharon M.');
    expect(screen.getByTestId('ticket-resolver-INC-1020')).toHaveTextContent('Suggested');
    expect(screen.getByTestId('ticket-routing-reason-INC-1020')).toHaveTextContent(
      /Lowest active workload \(0 tickets\) in .* · ICT\./
    );
    expect(screen.getByTestId('assign-INC-1020')).toBeInTheDocument();
    expect(screen.queryByTestId('accept-INC-1020')).not.toBeInTheDocument();
    expect(screen.queryByTestId('status-INC-1020-resolved')).not.toBeInTheDocument();
  });

  it('offers Accept after the officer assigns the ticket to themselves', async () => {
    await renderAt('/officer/tickets/INC-1020');
    fireEvent.click(screen.getByTestId('assign-INC-1020'));

    expect(screen.getByTestId('ticket-status')).toHaveTextContent('Pending');
    fireEvent.click(screen.getByTestId('accept-INC-1020'));
    expect(screen.getByTestId('ticket-status')).toHaveTextContent('In Progress');
  });

  it('shows only the permitted statuses other than the current one after acceptance', async () => {
    await renderAt('/officer/tickets/INC-1030');
    fireEvent.click(screen.getByTestId('accept-INC-1030'));

    const group = screen.getByRole('group', { name: 'Set status' });
    expect(within(group).getAllByRole('button').map((b) => b.textContent?.trim())).toEqual([
      'Pending',
      'Resolved',
    ]);
  });

  it('does not let the officer change a ticket held by someone else', async () => {
    await renderAt('/officer/tickets/INC-1019');

    expect(screen.getByText('Grace K. is working on this ticket.')).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Set status' })).not.toBeInTheDocument();
  });

  it('requires a resolution summary before resolving', async () => {
    await renderAt('/officer/tickets/INC-1030');
    fireEvent.click(screen.getByTestId('accept-INC-1030'));
    fireEvent.click(screen.getByTestId('status-INC-1030-resolved'));
    fireEvent.click(screen.getByTestId('status-submit-INC-1030'));

    expect(screen.getByRole('alert')).toHaveTextContent(/at least 10 characters/i);
    expect(screen.getByTestId('ticket-status')).toHaveTextContent('In Progress');

    fireEvent.change(screen.getByTestId('status-message-INC-1030'), {
      target: { value: 'Re-seated the network cable and rebooted the PC.' },
    });
    fireEvent.click(screen.getByTestId('status-submit-INC-1030'));

    expect(screen.getByTestId('ticket-status')).toHaveTextContent('Resolved');
    expect(screen.getByTestId('resolution-summary')).toHaveTextContent(
      'Re-seated the network cable and rebooted the PC.'
    );
  });

  it('publishes progress to the requester-visible updates', async () => {
    await renderAt('/officer/tickets/INC-1030');
    fireEvent.click(screen.getByTestId('accept-INC-1030'));

    const updates = screen.getByRole('region', { name: 'Progress updates' });
    expect(updates).toHaveTextContent('Ticket accepted');
    expect(updates).toHaveTextContent('Visible to requesters');
  });
});

describe('Work notes', () => {
  it('is labelled Internal and keeps notes out of requester-visible data', async () => {
    await renderAt('/officer/tickets/INC-1020');

    const panel = screen.getByTestId('work-notes');
    expect(within(panel).getByText('Internal')).toBeInTheDocument();
    expect(screen.getByTestId('work-note-input-INC-1020')).not.toHaveAttribute('placeholder');

    fireEvent.change(screen.getByTestId('work-note-input-INC-1020'), {
      target: { value: 'Switch port 14 flapping, replaced patch lead.' },
    });
    fireEvent.click(screen.getByTestId('work-note-submit-INC-1020'));

    expect(within(panel).getByText('Switch port 14 flapping, replaced patch lead.')).toBeInTheDocument();
    expect(window.localStorage.getItem('ismp.ticket-communications') ?? '').not.toContain('port 14');
    // The public thread does not show it either.
    expect(
      within(screen.getByRole('region', { name: 'Progress updates' })).queryByText(/port 14/)
    ).not.toBeInTheDocument();
  });

  it('does not offer the form without the permission', () => {
    expect(permissionsFor('Staff', [])).not.toContain('ticket:work-notes');
    expect(permissionsFor('Campus Action Officer', [])).toEqual([
      'ticket:self-assign',
      'ticket:update-status',
      'ticket:work-notes',
    ]);
  });
});
