import React from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  fetchMetricTickets,
  type MetricKey,
  type WorkloadFilters,
} from '../../api/teamWorkload';
import { TicketRow } from './TicketRow';
import type { KindView } from './workloadFormat';

interface MetricTicketsListProps {
  metric: MetricKey;
  title: string;
  view: KindView;
  filters: WorkloadFilters;
  onOpenOfficer: (officerId: number) => void;
}

const KIND_FOR_VIEW = { all: 'all', incidents: 'incident', service_requests: 'service' } as const;

/** The tickets behind the summary card that is selected. */
export const MetricTicketsList: React.FC<MetricTicketsListProps> = ({
  metric,
  title,
  view,
  filters,
  onOpenOfficer,
}) => {
  const kind = KIND_FOR_VIEW[view];
  const query = useQuery({
    queryKey: ['team-workload-metric', metric, kind, filters],
    queryFn: ({ signal }) => fetchMetricTickets(metric, kind, filters, signal),
  });
  const data = query.data;

  return (
    <section className="tw-behind" aria-label={`Tickets: ${title}`}>
      <h2 className="tw-behind__title">{title}</h2>
      {query.isLoading ? (
        <p className="tw-muted" role="status">
          Loading tickets…
        </p>
      ) : query.isError || !data ? (
        <p className="tw-error" role="alert">
          We couldn&apos;t load these tickets.{' '}
          <button type="button" className="tw-link-btn" onClick={() => query.refetch()}>
            Try again
          </button>
        </p>
      ) : data.results.length === 0 ? (
        <p className="tw-muted">No tickets here.</p>
      ) : (
        <>
          <p className="tw-sheet__count">
            {data.truncated
              ? `Showing the first ${data.results.length} of ${data.counts.total} tickets`
              : `${data.counts.total} ${data.counts.total === 1 ? 'ticket' : 'tickets'}`}
          </p>
          <ul className="tw-tickets">
            {data.results.map((ticket) => (
              <TicketRow
                key={`${ticket.kind}-${ticket.ticket_number}`}
                ticket={ticket}
                onOpenOfficer={onOpenOfficer}
              />
            ))}
          </ul>
        </>
      )}
    </section>
  );
};

export default MetricTicketsList;
