import React from 'react';
import { DashboardLayout } from '../../components/DashboardLayout';
import { INITIAL_INCIDENTS, TECHNICIANS } from '../../data/mockData';

export const Team: React.FC = () => (
  <DashboardLayout title="Team" subtitle="Tier 2 Dispatcher | Technician Workload">
    <div className="gh-section-head">
      <h2>Field Technicians</h2>
      <span className="gh-muted">{TECHNICIANS.length} technicians on shift</span>
    </div>

    <div className="gh-card-grid">
      {TECHNICIANS.map((technician) => {
        const assigned = INITIAL_INCIDENTS.filter((incident) => incident.assigneeId === technician.id);
        return (
          <div key={technician.id} className="gh-card gh-person" data-testid={`team-card-${technician.id}`}>
            <div className="gh-person-head">
              <div className="gh-avatar">{technician.name.slice(0, 2).toUpperCase()}</div>
              <div>
                <p className="gh-person-name">{technician.name}</p>
                <p className="gh-person-meta">
                  {assigned.length} open {assigned.length === 1 ? 'incident' : 'incidents'}
                </p>
              </div>
            </div>

            {assigned.length > 0 ? (
              <ul className="gh-person-list">
                {assigned.map((incident) => (
                  <li key={incident.id}>
                    <span className="gh-id">{incident.id}</span>
                    <span className="gh-person-task">{incident.title}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="gh-empty">No assigned incidents</p>
            )}
          </div>
        );
      })}
    </div>
  </DashboardLayout>
);

export default Team;
