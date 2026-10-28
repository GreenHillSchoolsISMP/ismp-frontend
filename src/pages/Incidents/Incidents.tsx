import React from 'react';
import { DashboardLayout } from '../../components/DashboardLayout';
import { IncidentFilterBar, useIncidentList } from '../../components/IncidentFilterBar';
import { ToastStack } from '../../components/ToastStack';
import { INITIAL_INCIDENTS, TECHNICIANS } from '../../data/mockData';
import { useToasts } from '../../hooks/useToasts';
import { assigneeName } from '../../utils/incidentFilters';
import type { SlaStatus } from '../../types';

const SLA_FILTERS: ('all' | SlaStatus)[] = ['all', 'Breached', 'At Risk', 'On Track', 'Needs Review'];

export const Incidents: React.FC = () => {
  const list = useIncidentList(INITIAL_INCIDENTS);
  const { filters, setFilters, rows } = list;
  const { toasts, pushToast } = useToasts();

  return (
    <DashboardLayout title="Incidents" subtitle="Tier 2 Dispatcher | Main Campus Operations">
      <div className="gh-section-head">
        <h2>Incident Queue</h2>
        <span className="gh-muted" data-testid="incident-count">
          {rows.length} of {INITIAL_INCIDENTS.length} incidents
        </span>
      </div>

      <div className="gh-card">
        <IncidentFilterBar
          list={list}
          onExported={(count) =>
            pushToast(`Exported ${count} incident${count === 1 ? '' : 's'}`, 'success')
          }
        />

        <div className="gh-table-head">
          <h2>Open incidents</h2>
          <div className="gh-filters">
            {SLA_FILTERS.map((option) => (
              <button
                key={option}
                type="button"
                data-testid={`incident-filter-${option.toLowerCase().replace(' ', '-')}`}
                className={`gh-filter ${filters.sla === option ? 'active' : ''}`}
                onClick={() => setFilters((current) => ({ ...current, sla: option }))}
              >
                {option === 'all' ? 'All' : option}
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
                  <td>{assigneeName(incident, TECHNICIANS)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {rows.length === 0 && <p className="gh-empty">No incidents match these filters.</p>}
      </div>
      <ToastStack toasts={toasts} />
    </DashboardLayout>
  );
};

export default Incidents;
