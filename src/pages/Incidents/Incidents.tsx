import React, { useState } from 'react';
import { DashboardLayout } from '../../components/DashboardLayout';
import { INITIAL_INCIDENTS, TECHNICIANS } from '../../data/mockData';
import type { SlaStatus } from '../../types';

type Filter = 'All' | SlaStatus;

const FILTERS: Filter[] = ['All', 'Breached', 'At Risk', 'On Track', 'Needs Review'];

export const Incidents: React.FC = () => {
  const [filter, setFilter] = useState<Filter>('All');
  const rows = filter === 'All' ? INITIAL_INCIDENTS : INITIAL_INCIDENTS.filter((i) => i.sla === filter);

  return (
    <DashboardLayout title="Incidents" subtitle="Tier 2 Dispatcher | Main Campus Operations">
      <div className="gh-section-head">
        <h2>Incident Queue</h2>
        <span className="gh-muted">
          {rows.length} of {INITIAL_INCIDENTS.length} incidents
        </span>
      </div>

      <div className="gh-card">
        <div className="gh-table-head">
          <h2>Open incidents</h2>
          <div className="gh-filters">
            {FILTERS.map((option) => (
              <button
                key={option}
                type="button"
                data-testid={`incident-filter-${option.toLowerCase().replace(' ', '-')}`}
                className={`gh-filter ${filter === option ? 'active' : ''}`}
                onClick={() => setFilter(option)}
              >
                {option}
              </button>
            ))}
          </div>
        </div>

        <div className="gh-table-wrap">
          <table className="gh-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Title</th>
                <th>Department</th>
                <th>Priority</th>
                <th>SLA</th>
                <th>Opened</th>
                <th>Assignee</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((incident) => (
                <tr key={incident.id} data-testid={`incident-list-row-${incident.id}`}>
                  <td className="gh-id">{incident.id}</td>
                  <td>{incident.title}</td>
                  <td className="gh-muted">{incident.department}</td>
                  <td>
                    <span className={`gh-badge ${incident.priority.toLowerCase()}`}>{incident.priority}</span>
                  </td>
                  <td>
                    <span className={`gh-sla ${incident.sla.toLowerCase().replace(' ', '-')}`}>{incident.sla}</span>
                  </td>
                  <td className="gh-muted">{incident.opened}</td>
                  <td>{TECHNICIANS.find((t) => t.id === incident.assigneeId)?.name ?? 'Unassigned'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {rows.length === 0 && <p className="gh-empty">No incidents match this filter.</p>}
      </div>
    </DashboardLayout>
  );
};

export default Incidents;
