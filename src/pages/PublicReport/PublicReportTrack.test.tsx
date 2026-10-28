import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { trackPublicReport } from '../../api/publicReport';
import { TICKET_MISMATCH_MESSAGE } from './tracking';
import PublicReport from './PublicReport';

vi.mock('../../api/publicReport', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../api/publicReport')>();
  return { ...actual, trackPublicReport: vi.fn() };
});

const TICKET = {
  ticketNumber: 'INC-20261028-0016',
  title: 'Theft at Block B',
  status: 'In Progress',
  progressMessage: 'A guard was posted at the gate.',
  department: 'Security',
  category: 'Theft',
  campus: 'Main — Kasoa',
  lastUpdated: '2026-10-04T09:00:00Z',
};

function renderPublicReport() {
  return render(
    <MemoryRouter initialEntries={['/report']}>
      <PublicReport />
    </MemoryRouter>
  );
}

/** The start screen's own "Track your report" button, not the sidebar's. */
function stageTrackButton(container: HTMLElement) {
  const stage = container.querySelector('.pr-stage') as HTMLElement;
  return within(stage).getByRole('button', { name: /Track your report/ });
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('Public report tracking', () => {
  it('opens the ticket search and shows the report that matches', async () => {
    const user = userEvent.setup();
    vi.mocked(trackPublicReport).mockResolvedValue(TICKET);
    const { container } = renderPublicReport();

    await user.click(stageTrackButton(container));

    expect(screen.queryByRole('dialog')).toBeNull();

    await user.type(screen.getByLabelText('Ticket number'), 'INC-20261028-0016');
    const search = container.querySelector('.pr-searchrow') as HTMLElement;
    await user.click(within(search).getByRole('button', { name: 'Track' }));

    expect(
      await screen.findByRole('heading', { name: 'Theft at Block B' })
    ).toBeInTheDocument();
    expect(trackPublicReport).toHaveBeenCalledWith('INC-20261028-0016');
  });

  it('shows the generic message when no report matches', async () => {
    const user = userEvent.setup();
    vi.mocked(trackPublicReport).mockResolvedValue(null);
    const { container } = renderPublicReport();

    await user.click(stageTrackButton(container));
    await user.type(screen.getByLabelText('Ticket number'), 'INC-20261028-9999');
    const search = container.querySelector('.pr-searchrow') as HTMLElement;
    await user.click(within(search).getByRole('button', { name: 'Track' }));

    expect(await screen.findByText(TICKET_MISMATCH_MESSAGE)).toBeInTheDocument();
  });

  it('opens the tracker from the sidebar as well', async () => {
    const user = userEvent.setup();
    renderPublicReport();

    await user.click(screen.getByRole('button', { name: 'Open menu' }));
    const nav = screen.getByRole('navigation', { name: 'Main' });
    await user.click(within(nav).getByRole('button', { name: 'Track your report' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(
      screen.getByRole('heading', { name: 'Track your report' })
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Ticket number')).toBeInTheDocument();
  });
});
