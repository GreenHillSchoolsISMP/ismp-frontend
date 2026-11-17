import React from 'react';
import { Incident, Priority, Technician } from '../types';
import { IncidentFilterBar, useIncidentList } from './IncidentFilterBar';

interface Props {
  incidents: Incident[];
  technicians: Technician[];
  onView: (id: string) => void;
  onViewAll?: () => void;
  total?: number;
}

export const ACTIVE_INCIDENTS_PREVIEW_LIMIT = 5;

const badge = (p: Priority) => `gh-badge ${p.toLowerCase()}`;
const sla = (s: string) => `gh-sla ${s.toLowerCase().replace(' ', '-')}`;

export const ActiveIncidentsTable: React.FC<Props> = ({
  incidents, technicians, onView, onViewAll,total
}) => {
  const list = useIncidentList(incidents, technicians);
  const visibleIncidents = list.rows.slice(0, ACTIVE_INCIDENTS_PREVIEW_LIMIT);
  const totalIncidents = total ?? incidents.length;

  return (
    <div className="gh-card gh-active-incidents-card">
      <div className="gh-table-head">
        <h2>Active Incidents</h2>
        <span
          className="gh-active-incident-count"
          data-testid="active-incident-count"
          aria-label={`${totalIncidents} active incident${totalIncidents === 1 ? '' : 's'}`}
        >
          {totalIncidents}
        </span>
      </div>

      <IncidentFilterBar list={list} />

      <div className="gh-table-wrap">
        <table className="gh-table">
          <thead>
            <tr>
              <th>ID</th><th>Title</th><th>Department</th><th>Priority</th>
              <th>SLA</th><th>Opened</th><th>Assignee</th><th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {visibleIncidents.map((inc) => (
              <tr key={inc.id} data-testid={`incident-row-${inc.id}`}>
                <td className="gh-id">
                  <button
                    type="button"
                    className="gh-ticket-link"
                    data-testid={`view-incident-id-${inc.id}`}
                    onClick={() => onView(inc.id)}
                  >
                    {inc.id}
                  </button>
                </td>
                <td>
                  <button
                    type="button"
                    className="gh-ticket-link gh-ticket-link-title"
                    data-testid={`view-incident-title-${inc.id}`}
                    onClick={() => onView(inc.id)}
                  >
                    {inc.title}
                  </button>
                </td>
                <td className="gh-muted">{inc.department}</td>
                <td><span data-testid={`priority-${inc.id}`} className={badge(inc.priority)}>{inc.priority}</span></td>
                <td><span data-testid={`sla-${inc.id}`} className={sla(inc.sla)}>{inc.sla}</span></td>
                <td className="gh-muted">{inc.opened}</td>
                <td className="gh-assignee">
                  {technicians.find((t) => t.id === inc.assigneeId)?.name ?? 'Unassigned'}
                </td>
                <td className="gh-row-actions">
                  <button
                    type="button"
                    data-testid={`actions-${inc.id}`}
                    className="gh-btn-outline"
                    aria-label={`Open actions for ${inc.id}`}
                    onClick={() => onView(inc.id)}
                  >
                    Open
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {list.rows.length === 0 && <p className="gh-empty">No incidents match these filters.</p>}

      <button data-testid="view-all-incidents" className="gh-view-all" onClick={onViewAll}>
        View all Incidents ›
      </button>
    </div>
  );
};