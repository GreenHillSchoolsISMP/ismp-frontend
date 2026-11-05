import { describe, expect, it } from 'vitest';
import type { RecentTicket, Technician } from '../types';
import type { OfficerTicket } from './ticketProgress';
import { routeCampusTickets } from './ticketRouting';

const candidates: Technician[] = [
  { id: 't1', name: 'Daniel O.' },
  { id: 't2', name: 'Grace K.' },
  { id: 't3', name: 'Sharon M.' },
];

const makeTicket = (
  id: string,
  assigneeId?: string,
  status: RecentTicket['status'] = 'Pending'
): OfficerTicket => ({
  id,
  title: `Ticket ${id}`,
  description: 'Test ticket.',
  department: 'ICT',
  campus: 'Kibuli Campus',
  priority: 'Medium',
  status,
  reportedBy: 'Reporter',
  reportedOn: '1h ago',
  assigneeId,
});

describe('Campus Action Officer ticket routing', () => {
  it('recommends resolvers by lowest active workload and balances subsequent recommendations', () => {
    const tickets = [
      makeTicket('INC-001', 't1'),
      makeTicket('INC-002', 't2'),
      makeTicket('INC-003', 't1', 'Resolved'),
      makeTicket('INC-004'),
      makeTicket('INC-005'),
      makeTicket('INC-006'),
    ];

    const routes = routeCampusTickets(tickets, candidates);
    expect(routes.get('INC-001')).toMatchObject({
      resolverName: 'Daniel O.',
      state: 'Assigned',
    });
    expect(routes.get('INC-004')).toMatchObject({
      resolverName: 'Sharon M.',
      state: 'Suggested',
      reason: 'Lowest active workload (0 tickets) in Kibuli Campus · ICT.',
    });
    expect(routes.get('INC-005')).toMatchObject({
      resolverName: 'Daniel O.',
      state: 'Suggested',
      reason: 'Lowest active workload (1 ticket) in Kibuli Campus · ICT.',
    });
    expect(routes.get('INC-006')).toMatchObject({
      resolverName: 'Grace K.',
      state: 'Suggested',
      reason: 'Lowest active workload (1 ticket) in Kibuli Campus · ICT.',
    });
  });

  it('explains when there is no eligible resolver', () => {
    const routes = routeCampusTickets([makeTicket('INC-007')], []);
    expect(routes.get('INC-007')).toMatchObject({
      resolverName: 'No eligible resolver',
      state: 'Unassigned',
      reason: 'No resolver is available for Kibuli Campus · ICT.',
    });
  });
});
