import React, { useState } from 'react';
import { DashboardLayout } from '../../components/DashboardLayout';
import { ToastStack } from '../../components/ToastStack';
import { useToasts } from '../../hooks/useToasts';
import { INITIAL_INCIDENTS, TECHNICIANS } from '../../data/mockData';
import type { Incident } from '../../types';

export const SlaEscalations: React.FC = () => {
  const [incidents, setIncidents] = useState<Incident[]>(INITIAL_INCIDENTS);
  const { toasts, pushToast } = useToasts();

  const queue = incidents.filter((i) => i.sla === 'Breached' || i.sla === 'At Risk');

  const escalate = (id: string) => {
    setIncidents((current) => current.map((i) => (i.id === id ? { ...i, sla: 'Breached' } : i)));
    pushToast(`${id} escalated to Tier 3`, 'warning');
  };

  return (
    <DashboardLayout
      title="SLA Escalations"
      subtitle="Tier 2 Dispatcher | Breach Queue"
      onOpenNotifications={() => pushToast('3 new escalations', 'warning')}
    >
      <div className="gh-section-head">
        <h2>SLA Escalation Queue</h2>
        <span className="gh-muted">{queue.length} incidents need attention</span>
      </div>

      <div className="gh-card">
        <div className="gh-table-head">
          <h2>Breached and at-risk incidents</h2>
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
                <th>Assignee</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {queue.map((incident) => (
                <tr key={incident.id} data-testid={`escalation-row-${incident.id}`}>
                  <td className="gh-id">{incident.id}</td>
                  <td>{incident.title}</td>
                  <td className="gh-muted">{incident.department}</td>
                  <td>
                    <span className={`gh-badge ${incident.priority.toLowerCase()}`}>{incident.priority}</span>
                  </td>
                  <td>
                    <span className={`gh-sla ${incident.sla.toLowerCase().replace(' ', '-')}`}>{incident.sla}</span>
                  </td>
                  <td>{TECHNICIANS.find((t) => t.id === incident.assigneeId)?.name ?? 'Unassigned'}</td>
                  <td>
                    <button
                      type="button"
                      data-testid={`escalate-now-${incident.id}`}
                      className="gh-btn-outline"
                      disabled={incident.sla === 'Breached'}
                      onClick={() => escalate(incident.id)}
                    >
                      {incident.sla === 'Breached' ? 'Escalated' : 'Escalate to Tier 3'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {queue.length === 0 && <p className="gh-empty">No breaches right now. Great work.</p>}
      </div>

      <ToastStack toasts={toasts} />
    </DashboardLayout>
  );
};

export default SlaEscalations;
