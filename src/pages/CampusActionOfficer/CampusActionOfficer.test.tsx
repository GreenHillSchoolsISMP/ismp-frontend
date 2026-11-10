import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { permissionsFor } from '../../utils/permissions';

/**
 * The progress and note stores cache in memory, so each test loads a fresh
 * copy of the page along with empty storage.
 */
const resolveTicket = vi.fn();
vi.mock('../../api/ismp', () => ({
  resolveTicket: (...args: unknown[]) => resolveTicket(...args),
}));

const renderAt = async (path: string) => {
  const { CampusActionOfficer } = await import('./CampusActionOfficer');
  // Imported after `vi.resetModules()` so the page and this provider share the
  // same UserContext instance the page reads.
  const { RoleProvider } = await import('../../test/RoleProvider');
  return render(
    <MemoryRouter initialEntries={[path]}>
      <RoleProvider role="Campus Action Officer">
        <Routes>
          <Route path="/officer" element={<CampusActionOfficer />} />
          <Route path="/officer/tickets/:ticketId" element={<CampusActionOfficer />} />
        </Routes>
      </RoleProvider>
    </MemoryRouter>
  );
};

beforeEach(() => {
  window.localStorage.clear();
  vi.resetModules();
  resolveTicket.mockReset();
  resolveTicket.mockResolvedValue({});
});
afterEach(cleanup);

describe('Campus Action Officer queue', () => {
  it('lists only tickets for the officer campus and department', async () => {
    await renderAt('/officer');

    expect(screen.getByTestId('officer-row-INC-20261104-0014')).toBeInTheDocument();
    // Another campus, and another department on the same campus.
    expect(screen.queryByTestId('officer-row-INC-20261104-0011')).not.toBeInTheDocument();
    expect(screen.queryByTestId('officer-row-INC-20261104-0015')).not.toBeInTheDocument();
  });

  it('shows a workload-balanced resolver recommendation and its reason on the queue', async () => {
    await renderAt('/officer');

    const row = screen.getByTestId('officer-row-INC-20261104-0014');
    expect(within(row).getByText('Sharon M.')).toBeInTheDocument();
    expect(within(row).getByText('Suggested')).toBeInTheDocument();
    expect(within(row).getByText(/Lowest active workload \(0 tickets\) in .* · ICT/))
      .toBeInTheDocument();
  });

  it('lets the officer assign an unassigned ticket to themselves', async () => {
    await renderAt('/officer');

    expect(screen.getByTestId('officer-status-INC-20261104-0014')).toHaveTextContent('Pending');
    fireEvent.click(screen.getByTestId('queue-assign-INC-20261104-0014'));

    fireEvent.click(screen.getByTestId('queue-view-mine'));
    expect(screen.getByTestId('officer-row-INC-20261104-0014')).toBeInTheDocument();
    expect(screen.getByTestId('officer-row-INC-20261104-0021')).toBeInTheDocument();
    expect(screen.getByTestId('officer-status-INC-20261104-0014')).toHaveTextContent('Pending');
    expect(screen.queryByTestId('queue-assign-INC-20261104-0014')).not.toBeInTheDocument();
  });

  it('lets the officer accept a ticket already assigned to them', async () => {
    await renderAt('/officer');

    expect(screen.getByTestId('officer-status-INC-20261104-0021')).toHaveTextContent('Pending');
    fireEvent.click(screen.getByTestId('queue-accept-INC-20261104-0021'));

    expect(screen.getByTestId('officer-status-INC-20261104-0021')).toHaveTextContent('In Progress');
    expect(screen.queryByTestId('queue-accept-INC-20261104-0021')).not.toBeInTheDocument();
  });

  it('filters to tickets awaiting acceptance', async () => {
    await renderAt('/officer');

    fireEvent.click(screen.getByTestId('queue-view-unassigned'));

    expect(screen.getByTestId('officer-row-INC-20261104-0014')).toBeInTheDocument();
    expect(screen.queryByTestId('officer-row-INC-20261104-0019')).not.toBeInTheDocument();
  });

  it('filters the queue by search, status, priority, and assignee', async () => {
    await renderAt('/officer');

    fireEvent.change(screen.getByTestId('queue-filter-search'), {
      target: { value: 'printer' },
    });
    expect(screen.getByTestId('officer-row-INC-20261104-0021')).toBeInTheDocument();
    expect(screen.queryByTestId('officer-row-INC-20261104-0014')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('queue-filter-clear'));
    fireEvent.change(screen.getByTestId('queue-filter-status'), {
      target: { value: 'Pending' },
    });
    fireEvent.change(screen.getByTestId('queue-filter-priority'), {
      target: { value: 'High' },
    });
    expect(screen.getByTestId('officer-row-INC-20261104-0014')).toBeInTheDocument();
    expect(screen.queryByTestId('officer-row-INC-20261104-0021')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('queue-filter-clear'));
    fireEvent.change(screen.getByTestId('queue-filter-assignee'), {
      target: { value: 'unassigned' },
    });
    expect(screen.getByTestId('officer-row-INC-20261104-0014')).toBeInTheDocument();
    expect(screen.getByTestId('officer-row-INC-20261104-0018')).toBeInTheDocument();
    expect(screen.queryByTestId('officer-row-INC-20261104-0021')).not.toBeInTheDocument();

    fireEvent.change(screen.getByTestId('queue-filter-assignee'), {
      target: { value: 't1' },
    });
    expect(screen.getByTestId('officer-row-INC-20261103-0006')).toBeInTheDocument();
    expect(screen.getByTestId('officer-row-INC-20261104-0021')).toBeInTheDocument();
    expect(screen.queryByTestId('officer-row-INC-20261104-0014')).not.toBeInTheDocument();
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
    expect(ids[0]).toBe('INC-20261104-0021');
    expect(ids.at(-1)).toBe('INC-20261103-0006');
  });

  it('sorts relative report times chronologically', async () => {
    await renderAt('/officer');
    fireEvent.click(screen.getByTestId('queue-sort-reportedOn'));

    const ids = screen.getAllByTestId(/^officer-row-/).map((row) =>
      within(row).getByText(/^INC-/).textContent
    );
    expect(ids[0]).toBe('INC-20261103-0006');
    expect(ids.at(-1)).toBe('INC-20261104-0021');
  });
});

