import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { IncidentDetailsPage } from './IncidentDetailsPage';
import { apiClient } from '../../api/client';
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
  );
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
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
