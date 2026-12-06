import React, { useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { DashboardLayout } from '../../components/DashboardLayout';
import { IncidentFilterBar, useIncidentList } from '../../components/IncidentFilterBar';
import { ToastStack } from '../../components/ToastStack';
import { useToasts } from '../../hooks/useToasts';
import type { Incident } from '../../types';

export const SlaEscalations: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const routeState = location.state as { incidents?: Incident[] } | null;
  const [incidents] = useState<Incident[]>(routeState?.incidents ?? []);
  const { toasts } = useToasts();

  const escalated = useMemo(() => incidents.filter((incident) => incident.escalated), [incidents]);
  const list = useIncidentList(escalated);
  const queue = list.rows;

  return (
    <DashboardLayout
      title="SLA Escalations"
      subtitle="Tickets past their SLA."
    >
      <div className="gh-section-head">
        <h2>SLA Escalation Queue</h2>
        <span className="gh-muted">{queue.length} escalated incidents</span>
      </div>

      <div className="gh-card">
        <div className="gh-table-head">
          <h2>Escalated incidents</h2>
        </div>

        <IncidentFilterBar list={list} />

        <div className="gh-table-wrap">
          <table className="gh-table">
            <thead>
              <tr>
                <th>Ticket number</th>
                <th>Description</th>
                <th>Should be solved by</th>
              </tr>
            </thead>
            <tbody>
              {queue.map((incident) => (
                <tr key={incident.id} data-testid={`escalation-row-${incident.id}`}>
                  <td className="gh-id">
                    <button
                      type="button"
                      className="gh-ticket-link"
                      onClick={() => navigate(`/incidents/${encodeURIComponent(incident.id)}`)}
                    >
                      {incident.id}
                    </button>
                  </td>
                  <td>{incident.description ?? incident.title}</td>
                  <td>{incident.resolutionTarget ?? 'SLA target not set'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {queue.length === 0 && (
          <p className="gh-empty">
            {escalated.length === 0
              ? 'There are no escalated incidents right now.'
              : 'No escalated incidents match these filters.'}
          </p>
        )}
      </div>

      <ToastStack toasts={toasts} />
    </DashboardLayout>
  );
};

export default SlaEscalations;
