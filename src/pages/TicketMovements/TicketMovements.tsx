import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { DashboardLayout } from '../../components/DashboardLayout';
import { MOVEMENT_LABEL } from '../../components/TicketMovementList';
import { useTicketMovements, type TicketMovementKind } from '../../utils/ticketMovements';

type Filter = 'all' | TicketMovementKind;

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'transfer', label: 'Transfers' },
  { value: 'reassign', label: 'Reassignments' },
];

const ticketPath = (ticketId: string) =>
  ticketId.startsWith('INC-')
    ? `/incidents/${encodeURIComponent(ticketId)}`
    : `/dashboard/tickets/${encodeURIComponent(ticketId)}`;

export const TicketMovements: React.FC = () => {
  const movements = useTicketMovements();
  const [filter, setFilter] = useState<Filter>('all');

  const rows = movements
    .filter((entry) => filter === 'all' || entry.kind === filter)
    .reverse();

  return (
    <DashboardLayout title="Ticket Movements" subtitle="Supervisor | Transfers and reassignments">
      <div className="gh-section-head">
        <h2>Ticket Movements</h2>
        <span className="gh-muted">{rows.length} recorded</span>
      </div>

      <div className="gh-card">
        <div className="gh-table-head">
          <h2>Transferred and reassigned tickets</h2>
          <label className="gh-sr-only" htmlFor="movement-filter">Filter by type</label>
          <select
            id="movement-filter"
            className="gh-select"
            data-testid="movement-filter"
            value={filter}
            onChange={(event) => setFilter(event.currentTarget.value as Filter)}
          >
            {FILTERS.map(({ value, label }) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </div>

        <div className="gh-table-wrap">
          <table className="gh-table">
            <thead>
              <tr>
                <th>Ticket</th>
                <th>Type</th>
                <th>From</th>
                <th>To</th>
                <th>Reason</th>
                <th>By</th>
                <th>When</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((entry) => (
                <tr key={entry.id} data-testid={`movement-row-${entry.ticketId}`}>
                  <td className="gh-id">
                    <Link to={ticketPath(entry.ticketId)}>{entry.ticketId}</Link>
                    <div className="gh-muted">{entry.ticketTitle}</div>
                  </td>
                  <td>{MOVEMENT_LABEL[entry.kind]}</td>
                  <td>{entry.from}</td>
                  <td>{entry.to}</td>
                  <td>{entry.reason || '—'}</td>
                  <td>{entry.movedBy}</td>
                  <td>{new Date(entry.movedAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {rows.length === 0 && (
          <p className="gh-empty">No tickets have been transferred or reassigned yet.</p>
        )}
      </div>
    </DashboardLayout>
  );
};

export default TicketMovements;
