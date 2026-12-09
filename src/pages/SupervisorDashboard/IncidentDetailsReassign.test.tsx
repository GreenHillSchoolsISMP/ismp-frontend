import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { IncidentDetailsPage } from './IncidentDetailsPage';
import { apiClient } from '../../api/client';
import { queryClient } from '../../api/queryClient';
import { certificateSummary, staffCertificate } from '../../test/certificateFixture';
import type { Incident } from '../../types';

const incident = (overrides: Partial<Incident> = {}): Incident => ({
  id: 'INC-1',
  title: 'Projector down',
  department: 'ICT',
  campus: 'Kibuli',
  priority: 'High',
  sla: 'Breached',
  opened: '2 hours ago',
  assigneeId: '7',
  assigneeName: 'Sam Officer',
  escalated: true,
  ...overrides,
});

function show(props: { escalated: boolean; reassignEscalated: boolean; reassign?: boolean }) {
  vi.spyOn(apiClient, 'get').mockImplementation((async (url: string) => {
    if (url.includes('eligible-technicians')) {
      return {
        data: {
          technicians: [
            { technician_id: 8, name: 'Far Officer', active_ticket_count: 3, campus: 'Buwaate', department: 'Security' },
          ],
        },
      };
    }
    return { data: [] };
  }) as never);

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <IncidentDetailsPage
          incident={incident({ escalated: props.escalated })}
          comments={[]}
          comment=""
          setComment={() => undefined}
          toasts={[]}
          onBack={() => undefined}
          onRecordAction={() => true}
          onEscalate={async () => true}
          onReassign={async () => true}
          onChangePriority={async () => true}
          onReview={() => undefined}
          onTransfer={() => true}
          canReassign={props.reassign ?? false}
          canReassignEscalated={props.reassignEscalated}
        />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  queryClient.clear();
});

describe('Reassigning an escalated ticket', () => {
  it('lets an administrator pick any officer, with where they work, on an escalated ticket', async () => {
    show({ escalated: true, reassignEscalated: true });

    const picker = await screen.findByTestId('detail-assignee-INC-1');
    await waitFor(() =>
      expect(picker).toHaveTextContent('Far Officer · Buwaate / Security (3 active)')
    );
    expect(screen.getByText('Reassign to')).toBeInTheDocument();
  });

  it('offers an administrator nothing for an assigned ticket that is not escalated', () => {
    show({ escalated: false, reassignEscalated: true });
    expect(screen.queryByTestId('detail-assignee-INC-1')).not.toBeInTheDocument();
  });

  it('offers nothing when the person may not reassign escalated tickets', () => {
    show({ escalated: true, reassignEscalated: false });
    expect(screen.queryByTestId('detail-assignee-INC-1')).not.toBeInTheDocument();
  });

  it('does not show the place for a supervisor, who keeps to one campus and department', async () => {
    show({ escalated: true, reassignEscalated: false, reassign: true });

    const picker = await screen.findByTestId('detail-assignee-INC-1');
    await waitFor(() => expect(picker).toHaveTextContent('Far Officer'));
    expect(picker).not.toHaveTextContent('Buwaate');
  });
});

describe('The completion certificate on an incident', () => {
  it('sits above the actions, with one button into the sign step', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation((async (url: string) => {
      if (url === '/certificates/') {
        return {
          data: { count: 1, awaiting_my_signature: 1, results: [certificateSummary()] },
        };
      }
      if (url.startsWith('/certificates/')) {
        return {
          data: staffCertificate({
            status: 'awaiting_supervisor',
            awaiting_step: 'supervisor',
            can: {
              edit_work_done: false,
              sign_as_officer: false,
              sign_as_supervisor: true,
              sign_as_head: false,
              return_for_changes: true,
              change_public_enabled: false,
            },
          }),
        };
      }
      return { data: [] };
    }) as never);

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <IncidentDetailsPage
            incident={incident({ escalated: true })}
            comments={[]}
            comment=""
            setComment={() => undefined}
            toasts={[]}
            onBack={() => undefined}
            onRecordAction={() => true}
            onEscalate={async () => true}
            onReassign={async () => true}
            onChangePriority={async () => true}
            onReview={() => undefined}
            onTransfer={() => true}
            canReassign={false}
            canReassignEscalated={false}
          />
        </MemoryRouter>
      </QueryClientProvider>
    );

    const card = await screen.findByTestId('ticket-certificate-card');
    const actions = screen.getByRole('region', { name: 'Incident actions' });

    expect(card.compareDocumentPosition(actions)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING
    );
    expect(screen.getByTestId('ticket-certificate-status')).toHaveTextContent(
      'Waiting for your signature'
    );
    expect(screen.getByTestId('ticket-certificate-sign')).toHaveAttribute(
      'href',
      '/certificates/CC-2026-0001?sign=1'
    );
  });
});
