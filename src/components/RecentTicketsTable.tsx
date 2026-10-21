import React, { useEffect, useState } from 'react';
import type { Priority, RecentTicket, Technician } from '../types';

const PRIORITIES: Priority[] = ['Critical', 'High', 'Medium', 'Low'];
const MENU_WIDTH = 220;
const MENU_HEIGHT = 260;

const badgeClass = (priority: Priority) => `gh-badge ${priority.toLowerCase()}`;
const statusClass = (status: string) => `gh-status ${status.toLowerCase().replace(' ', '')}`;

interface MenuPosition {
  id: string;
  top: number;
  left: number;
}

interface RecentTicketsTableProps {
  tickets: RecentTicket[];
  technicians: Technician[];
  onAssign: (id: string, technicianId: string) => void;
  onView: (id: string) => void;
  onEscalate: (id: string) => void;
  onChangePriority: (id: string, priority: Priority) => void;
}

export const RecentTicketsTable: React.FC<RecentTicketsTableProps> = ({
  tickets,
  technicians,
  onAssign,
  onView,
  onEscalate,
  onChangePriority,
}) => {
  const [openMenu, setOpenMenu] = useState<MenuPosition | null>(null);
  const [menuView, setMenuView] = useState<'main' | 'assign' | 'priority'>('main');

  const toggleMenu = (id: string, trigger: HTMLElement) => {
    if (openMenu?.id === id) {
      setOpenMenu(null);
      return;
    }
    const rect = trigger.getBoundingClientRect();
    const left = Math.max(8, Math.min(rect.right - MENU_WIDTH, window.innerWidth - MENU_WIDTH - 8));
    const top =
      window.innerHeight - rect.bottom < MENU_HEIGHT + 12
        ? Math.max(8, rect.top - MENU_HEIGHT - 6)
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
        <h2 style={{ textTransform: 'uppercase', fontSize: 11, color: '#6B7280' }}>Recent Tickets</h2>
        <div className="gh-filters">
          {['All', 'P1', 'P2', 'P3', 'P4'].map((option) => (
            <button key={option} className="gh-filter">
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
              <th>Campus</th>
              <th>Priority</th>
              <th>Status</th>
              <th>Reported By</th>
              <th>Reported On</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {tickets.map((ticket) => (
              <tr key={ticket.id} data-testid={`recent-row-${ticket.id}`}>
                <td className="gh-id">{ticket.id}</td>
                <td>{ticket.title}</td>
                <td className="gh-muted">{ticket.department}</td>
                <td className="gh-muted">{ticket.campus}</td>
                <td>
                  <span data-testid={`recent-priority-${ticket.id}`} className={badgeClass(ticket.priority)}>
                    {ticket.priority}
                  </span>
                </td>
                <td>
                  <span data-testid={`recent-status-${ticket.id}`} className={statusClass(ticket.status)}>
                    {ticket.status}
                  </span>
                  {ticket.escalated && <span className="gh-escalated">Escalated</span>}
                </td>
                <td className="gh-reporter">{ticket.reportedBy}</td>
                <td className="gh-muted">{ticket.reportedOn}</td>
                <td className="gh-row-actions">
                  <button
                    data-testid={`ticket-actions-${ticket.id}`}
                    className="gh-dots"
                    aria-label={`Actions for ${ticket.id}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      toggleMenu(ticket.id, event.currentTarget);
                    }}
                  >
                    ⋯
                  </button>

                  {openMenu?.id === ticket.id && (
                    <div
                      data-testid={`ticket-menu-${ticket.id}`}
                      className="gh-menu"
                      style={{ position: 'fixed', top: openMenu.top, left: openMenu.left, right: 'auto' }}
                      onClick={(event) => event.stopPropagation()}
                    >
                      {menuView === 'main' && (
                        <>
                          <div className="gh-menu-label">Ticket actions</div>
                          <button
                            data-testid={`assign-ticket-${ticket.id}`}
                            className="gh-menu-item"
                            onClick={() => setMenuView('assign')}
                          >
                            👤 Assign Ticket
                          </button>
                          <button
                            data-testid={`view-ticket-${ticket.id}`}
                            className="gh-menu-item"
                            onClick={() => {
                              onView(ticket.id);
                              closeMenu();
                            }}
                          >
                            👁 View Ticket
                          </button>
                          <button
                            data-testid={`ticket-escalate-${ticket.id}`}
                            className="gh-menu-item danger"
                            onClick={() => {
                              onEscalate(ticket.id);
                              closeMenu();
                            }}
                          >
                            🚨 Escalate
                          </button>
                          <div className="gh-menu-divider" />
                          <button
                            data-testid={`ticket-change-priority-${ticket.id}`}
                            className="gh-menu-item"
                            onClick={() => setMenuView('priority')}
                          >
                            ⚡ Change priority level ›
                          </button>
                        </>
                      )}

                      {menuView === 'assign' && (
                        <>
                          <button className="gh-menu-item gh-menu-back" onClick={() => setMenuView('main')}>
                            ‹ Back
                          </button>
                          <div className="gh-menu-label">Assign to</div>
                          {technicians.map((tech) => (
                            <button
                              key={tech.id}
                              data-testid={`assign-ticket-${ticket.id}-${tech.id}`}
                              className={`gh-menu-item ${ticket.assigneeId === tech.id ? 'selected' : ''}`}
                              onClick={() => {
                                onAssign(ticket.id, tech.id);
                                closeMenu();
                              }}
                            >
                              {tech.name}
                              {ticket.assigneeId === tech.id && <span className="gh-menu-check">✓</span>}
                            </button>
                          ))}
                        </>
                      )}

                      {menuView === 'priority' && (
                        <>
                          <button className="gh-menu-item gh-menu-back" onClick={() => setMenuView('main')}>
                            ‹ Back
                          </button>
                          <div className="gh-menu-label">Priority level</div>
                          {PRIORITIES.map((priority) => (
                            <button
                              key={priority}
                              data-testid={`ticket-priority-${ticket.id}-${priority}`}
                              className={`gh-menu-item ${ticket.priority === priority ? 'selected' : ''}`}
                              onClick={() => {
                                onChangePriority(ticket.id, priority);
                                closeMenu();
                              }}
                            >
                              Set {priority}
                              {ticket.priority === priority && <span className="gh-menu-check">✓</span>}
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
    </div>
  );
};

export default RecentTicketsTable;