describe('Status controls', () => {
  it('offers Assign to me, and no status buttons, on an unassigned ticket', async () => {
    await renderAt('/officer/tickets/INC-20261104-0014');

    expect(screen.getByTestId('ticket-resolver-INC-20261104-0014')).toHaveTextContent('Sharon M.');
    expect(screen.getByTestId('ticket-resolver-INC-20261104-0014')).toHaveTextContent('Suggested');
    expect(screen.getByTestId('ticket-routing-reason-INC-20261104-0014')).toHaveTextContent(
      /Lowest active workload \(0 tickets\) in .* · ICT\./
    );
    expect(screen.getByTestId('assign-INC-20261104-0014')).toBeInTheDocument();
    expect(screen.queryByTestId('accept-INC-20261104-0014')).not.toBeInTheDocument();
    expect(screen.queryByTestId('status-INC-20261104-0014-resolved')).not.toBeInTheDocument();
  });

  it('offers Accept after the officer assigns the ticket to themselves', async () => {
    await renderAt('/officer/tickets/INC-20261104-0014');
    fireEvent.click(screen.getByTestId('assign-INC-20261104-0014'));

    expect(screen.getByTestId('ticket-status')).toHaveTextContent('Pending');
    fireEvent.click(screen.getByTestId('accept-INC-20261104-0014'));
    expect(screen.getByTestId('ticket-status')).toHaveTextContent('In Progress');
  });

  it('shows only the permitted statuses other than the current one after acceptance', async () => {
    await renderAt('/officer/tickets/INC-20261104-0021');
    fireEvent.click(screen.getByTestId('accept-INC-20261104-0021'));

    const group = screen.getByRole('group', { name: 'Set status' });
    expect(within(group).getAllByRole('button').map((b) => b.textContent?.trim())).toEqual([
      'Pending',
      'Resolved',
    ]);
  });

  it('does not let the officer change a ticket held by someone else', async () => {
    await renderAt('/officer/tickets/INC-20261104-0019');

    expect(screen.getByText('Grace K. is working on this ticket.')).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Set status' })).not.toBeInTheDocument();
  });

  it('requires a resolution explanation before resolving', async () => {
    await renderAt('/officer/tickets/INC-20261104-0021');
    fireEvent.click(screen.getByTestId('accept-INC-20261104-0021'));
    fireEvent.click(screen.getByTestId('status-INC-20261104-0021-resolved'));
    fireEvent.click(screen.getByTestId('status-submit-INC-20261104-0021'));

    expect(screen.getByRole('alert')).toHaveTextContent(/at least 10 characters/i);
    expect(screen.getByTestId('ticket-status')).toHaveTextContent('In Progress');

    fireEvent.change(screen.getByTestId('status-message-INC-20261104-0021'), {
      target: { value: 'Re-seated the network cable and rebooted the PC.' },
    });
    fireEvent.click(screen.getByTestId('status-submit-INC-20261104-0021'));

    await waitFor(() =>
      expect(screen.getByTestId('ticket-status')).toHaveTextContent(
        'Resolved – Awaiting Confirmation'
      )
    );
    expect(resolveTicket).toHaveBeenCalledWith(
      'INC-20261104-0021',
      'Re-seated the network cable and rebooted the PC.'
    );
    expect(screen.getByTestId('resolution-summary')).toHaveTextContent(
      'Re-seated the network cable and rebooted the PC.'
    );
  });

  it('shows backend validation errors and keeps the ticket unresolved', async () => {
    resolveTicket.mockRejectedValue(
      Object.assign(new Error('Request failed'), {
        isAxiosError: true,
        response: { status: 400, data: { resolution_summary: ['Explain what was done in more detail.'] } },
      })
    );
    await renderAt('/officer/tickets/INC-20261104-0021');
    fireEvent.click(screen.getByTestId('accept-INC-20261104-0021'));
    fireEvent.click(screen.getByTestId('status-INC-20261104-0021-resolved'));
    fireEvent.change(screen.getByTestId('status-message-INC-20261104-0021'), {
      target: { value: 'Replaced the faulty cable.' },
    });
    fireEvent.click(screen.getByTestId('status-submit-INC-20261104-0021'));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Explain what was done in more detail.'
    );
    expect(screen.getByTestId('ticket-status')).toHaveTextContent('In Progress');
    expect(screen.queryByTestId('resolution-summary')).not.toBeInTheDocument();
  });

  it('shows a general message when the server cannot be reached', async () => {
    resolveTicket.mockRejectedValue(
      Object.assign(new Error('Network Error'), { isAxiosError: true })
    );
    await renderAt('/officer/tickets/INC-20261104-0021');
    fireEvent.click(screen.getByTestId('accept-INC-20261104-0021'));
    fireEvent.click(screen.getByTestId('status-INC-20261104-0021-resolved'));
    fireEvent.change(screen.getByTestId('status-message-INC-20261104-0021'), {
      target: { value: 'Replaced the faulty cable.' },
    });
    fireEvent.click(screen.getByTestId('status-submit-INC-20261104-0021'));

    expect(await screen.findByRole('alert')).toHaveTextContent(/could not reach the server/i);
    expect(screen.getByTestId('ticket-status')).toHaveTextContent('In Progress');
  });

  it('resolves after a rejected attempt is corrected and logs it for the requester', async () => {
    resolveTicket
      .mockRejectedValueOnce(
        Object.assign(new Error('Request failed'), {
          isAxiosError: true,
          response: { status: 400, data: { resolution_summary: ['Too vague.'] } },
        })
      )
      .mockResolvedValueOnce({});
    await renderAt('/officer/tickets/INC-20261104-0021');
    fireEvent.click(screen.getByTestId('accept-INC-20261104-0021'));
    fireEvent.click(screen.getByTestId('status-INC-20261104-0021-resolved'));
    fireEvent.change(screen.getByTestId('status-message-INC-20261104-0021'), {
      target: { value: 'Fixed it somehow.' },
    });
    fireEvent.click(screen.getByTestId('status-submit-INC-20261104-0021'));
    expect(await screen.findByRole('alert')).toHaveTextContent('Too vague.');

    fireEvent.change(screen.getByTestId('status-message-INC-20261104-0021'), {
      target: { value: 'Replaced the jammed paper roller.' },
    });
    fireEvent.click(screen.getByTestId('status-submit-INC-20261104-0021'));

    await waitFor(() =>
      expect(screen.getByTestId('ticket-status')).toHaveTextContent(
        'Resolved – Awaiting Confirmation'
      )
    );
    expect(resolveTicket).toHaveBeenCalledTimes(2);
    expect(screen.getByTestId('resolution-summary')).toHaveTextContent(
      'Replaced the jammed paper roller.'
    );
    expect(screen.getByRole('region', { name: 'Progress updates' })).toHaveTextContent(
      'Replaced the jammed paper roller.'
    );
  });

  it('does not call the backend for statuses other than Resolved', async () => {
    await renderAt('/officer/tickets/INC-20261104-0021');
    fireEvent.click(screen.getByTestId('accept-INC-20261104-0021'));
    fireEvent.click(screen.getByTestId('status-INC-20261104-0021-pending'));
    fireEvent.click(screen.getByTestId('status-submit-INC-20261104-0021'));

    await waitFor(() => expect(screen.getByTestId('ticket-status')).toHaveTextContent('Pending'));
    expect(resolveTicket).not.toHaveBeenCalled();
  });

  it('publishes progress to the requester-visible updates', async () => {
    await renderAt('/officer/tickets/INC-20261104-0021');
    fireEvent.click(screen.getByTestId('accept-INC-20261104-0021'));

    const updates = screen.getByRole('region', { name: 'Progress updates' });
    expect(updates).toHaveTextContent('Ticket accepted');
    expect(updates).toHaveTextContent('Visible to requesters');
  });
});

describe('Work notes', () => {
  it('is labelled Internal and keeps notes out of requester-visible data', async () => {
    await renderAt('/officer/tickets/INC-20261104-0014');

    const panel = screen.getByTestId('work-notes');
    expect(within(panel).getByText('Internal')).toBeInTheDocument();
    expect(screen.getByTestId('work-note-input-INC-20261104-0014')).not.toHaveAttribute('placeholder');

    fireEvent.change(screen.getByTestId('work-note-input-INC-20261104-0014'), {
      target: { value: 'Switch port 14 flapping, replaced patch lead.' },
    });
    fireEvent.click(screen.getByTestId('work-note-submit-INC-20261104-0014'));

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
