import React, { useEffect, useState } from 'react';
import { RecentTicket, Priority, Technician } from '../types';

interface Props {
  tickets: RecentTicket[];
  technicians: Technician[];
  onAssign: (id: string, technicianId: string) => void;
  onView: (id: string) => void;
  onEscalate: (id: string) => void;
  onChangePriority: (id: string, priority: Priority) => void;
}

const PRIORITIES: Priority[] = ['Critical', 'High', 'Medium', 'Low'];

const MENU_WIDTH = 220;
const MENU_HEIGHT = 260;

const badge = (p: string) => `gh-badge ${p.toLowerCase()}`;
const statusCls = (s: string) => `gh-status ${s.toLowerCase().replace(' ', '')}`;

export const RecentTicketsTable: React.FC<Props> = ({
  tickets, technicians, onAssign, onView, onEscalate, onChangePriority,
}) => {
  const [openMenu, setOpenMenu] = useState<{ id: string; top: number; left: number } | null>(null);
  const [menuView, setMenuView] = useState<'main' | 'assign' | 'priority'>('main');

  // The table lives inside a horizontally scrollable wrapper, so the menu is pinned to
  // the viewport (same approach as the Active Incidents table) to avoid being clipped.
  const toggleMenu = (id: string, el: HTMLElement) => {
    if (openMenu?.id === id) {
      setOpenMenu(null);
      return;
    }
    const rect = el.getBoundingClientRect();
    const left = Math.max(8, Math.min(rect.right - MENU_WIDTH, window.innerWidth - MENU_WIDTH - 8));
    const top = window.innerHeight - rect.bottom < MENU_HEIGHT + 12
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
    const close = () => setOpenMenu(null);
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('.gh-menu') || target?.closest('.gh-dots')) return;
      close();
    };
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [openMenu]);

  return (
  <div className="gh-card">
    <div className="gh-table-head">
      <h2 style={{ textTransform: 'uppercase', fontSize: 11, color: '#6B7280' }}>Recent Tickets</h2>
      <div className="gh-filters">
        {['All', 'P1', 'P2', 'P3', 'P4'].map((f) => (
          <button key={f} className="gh-filter">{f}</button>
        ))}
        <button className="gh-filter">Today ▾</button>
      </div>
    </div>
    <div className="gh-table-wrap">
      <table className="gh-table">
        <thead>
          <tr>
            <th>ID</th><th>Title</th><th>Department</th><th>Campus</th>
            <th>Priority</th><th>Status</th><th>Reported By</th><th>Reported On</th><th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {tickets.map((t) => (
            <tr key={t.id} data-testid={`recent-row-${t.id}`}>
              <td className="gh-id">{t.id}</td>
              <td>{t.title}</td>
              <td className="gh-muted">{t.department}</td>
              <td className="gh-muted">{t.campus}</td>
              <td>
                <span data-testid={`recent-priority-${t.id}`} className={badge(t.priority)}>
                  {t.priority}
                </span>
              </td>
              <td>
                <span data-testid={`recent-status-${t.id}`} className={statusCls(t.status)}>
                  {t.status}
                </span>
                {t.escalated && <span className="gh-escalated">Escalated</span>}
              </td>
              <td className="gh-reporter">{t.reportedBy}</td>
              <td className="gh-muted">{t.reportedOn}</td>
              <td className="gh-row-actions">
                <button
                  data-testid={`ticket-actions-${t.id}`}
                  className="gh-dots"
                  aria-label={`Actions for ${t.id}`}
                  onClick={(e) => { e.stopPropagation(); toggleMenu(t.id, e.currentTarget); }}
                >
                  ⋯
                </button>
                {openMenu?.id === t.id && (
                  <div
                    data-testid={`ticket-menu-${t.id}`}
                    className="gh-menu"
                    style={{ position: 'fixed', top: openMenu.top, left: openMenu.left, right: 'auto' }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    {menuView === 'main' && (
                      <>
                        <div className="gh-menu-label">Ticket actions</div>
                        <button
                          data-testid={`assign-ticket-${t.id}`}
                          className="gh-menu-item"
                          onClick={() => setMenuView('assign')}
                        >
                          👤 Assign Ticket
                        </button>
                        <button
                          data-testid={`view-ticket-${t.id}`}
                          className="gh-menu-item"
                          onClick={() => { onView(t.id); closeMenu(); }}
                        >
                          👁 View Ticket
                        </button>
                        <button
                          data-testid={`ticket-escalate-${t.id}`}
                          className="gh-menu-item danger"
                          onClick={() => { onEscalate(t.id); closeMenu(); }}
                        >
                          🚨 Escalate
                        </button>
                        <div className="gh-menu-divider" />
                        <button
                          data-testid={`ticket-change-priority-${t.id}`}
                          className="gh-menu-item"
                          onClick={() => setMenuView('priority')}
                        >
                          ⚡ Change priority level ›
                        </button>
                      </>
                    )}

                    {menuView === 'assign' && (
                      <>
                        <button
                          className="gh-menu-item gh-menu-back"
                          onClick={() => setMenuView('main')}
                        >
                          ‹ Back
                        </button>
                        <div className="gh-menu-label">Assign to</div>
                        {technicians.map((tech) => (
                          <button
                            key={tech.id}
                            data-testid={`assign-ticket-${t.id}-${tech.id}`}
                            className={`gh-menu-item ${t.assigneeId === tech.id ? 'selected' : ''}`}
                            onClick={() => { onAssign(t.id, tech.id); closeMenu(); }}
                          >
                            {tech.name}
                            {t.assigneeId === tech.id && <span className="gh-menu-check">✓</span>}
                          </button>
                        ))}
                      </>
                    )}

                    {menuView === 'priority' && (
                      <>
                        <button
                          className="gh-menu-item gh-menu-back"
                          onClick={() => setMenuView('main')}
                        >
                          ‹ Back
                        </button>
                        <div className="gh-menu-label">Priority level</div>
                        {PRIORITIES.map((p) => (
                          <button
                            key={p}
                            data-testid={`ticket-priority-${t.id}-${p}`}
                            className={`gh-menu-item ${t.priority === p ? 'selected' : ''}`}
                            onClick={() => { onChangePriority(t.id, p); closeMenu(); }}
                          >
                            Set {p}
                            {t.priority === p && <span className="gh-menu-check">✓</span>}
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
