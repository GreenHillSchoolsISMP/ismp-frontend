import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { describe, it, expect, afterEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import SupervisorDashboard from './supervisorDashboard';

function renderDashboard() {
  return render(
    <MemoryRouter initialEntries={['/dashboard']}>
      <SupervisorDashboard />
    </MemoryRouter>,
  );
}

function openMenu(id: string) {
  fireEvent.click(screen.getByTestId(`actions-${id}`));
}

describe('SupervisorDashboard', () => {
  afterEach(cleanup);

  it('renders the four overview metrics', () => {
    renderDashboard();
    expect(screen.getByTestId('metric-active-tickets')).toBeTruthy();
    expect(screen.getByTestId('metric-sla-breached')).toBeTruthy();
    expect(screen.getByTestId('metric-sla-at-risk')).toBeTruthy();
    expect(screen.getByTestId('metric-resolved-today')).toBeTruthy();
  });

  it('renders every active incident and recent ticket row', () => {
    renderDashboard();
    expect(screen.getByTestId('incident-row-INC-1024')).toBeTruthy();
    expect(screen.getByTestId('incident-row-INC-1028')).toBeTruthy();
    expect(screen.getByTestId('recent-row-INC-1019')).toBeTruthy();
    expect(screen.getByTestId('recent-row-INC-1023')).toBeTruthy();
  });

  it('shows the reported by and reported on columns', () => {
    renderDashboard();
    expect(screen.getByText('Reported By')).toBeTruthy();
    expect(screen.getByText('Reported On')).toBeTruthy();
    expect(screen.getByText('Esther W.')).toBeTruthy();
  });

  it('opens the incidents action menu', () => {
    renderDashboard();
    expect(screen.queryByTestId('menu-INC-1024')).toBeNull();
    openMenu('INC-1024');
    expect(screen.getByTestId('menu-INC-1024')).toBeTruthy();
    expect(screen.getByTestId('reassign-INC-1024')).toBeTruthy();
    expect(screen.getByTestId('escalate-ticket-INC-1024')).toBeTruthy();
    expect(screen.getByTestId('view-incident-INC-1024')).toBeTruthy();
  });

  it('reassigns an incident from the submenu', () => {
    renderDashboard();
    openMenu('INC-1024');
    fireEvent.click(screen.getByTestId('reassign-INC-1024'));
    fireEvent.click(screen.getByTestId('reassign-INC-1024-t3'));
    expect(screen.getByTestId('incident-row-INC-1024').textContent).toContain('Sharon M.');
  });

  it('changes an incident priority', () => {
    renderDashboard();
    openMenu('INC-1024');
    fireEvent.click(screen.getByTestId('change-priority-INC-1024-Low'));
    expect(screen.getByTestId('priority-INC-1024').textContent).toBe('Low');
  });

  it('escalates an incident to breached', () => {
    renderDashboard();
    openMenu('INC-1026');
    fireEvent.click(screen.getByTestId('escalate-ticket-INC-1026'));
    expect(screen.getByTestId('sla-INC-1026').textContent).toBe('Breached');
  });

  it('opens the incident detail modal', () => {
    renderDashboard();
    openMenu('INC-1025');
    fireEvent.click(screen.getByTestId('view-incident-INC-1025'));
    expect(screen.getByTestId('incident-modal')).toBeTruthy();
  });

  it('assigns a technician to a recent ticket', () => {
    renderDashboard();
    fireEvent.click(screen.getByTestId('ticket-actions-INC-1019'));
    fireEvent.click(screen.getByTestId('assign-ticket-INC-1019'));
    fireEvent.click(screen.getByTestId('assign-ticket-INC-1019-t4'));
    expect(screen.queryByTestId('ticket-menu-INC-1019')).toBeNull();
  });

  it('changes a recent ticket priority level', () => {
    renderDashboard();
    fireEvent.click(screen.getByTestId('ticket-actions-INC-1019'));
    fireEvent.click(screen.getByTestId('ticket-change-priority-INC-1019'));
    fireEvent.click(screen.getByTestId('ticket-priority-INC-1019-Critical'));
    expect(screen.getByTestId('recent-priority-INC-1019').textContent).toBe('Critical');
  });

  it('opens the ticket detail modal', () => {
    renderDashboard();
    fireEvent.click(screen.getByTestId('ticket-actions-INC-1021'));
    fireEvent.click(screen.getByTestId('view-ticket-INC-1021'));
    expect(screen.getByTestId('ticket-modal')).toBeTruthy();
  });

  it('links the sidebar to real routes', () => {
    renderDashboard();
    expect(screen.getByTestId('nav-dashboard').getAttribute('href')).toBe('/dashboard');
    expect(screen.getByTestId('nav-team').getAttribute('href')).toBe('/team');
    expect(screen.getByTestId('nav-sla-escalations').getAttribute('href')).toBe('/sla-escalations');
  });

  it('marks the dashboard nav item as current', () => {
    renderDashboard();
    expect(screen.getByTestId('nav-dashboard').getAttribute('aria-current')).toBe('page');
    expect(screen.getByTestId('nav-team').getAttribute('aria-current')).toBeNull();
  });
});
