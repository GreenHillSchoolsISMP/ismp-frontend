import type { Technician } from '../types';
import type { OfficerTicket } from './ticketProgress';

export interface TicketRoutingSummary {
  resolverId?: string;
  resolverName: string;
  state: 'Assigned' | 'Suggested' | 'Unassigned';
  reason: string;
}

/**
 * Keeps existing assignments and recommends the next ticket to the eligible
 * resolver with the lightest active workload in the already-scoped queue.
 */
export function routeCampusTickets(
  tickets: OfficerTicket[],
  eligibleResolvers: Technician[]
): Map<string, TicketRoutingSummary> {
  const workload = new Map(eligibleResolvers.map((resolver) => [resolver.id, 0]));
  for (const ticket of tickets) {
    if (ticket.status !== 'Resolved' && ticket.assigneeId && workload.has(ticket.assigneeId)) {
      workload.set(ticket.assigneeId, (workload.get(ticket.assigneeId) ?? 0) + 1);
    }
  }

  const routes = new Map<string, TicketRoutingSummary>();
  const unassigned = tickets
    .filter((ticket) => !ticket.assigneeId && ticket.status !== 'Resolved')
    .sort((a, b) => a.id.localeCompare(b.id));

  for (const ticket of tickets) {
    if (ticket.assigneeId) {
      const resolver = eligibleResolvers.find((item) => item.id === ticket.assigneeId);
      routes.set(ticket.id, {
        resolverId: ticket.assigneeId,
        resolverName: resolver?.name ?? 'Assigned resolver',
        state: 'Assigned',
        reason:
          ticket.routingReason ??
          `Existing assignment in the ${ticket.campus} · ${ticket.department} queue.`,
      });
    } else if (ticket.status === 'Resolved') {
      routes.set(ticket.id, {
        resolverName: 'None',
        state: 'Unassigned',
        reason: 'Resolved tickets do not need an active resolver.',
      });
    }
  }

  for (const ticket of unassigned) {
    const resolver = eligibleResolvers
      .filter((item) => workload.has(item.id))
      .sort(
        (a, b) =>
          (workload.get(a.id) ?? 0) - (workload.get(b.id) ?? 0) ||
          a.id.localeCompare(b.id)
      )[0];

    if (!resolver) {
      routes.set(ticket.id, {
        resolverName: 'No eligible resolver',
        state: 'Unassigned',
        reason: `No resolver is available for ${ticket.campus} · ${ticket.department}.`,
      });
      continue;
    }

    const activeWorkload = workload.get(resolver.id) ?? 0;
    routes.set(ticket.id, {
      resolverId: resolver.id,
      resolverName: resolver.name,
      state: 'Suggested',
      reason:
        `Lowest active workload (${activeWorkload} ${activeWorkload === 1 ? 'ticket' : 'tickets'}) ` +
        `in ${ticket.campus} · ${ticket.department}.`,
    });
    workload.set(resolver.id, activeWorkload + 1);
  }

  return routes;
}
