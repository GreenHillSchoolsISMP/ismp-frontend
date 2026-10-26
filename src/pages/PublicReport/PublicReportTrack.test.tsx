import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { lookupPublicReport } from '../../api/publicReport';
import PublicReport from './PublicReport';

vi.mock('../../api/publicReport', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../api/publicReport')>();
  return { ...actual, lookupPublicReport: vi.fn() };
});

const TICKET = {
  ticketNumber: 'INC-2026-0317',
  title: 'Theft at Block B',
  status: 'In Progress',
  times: ['2026-10-01T09:30:00Z', '2026-10-02T08:00:00Z', null, null],
  category: 'Security',
  campus: 'Main — Kasoa',
  officer: 'Ivan, ICT Technician',
  updates: [],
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
  it('asks who it is, then shows the report that matches', async () => {
    const user = userEvent.setup();
    vi.mocked(lookupPublicReport).mockResolvedValue({ found: true, ticket: TICKET });
    const { container } = renderPublicReport();

    await user.click(stageTrackButton(container));

    const dialog = screen.getByRole('dialog', { name: 'Confirm it’s you' });
    await user.type(within(dialog).getByLabelText('Full name'), 'Mary Nakimuli');
    await user.type(within(dialog).getByLabelText('Phone number'), '0772 123 456');
    await user.click(within(dialog).getByRole('button', { name: /Continue/ }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText('Searching as Mary Nakimuli')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Ticket number'), 'INC-2026-0317');
    const search = container.querySelector('.pr-searchrow') as HTMLElement;
    await user.click(within(search).getByRole('button', { name: 'Track' }));

    expect(await screen.findByText('Theft at Block B')).toBeInTheDocument();
    expect(lookupPublicReport).toHaveBeenCalledWith({
      ticketNumber: 'INC-2026-0317',
      name: 'Mary Nakimuli',
      phone: '+256772123456',
    });
  });

  it('leaves the panel waiting for confirmation when the pop-up is dismissed', async () => {
    const user = userEvent.setup();
    const { container } = renderPublicReport();

    await user.click(stageTrackButton(container));
    await user.click(screen.getByRole('button', { name: /Cancel/ }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(
      screen.getByText('Confirm it’s you first, then search for your ticket.')
    ).toBeInTheDocument();
    expect(lookupPublicReport).not.toHaveBeenCalled();
  });

  it('does not ask again once the details are confirmed', async () => {
    const user = userEvent.setup();
    const { container } = renderPublicReport();

    await user.click(stageTrackButton(container));
    const dialog = screen.getByRole('dialog', { name: 'Confirm it’s you' });
    await user.click(within(dialog).getByRole('radio', { name: /I stayed anonymous/ }));
    await user.type(within(dialog).getByLabelText('Tracking code'), 'K7P2QX');
    await user.click(within(dialog).getByRole('button', { name: /Continue/ }));

    await user.click(screen.getByRole('button', { name: /Home/ }));
    await user.click(stageTrackButton(container));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(
      screen.getByText('Anonymous report, tracking code K7P2QX')
    ).toBeInTheDocument();
  });

  it('opens the tracker from the sidebar as well', async () => {
    const user = userEvent.setup();
    renderPublicReport();

    await user.click(screen.getByRole('button', { name: 'Open menu' }));
    const nav = screen.getByRole('navigation', { name: 'Main' });
    await user.click(within(nav).getByRole('button', { name: 'Track your report' }));

    expect(
      screen.getByRole('dialog', { name: 'Confirm it’s you' })
    ).toBeInTheDocument();
  });
});
