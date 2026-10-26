import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { PublicReportTicket } from '../../../api/publicReport';
import { TrackResultCard } from './TrackResultCard';

const TICKET: PublicReportTicket = {
  ticketNumber: 'INC-2026-0317',
  title: 'Theft at Block B',
  status: 'In Progress',
  times: ['2026-10-01T09:30:00Z', '2026-10-02T08:00:00Z', null, null],
  category: 'Security',
  campus: 'Main — Kasoa',
  officer: 'Ivan, ICT Technician',
  updates: [
    { at: '2026-10-04T09:00:00Z', message: 'A guard was posted.' },
    { at: '2026-10-02T08:00:00Z', message: 'Work has started.' },
  ],
};

afterEach(cleanup);

describe('TrackResultCard', () => {
  it('heads the card with the ticket, its title and the status', () => {
    const { container } = render(<TrackResultCard ticket={TICKET} />);

    expect(screen.getByText('INC-2026-0317')).toBeInTheDocument();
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
    expect(steps).toEqual([
      expect.stringContaining('Reported'),
      expect.stringContaining('In progress'),
      expect.stringContaining('On hold'),
      expect.stringContaining('Resolved'),
    ]);
    expect(container.querySelectorAll('.pr-st-done')).toHaveLength(1);
    expect(container.querySelectorAll('.pr-st-now')).toHaveLength(1);
    expect(container.querySelectorAll('.pr-st-wait')).toHaveLength(2);
  });

  it('dates the steps that have been reached', () => {
    const { container } = render(<TrackResultCard ticket={TICKET} />);

    const dates = container.querySelectorAll('.pr-st time');
    expect(dates).toHaveLength(2);
    expect(dates[0]).toHaveAttribute('dateTime', '2026-10-01T09:30:00Z');
    expect(dates[1]).toHaveAttribute('dateTime', '2026-10-02T08:00:00Z');
  });

  it('summarises the category, campus, date and officer', () => {
    const { container } = render(<TrackResultCard ticket={TICKET} />);

    const facts = [...container.querySelectorAll('.pr-kv div')].map((cell) =>
      cell.textContent
    );
    expect(facts[0]).toBe('CategorySecurity');
    expect(facts[1]).toBe('CampusMain — Kasoa');
    expect(facts[2]).toMatch(/^Reported/);
    expect(facts[3]).toBe('Handled byIvan, ICT Technician');
  });

  it('says when nobody has picked the report up yet', () => {
    render(
      <TrackResultCard
        ticket={{ ...TICKET, officer: null, campus: '', category: '' }}
      />
    );

    expect(screen.getByText('Not yet assigned')).toBeInTheDocument();
    expect(screen.getAllByText('—')).toHaveLength(2);
  });

  it('lists the public updates newest first', () => {
    const { container } = render(<TrackResultCard ticket={TICKET} />);

    const updates = [...container.querySelectorAll('.pr-updates li')];
    expect(updates.map((item) => item.firstChild?.textContent)).toEqual([
      'A guard was posted.',
      'Work has started.',
    ]);
  });

  it('says so when there is nothing public to show yet', () => {
    render(<TrackResultCard ticket={{ ...TICKET, updates: [] }} />);

    expect(screen.getByText('No public updates yet.')).toBeInTheDocument();
  });

  it('shows a report waiting on somebody as on hold', () => {
    const { container } = render(
      <TrackResultCard ticket={{ ...TICKET, status: 'Awaiting Info' }} />
    );

    expect(container.querySelector('.pr-badge-s')).toHaveTextContent('On hold');
    expect(container.querySelector('.pr-badge-s')).toHaveClass('pr-badge-hold');
    expect(container.querySelectorAll('.pr-st-now')).toHaveLength(1);
  });

  it('shows a resolved report with the last step reached', () => {
    const { container } = render(
      <TrackResultCard ticket={{ ...TICKET, status: 'Resolved' }} />
    );

    expect(container.querySelector('.pr-badge-s')).toHaveClass('pr-badge-done');
    expect(container.querySelectorAll('.pr-st-done')).toHaveLength(4);
    expect(container.querySelectorAll('.pr-st-now')).toHaveLength(0);
  });

  it('never shows a phone number or an email address', () => {
    const { container } = render(<TrackResultCard ticket={TICKET} />);

    expect(container.textContent).not.toMatch(/\+256|@example\.com/);
  });
});
