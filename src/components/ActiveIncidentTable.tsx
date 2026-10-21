import React, { useEffect, useState } from 'react';
import { Incident, Priority, Technician } from '../types';

interface Props {
  incidents: Incident[];
  technicians: Technician[];
  onReassign: (id: string, technicianId: string) => void;
  onChangePriority: (id: string, priority: Priority) => void;
  onApproveExpenditure: (id: string) => void;
  onEscalate: (id: string) => void;
  onView: (id: string) => void;
}

const PRIORITIES: Priority[] = ['Critical', 'High', 'Medium', 'Low'];
const FILTERS = ['All', 'P1', 'P2', 'P3', 'P4'];

const badge = (p: Priority) => `gh-badge ${p.toLowerCase()}`;
const sla = (s: string) => `gh-sla ${s.toLowerCase().replace(' ', '-')}`;

export const ActiveIncidentsTable: React.FC<Props> = ({
  incidents, technicians, onReassign, onChangePriority, onApproveExpenditure, onEscalate, onView,
}) => {
  const [openMenu, setOpenMenu] = useState<{ id: string; top: number; left: number } | null>(null);
  const [menuView, setMenuView] = useState<'main' | 'reassign'>('main');
  const [activeFilter, setActiveFilter] = useState('All');

  // The table lives in a scroll container, so the menu is pinned to the viewport
  // instead of the cell to keep it from being clipped at the bottom of the card.
  const MENU_WIDTH = 210;
  const MENU_HEIGHT = 340;

  const toggleMenu = (id: string, el: HTMLElement) => {
    if (openMenu?.id === id) {
      setOpenMenu(null);
      return;
    }
    const r = el.getBoundingClientRect();
    const left = Math.max(8, Math.min(r.right - MENU_WIDTH, window.innerWidth - MENU_WIDTH - 8));
    const top = window.innerHeight - r.bottom < MENU_HEIGHT + 12
      ? Math.max(8, Math.min(r.top - MENU_HEIGHT - 6, window.innerHeight - MENU_HEIGHT - 8))
      : r.bottom + 6;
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
        <h2>Active Incidents</h2>
        <div className="gh-filters">
          {FILTERS.map((f) => (
            <button
              key={f}
              data-testid={`filter-${f}`}
              className={`gh-filter ${activeFilter === f ? 'active' : ''}`}
              onClick={() => setActiveFilter(f)}
            >
              {f}
            </button>
          ))}
          <button className="gh-filter">Today ▾</button>
        </div>
      </div>

      <div className="gh-table-wrap">
        <table className="gh-table">
          <thead>
            <tr>
              <th>ID</th><th>Title</th><th>Department</th><th>Priority</th>
              <th>SLA</th><th>Opened</th><th>Assignee</th><th>Actions</th>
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
                  {technicians.find((t) => t.id === inc.assigneeId)?.name ?? 'Unassigned'}
                </td>
                <td className="gh-row-actions">
                  <button
                    data-testid={`actions-${inc.id}`}
                    className="gh-dots"
                    onClick={(e) => { e.stopPropagation(); toggleMenu(inc.id, e.currentTarget); }}
                  >
                    ⋯
                  </button>
                  {openMenu?.id === inc.id && (
                    <div
                      data-testid={`menu-${inc.id}`}
                      className="gh-menu"
                      style={{ position: 'fixed', top: openMenu.top, left: openMenu.left, right: 'auto' }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      {menuView === 'main' ? (
                        <>
                          <div className="gh-menu-label">Incident actions</div>
                          <button
                            data-testid={`reassign-${inc.id}`}
                            className="gh-menu-item"
                            onClick={() => setMenuView('reassign')}
                          >
                            👤 Reassign
                          </button>
                          {(inc.sla === 'At Risk' || inc.sla === 'Breached') && (
                            <button
                              data-testid={`escalate-ticket-${inc.id}`}
                              className="gh-menu-item danger"
                              onClick={() => { onEscalate(inc.id); closeMenu(); }}
                            >
                              🚨 Escalate
                            </button>
                          )}
                          {inc.sla === 'Needs Review' && (
                            <button
                              data-testid={`review-ticket-${inc.id}`}
                              className="gh-menu-item"
                              onClick={() => { onView(inc.id); closeMenu(); }}
                            >
                              Review
                            </button>
                          )}
                          <button
                            data-testid={`view-incident-${inc.id}`}
                            className="gh-menu-item"
                            onClick={() => { onView(inc.id); closeMenu(); }}
                          >
                            👁 View
                          </button>
                          <div className="gh-menu-divider" />
                          <div className="gh-menu-label">Change priority</div>
                          {PRIORITIES.map((p) => (
                            <button
                              key={p}
                              data-testid={`change-priority-${inc.id}-${p}`}
                              className="gh-menu-item"
                              onClick={() => { onChangePriority(inc.id, p); closeMenu(); }}
                            >
                              Set {p}
                            </button>
                          ))}
                          <div className="gh-menu-divider" />
                          <button
                            data-testid={`approve-expenditure-${inc.id}`}
                            className="gh-menu-item"
                            onClick={() => { onApproveExpenditure(inc.id); closeMenu(); }}
                          >
                            💰 Approve Expenditure
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            className="gh-menu-item gh-menu-back"
                            onClick={() => setMenuView('main')}
                          >
                            ‹ Back
                          </button>
                          <div className="gh-menu-label">Reassign to</div>
                          {technicians.map((t) => (
                            <button
                              key={t.id}
                              data-testid={`reassign-${inc.id}-${t.id}`}
                              className={`gh-menu-item ${inc.assigneeId === t.id ? 'selected' : ''}`}
                              onClick={() => { onReassign(inc.id, t.id); closeMenu(); }}
                            >
                              {t.name}
                              {inc.assigneeId === t.id && <span className="gh-menu-check">✓</span>}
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