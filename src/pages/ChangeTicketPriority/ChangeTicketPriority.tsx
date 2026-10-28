import React, { useState } from 'react';
import { DashboardLayout } from '../../components/DashboardLayout';
import { IncidentFilterBar, useIncidentList } from '../../components/IncidentFilterBar';
import { ToastStack } from '../../components/ToastStack';
import { useToasts } from '../../hooks/useToasts';
import { INITIAL_INCIDENTS, TECHNICIANS } from '../../data/mockData';
import type { Incident, Priority } from '../../types';

const PRIORITIES: Priority[] = ['Critical', 'High', 'Medium', 'Low'];

export const ChangeTicketPriority: React.FC = () => {
  const [incidents, setIncidents] = useState<Incident[]>(INITIAL_INCIDENTS);
  const list = useIncidentList(incidents);
  const { toasts, pushToast } = useToasts();

  const applyPriority = (id: string, priority: Priority) => {
    setIncidents((current) => current.map((i) => (i.id === id ? { ...i, priority } : i)));
    pushToast(`${id} priority set to ${priority}`, 'info');
  };

  return (
    <DashboardLayout
      title="Change Ticket Priority"
      subtitle="Tier 2 Dispatcher | Priority Review"
      onSearch={(value) => value && pushToast(`Searching: ${value}`, 'info')}
      onOpenNotifications={() => pushToast('3 new escalations', 'warning')}
    >
      <div className="gh-section-head">
        <h2>Priority Review</h2>
        <span className="gh-muted">Select a level to re-rank the incident</span>
      </div>

      <div className="gh-card">
        <div className="gh-table-head">
          <h2>Open incidents</h2>
        </div>

        <IncidentFilterBar list={list} />

        <div className="gh-table-wrap">
          <table className="gh-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Title</th>
                <th>Department</th>
                <th>Priority</th>
                <th>Assignee</th>
                <th>Change priority</th>
              </tr>
            </thead>
            <tbody>
              {list.rows.map((incident) => (
                <tr key={incident.id} data-testid={`priority-row-${incident.id}`}>
                  <td className="gh-id">{incident.id}</td>
                  <td>{incident.title}</td>
                  <td className="gh-muted">{incident.department}</td>
                  <td>
                    <span className={`gh-badge ${incident.priority.toLowerCase()}`}>{incident.priority}</span>
                  </td>
                  <td>{TECHNICIANS.find((t) => t.id === incident.assigneeId)?.name ?? 'Unassigned'}</td>
                  <td>
                    <select
                      className="gh-select"
                      data-testid={`priority-select-${incident.id}`}
                      aria-label={`Change priority for ${incident.id}`}
                      value={incident.priority}
                      onChange={(event) =>
                        applyPriority(incident.id, event.currentTarget.value as Priority)
                      }
                    >
                      {PRIORITIES.map((priority) => (
                        <option key={priority} value={priority}>
                          {priority}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {list.rows.length === 0 && <p className="gh-empty">No incidents match these filters.</p>}
      </div>

      <ToastStack toasts={toasts} />
    </DashboardLayout>
  );
};

export default ChangeTicketPriority;
