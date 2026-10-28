import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { PublicReportTicket } from '../../../api/publicReport';
import { TrackResultCard } from './TrackResultCard';

const TICKET: PublicReportTicket = {
  ticketNumber: 'INC-20261028-0016',
  title: 'Theft at Block B',
  status: 'In Progress',
  progressMessage: 'A guard was posted at the gate.',
  department: 'Security',
  category: 'Theft',
  campus: 'Main — Kasoa',
  lastUpdated: '2026-10-04T09:00:00Z',
};

afterEach(cleanup);

describe('TrackResultCard', () => {
  it('heads the card with the ticket, its title and the status', () => {
    const { container } = render(<TrackResultCard ticket={TICKET} />);

    expect(screen.getByText('INC-20261028-0016')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Theft at Block B' })
    ).toBeInTheDocument();
    expect(container.querySelector('.pr-badge-s')).toHaveTextContent(
      'In progress'
    );
    expect(container.querySelector('.pr-badge-s')).toHaveClass('pr-badge-prog');
  });

  it('shows the four steps and marks how far the report has got', () => {
    const { container } = render(<TrackResultCard ticket={TICKET} />);

    const steps = [...container.querySelectorAll('.pr-st')].map((step) =>
      step.textContent?.replace(/\s+/g, ' ').trim()
    );
    expect(steps).toEqual(['Reported', 'In progress', 'On hold', 'Resolved']);
    expect(container.querySelectorAll('.pr-st-done')).toHaveLength(1);
    expect(container.querySelectorAll('.pr-st-now')).toHaveLength(1);
    expect(container.querySelectorAll('.pr-st-wait')).toHaveLength(2);
  });

  it('leaves the steps undated, because the API sends no step dates', () => {
    const { container } = render(<TrackResultCard ticket={TICKET} />);

    expect(container.querySelectorAll('.pr-st time')).toHaveLength(0);
    expect(container.querySelector('.pr-st small')).toBeNull();
  });

  it('shows the latest line from the team as the update', () => {
    render(<TrackResultCard ticket={TICKET} />);

    expect(
      screen.getByRole('heading', { name: 'Latest update' })
    ).toBeInTheDocument();
    expect(
      screen.getByText('A guard was posted at the gate.')
    ).toBeInTheDocument();
  });

  it('says so when the team left no line to show', () => {
    render(<TrackResultCard ticket={{ ...TICKET, progressMessage: '' }} />);

    expect(screen.getByText('No public updates yet.')).toBeInTheDocument();
  });

  it('summarises the department, category, campus and last update', () => {
    const { container } = render(<TrackResultCard ticket={TICKET} />);

    const facts = [...container.querySelectorAll('.pr-kv div')].map(
      (cell) => cell.textContent
    );
    expect(facts).toEqual([
      'DepartmentSecurity',
      'CategoryTheft',
      'CampusMain — Kasoa',
      expect.stringMatching(/^Last updated\d/),
    ]);
  });

  it('leaves a blank department, category, campus or date blank', () => {
    render(
      <TrackResultCard
        ticket={{
          ...TICKET,
          department: null,
          category: '',
          campus: '',
          lastUpdated: '',
        }}
      />
    );

    expect(screen.getAllByText('—')).toHaveLength(4);
  });

  it('shows a report waiting on somebody as on hold', () => {
    const { container } = render(
      <TrackResultCard ticket={{ ...TICKET, status: 'Awaiting Info' }} />
    );

    expect(container.querySelector('.pr-badge-s')).toHaveTextContent('On hold');
    expect(container.querySelector('.pr-badge-s')).toHaveClass('pr-badge-hold');
    expect(container.querySelectorAll('.pr-st-now')).toHaveLength(1);
  });

  it('shows a report waiting for parts as on hold as well', () => {
    const { container } = render(
      <TrackResultCard ticket={{ ...TICKET, status: 'Pending Parts' }} />
    );

    expect(container.querySelector('.pr-badge-s')).toHaveTextContent('On hold');
  });

  it('shows a resolved report with the last step reached', () => {
    const { container } = render(
      <TrackResultCard ticket={{ ...TICKET, status: 'Resolved' }} />
    );

    expect(container.querySelector('.pr-badge-s')).toHaveClass('pr-badge-done');
    expect(container.querySelectorAll('.pr-st-done')).toHaveLength(4);
    expect(container.querySelectorAll('.pr-st-now')).toHaveLength(0);
  });

  it('never shows the priority, the SLA or who is handling it', () => {
    const staffOnly = {
      ...TICKET,
      priority: 'P2',
      sla: '4-8 hours',
      officer: 'Ivan, ICT Technician',
      updates: [{ at: '2026-10-04T09:00:00Z', message: 'A guard was posted.' }],
    } as PublicReportTicket;

    const { container } = render(<TrackResultCard ticket={staffOnly} />);

    expect(container.textContent).not.toMatch(/P2|4-8 hours|Ivan|Handled by/);
    expect(container.querySelector('.pr-updates')).toBeNull();
  });
});
