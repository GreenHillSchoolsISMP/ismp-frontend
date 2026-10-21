import React, { useState } from 'react';
import { Incident, Priority, Technician } from '../types';

const PRIORITIES: Priority[] = ['Critical', 'High', 'Medium', 'Low'];
const FILTERS = ['All', 'P1', 'P2', 'P3', 'P4'];
const MENU_WIDTH = 210;
const MENU_HEIGHT = 340;

const badgeClass = (priority: Priority) => `gh-badge ${priority.toLowerCase()}`;
const slaClass = (sla: string) => `gh-sla ${sla.toLowerCase().replace(' ', '-')}`;

interface MenuPosition {
  id: string;
  top: number;
  left: number;
}

interface ActiveIncidentTableProps {
  incidents: Incident[];
  technicians: Technician[];
  onView: (id: string) => void;
}

const FILTERS = ['All', 'P1', 'P2', 'P3', 'P4'];

const badge = (p: Priority) => `gh-badge ${p.toLowerCase()}`;
const sla = (s: string) => `gh-sla ${s.toLowerCase().replace(' ', '-')}`;

export const ActiveIncidentsTable: React.FC<Props> = ({
  incidents, technicians, onView,
}) => {
  const [activeFilter, setActiveFilter] = useState('All');

  return (
    <div className="gh-card">
      <div className="gh-table-head">
        <h2>Active Incidents</h2>
        <div className="gh-filters">
          {FILTERS.map((option) => (
            <button
              key={option}
              data-testid={`filter-${option}`}
              className={`gh-filter ${filter === option ? 'active' : ''}`}
              onClick={() => setFilter(option)}
            >
              {option}
            </button>
          ))}
          <button className="gh-filter">Today ▾</button>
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
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {incidents.map((inc) => (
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
                  {technicians.find((tech) => tech.id === incident.assigneeId)?.name ?? 'Unassigned'}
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

      <button data-testid="view-all-incidents" className="gh-view-all">
        View all Incidents ›
      </button>
    </div>
  );
};

export default ActiveIncidentTable;
