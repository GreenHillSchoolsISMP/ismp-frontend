import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FALLBACK_CAMPUSES } from '../data/fallback';
import { RECENT_TICKETS, TECHNICIANS } from '../data/mockData';
import { ChangeTicketPriority } from '../pages/ChangeTicketPriority/ChangeTicketPriority';
import { SlaEscalations } from '../pages/SlaEscalations/SlaEscalations';
import { SupervisorDashboard } from '../pages/SupervisorDashboard/supervisorDashboard';
import {
  DEFAULT_TICKET_FILTERS,
  TICKET_EXPORT_HEADERS,
  filterTickets,
  ticketFilterStore,
  ticketsToCsv,
  type TicketFilters,
} from '../utils/ticketFilters';

const [KIBULI, , BUWAATE] = FALLBACK_CAMPUSES.map((campus) => campus.name);

const run = (changes: Partial<TicketFilters>) =>
  filterTickets(RECENT_TICKETS, { ...DEFAULT_TICKET_FILTERS, ...changes }, TECHNICIANS).map((t) => t.id);

describe('filterTickets', () => {
  it('searches id, title, reporter and campus', () => {
    expect(run({ search: 'inc-1021' })).toEqual(['INC-1021']);
    expect(run({ search: 'kariuki' })).toEqual(['INC-1020']);
    expect(run({ search: 'power failure' })).toEqual(['INC-1023']);
    expect(run({ search: BUWAATE.toLowerCase() })).toEqual(['INC-1023']);
  });

  it('filters by status, priority and campus together', () => {
    expect(run({ status: 'Resolved' })).toEqual(['INC-1022', 'INC-1023']);
    expect(run({ status: 'Resolved', priority: 'Critical' })).toEqual(['INC-1023']);
    expect(run({ campus: KIBULI })).toEqual(['INC-1019', 'INC-1020', 'INC-1022']);
    expect(run({ assignee: 'unassigned' })).toHaveLength(RECENT_TICKETS.length);
    expect(run({ escalatedOnly: true })).toEqual([]);
  });

  it('exports a header and one exact line per ticket', () => {
    const rows = filterTickets(RECENT_TICKETS, { ...DEFAULT_TICKET_FILTERS, search: 'kariuki' }, TECHNICIANS);
    const lines = ticketsToCsv(rows, TECHNICIANS).split('\r\n');
    expect(lines[0]).toBe(TICKET_EXPORT_HEADERS.join(','));
    expect(lines).toHaveLength(2);
    expect(lines[1].split(',').slice(0, 1)).toEqual(['INC-1020']);
    expect(lines[1]).toContain(`,ICT,${KIBULI},High,Pending,Mr. Kariuki,3h ago,Unassigned,No`);
  });

  it('keeps ticket saved filters apart from incident ones', () => {
    window.localStorage.clear();
    ticketFilterStore.save([], 'Resolved', { ...DEFAULT_TICKET_FILTERS, status: 'Resolved' });
    expect(ticketFilterStore.load()[0].filters.status).toBe('Resolved');
    expect(window.localStorage.getItem('ismp.saved-incident-filters')).toBeNull();
  });
});

describe('filters on every list', () => {
  let clicked: string[];
  let blobs: Blob[];

  beforeEach(() => {
    window.localStorage.clear();
    clicked = [];
    blobs = [];
    URL.createObjectURL = vi.fn((blob: Blob) => {
      blobs.push(blob);
      return 'blob:mock';
    });
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      clicked.push(this.download);
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  const type = (testId: string, value: string) =>
    fireEvent.change(screen.getByTestId(testId), { target: { value } });

  const readBlob = (blob: Blob) =>
    new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.readAsText(blob);
    });

  it('filters the dashboard incidents and recent tickets on their own', () => {
    render(
      <MemoryRouter>
        <SupervisorDashboard />
      </MemoryRouter>,
    );

    type('incident-search', 'projector');
    expect(screen.getByTestId('active-incident-count')).toHaveTextContent('2 of 5');
    expect(screen.getByTestId('incident-row-INC-1024')).toBeInTheDocument();
    expect(screen.queryByTestId('incident-row-INC-1025')).not.toBeInTheDocument();
    // The tickets table is untouched by the incident search.
    expect(screen.getByTestId('recent-ticket-count')).toHaveTextContent('5 of 5');

    type('ticket-search', 'kariuki');
    expect(screen.getByTestId('recent-ticket-count')).toHaveTextContent('1 of 5');
    expect(screen.getByTestId('recent-row-INC-1020')).toBeInTheDocument();
    expect(screen.queryByTestId('recent-row-INC-1019')).not.toBeInTheDocument();

    type('ticket-filter-status', 'Resolved');
    expect(screen.getByText('No tickets match these filters.')).toBeInTheDocument();
  });

  it('exports the filtered recent tickets only', async () => {
    render(
      <MemoryRouter>
        <SupervisorDashboard />
      </MemoryRouter>,
    );

    type('ticket-filter-status', 'Resolved');
    fireEvent.click(screen.getByTestId('ticket-export'));

    expect(clicked[0]).toMatch(/^tickets-\d{4}-\d{2}-\d{2}\.csv$/);
    const lines = (await readBlob(blobs[0])).replace('﻿', '').split('\r\n');
    expect(lines.slice(1).map((line) => line.split(',')[0])).toEqual(['INC-1022', 'INC-1023']);
  });

  it('filters the SLA escalation queue and tells empty from filtered', () => {
    render(
      <MemoryRouter>
        <SlaEscalations />
      </MemoryRouter>,
    );

    expect(screen.getByTestId('escalation-row-INC-1025')).toBeInTheDocument();
    type('incident-search', 'zebra');
    expect(screen.getByText('No escalated incidents match these filters.')).toBeInTheDocument();
  });

  it('filters the change-priority table', () => {
    render(
      <MemoryRouter>
        <ChangeTicketPriority />
      </MemoryRouter>,
    );

    type('incident-search', 'projector');
    expect(screen.getByTestId('priority-row-INC-1024')).toBeInTheDocument();
    expect(screen.getByTestId('priority-row-INC-1027')).toBeInTheDocument();
    expect(screen.queryByTestId('priority-row-INC-1025')).not.toBeInTheDocument();
  });
});
