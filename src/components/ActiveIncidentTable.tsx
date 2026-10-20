import React, { useEffect, useState } from 'react';
import type { Incident, Priority, Technician } from '../types';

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
  onReassign: (id: string, technicianId: string) => void;
  onChangePriority: (id: string, priority: Priority) => void;
  onApproveExpenditure: (id: string) => void;
  onEscalate: (id: string) => void;
  onView: (id: string) => void;
}

export const ActiveIncidentTable: React.FC<ActiveIncidentTableProps> = ({
  incidents,
  technicians,
  onReassign,
  onChangePriority,
  onApproveExpenditure,
  onEscalate,
  onView,
}) => {
  const [openMenu, setOpenMenu] = useState<MenuPosition | null>(null);
  const [menuView, setMenuView] = useState<'main' | 'reassign'>('main');
  const [filter, setFilter] = useState('All');

  const toggleMenu = (id: string, trigger: HTMLElement) => {
    if (openMenu?.id === id) {
      setOpenMenu(null);
      return;
    }
    const rect = trigger.getBoundingClientRect();
    const left = Math.max(8, Math.min(rect.right - MENU_WIDTH, window.innerWidth - MENU_WIDTH - 8));
    const top =
      window.innerHeight - rect.bottom < MENU_HEIGHT + 12
        ? Math.max(8, Math.min(rect.top - MENU_HEIGHT - 6, window.innerHeight - MENU_HEIGHT - 8))
        : rect.bottom + 6;
    setMenuView('main');
    setOpenMenu({ id, top, left });
  };

  const closeMenu = () => {
    setOpenMenu(null);
    setMenuView('main');
  };

  useEffect(() => {
    if (!openMenu) return;
    const handleScroll = () => setOpenMenu(null);
    const handleClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target?.closest('.gh-menu') && !target?.closest('.gh-dots')) setOpenMenu(null);
    };
    window.addEventListener('scroll', handleScroll, true);
    window.addEventListener('resize', handleScroll);
    document.addEventListener('mousedown', handleClick);
    return () => {
      window.removeEventListener('scroll', handleScroll, true);
      window.removeEventListener('resize', handleScroll);
      document.removeEventListener('mousedown', handleClick);
    };
  }, [openMenu]);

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
            {incidents.map((incident) => (
              <tr key={incident.id} data-testid={`incident-row-${incident.id}`}>
                <td className="gh-id">{incident.id}</td>
                <td>{incident.title}</td>
                <td className="gh-muted">{incident.department}</td>
                <td>
                  <span data-testid={`priority-${incident.id}`} className={badgeClass(incident.priority)}>
                    {incident.priority}
                  </span>
                </td>
                <td>
                  <span data-testid={`sla-${incident.id}`} className={slaClass(incident.sla)}>
                    {incident.sla}
                  </span>
                </td>
                <td className="gh-muted">{incident.opened}</td>
                <td className="gh-assignee">
                  {technicians.find((tech) => tech.id === incident.assigneeId)?.name ?? 'Unassigned'}
                </td>
                <td className="gh-row-actions">
                  <button
                    data-testid={`actions-${incident.id}`}
                    className="gh-dots"
                    aria-label={`Actions for ${incident.id}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      toggleMenu(incident.id, event.currentTarget);
                    }}
                  >
                    ⋯
                  </button>

                  {openMenu?.id === incident.id && (
                    <div
                      data-testid={`menu-${incident.id}`}
                      className="gh-menu"
                      style={{ position: 'fixed', top: openMenu.top, left: openMenu.left, right: 'auto' }}
                      onClick={(event) => event.stopPropagation()}
                    >
                      {menuView === 'main' ? (
                        <>
                          <div className="gh-menu-label">Incident actions</div>
                          <button
                            data-testid={`reassign-${incident.id}`}
                            className="gh-menu-item"
                            onClick={() => setMenuView('reassign')}
                          >
                            👤 Reassign
                          </button>
                          <button
                            data-testid={`escalate-ticket-${incident.id}`}
                            className="gh-menu-item danger"
                            onClick={() => {
                              onEscalate(incident.id);
                              closeMenu();
                            }}
                          >
                            🚨 Escalate
                          </button>
                          <button
                            data-testid={`view-incident-${incident.id}`}
                            className="gh-menu-item"
                            onClick={() => {
                              onView(incident.id);
                              closeMenu();
                            }}
                          >
                            👁 View
                          </button>
                          <div className="gh-menu-divider" />
                          <div className="gh-menu-label">Change priority</div>
                          {PRIORITIES.map((priority) => (
                            <button
                              key={priority}
                              data-testid={`change-priority-${incident.id}-${priority}`}
                              className="gh-menu-item"
                              onClick={() => {
                                onChangePriority(incident.id, priority);
                                closeMenu();
                              }}
                            >
                              Set {priority}
                            </button>
                          ))}
                          <div className="gh-menu-divider" />
                          <button
                            data-testid={`approve-expenditure-${incident.id}`}
                            className="gh-menu-item"
                            onClick={() => {
                              onApproveExpenditure(incident.id);
                              closeMenu();
                            }}
                          >
                            💰 Approve Expenditure
                          </button>
                        </>
                      ) : (
                        <>
                          <button className="gh-menu-item gh-menu-back" onClick={() => setMenuView('main')}>
                            ‹ Back
                          </button>
                          <div className="gh-menu-label">Reassign to</div>
                          {technicians.map((tech) => (
                            <button
                              key={tech.id}
                              data-testid={`reassign-${incident.id}-${tech.id}`}
                              className={`gh-menu-item ${incident.assigneeId === tech.id ? 'selected' : ''}`}
                              onClick={() => {
                                onReassign(incident.id, tech.id);
                                closeMenu();
                              }}
                            >
                              {tech.name}
                              {incident.assigneeId === tech.id && <span className="gh-menu-check">✓</span>}
                            </button>
                          ))}
                        </>
                      )}
                    </div>
                  )}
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
