import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { describe, it, expect, afterEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { AppProviders } from '../../context/AppProviders';
import CampusLeadDashboard from './CampusLeadDashboard';

function renderDashboard() {
  return render(
    <MemoryRouter>
      <AppProviders>
        <CampusLeadDashboard />
      </AppProviders>
    </MemoryRouter>
  );
}

describe('CampusLeadDashboard Component', () => {
  afterEach(() => {
    cleanup();
  });
  it('renders the header titles', () => {
    renderDashboard();
    expect(screen.getByText(/campus Action Officer Dashboard/i)).toBeInTheDocument();
    expect(screen.getByText(/Campus Lead Dashboard/i)).toBeInTheDocument();
  });

  it('renders all 4 KPI metric cards', () => {
    renderDashboard();
    expect(screen.getAllByText('Assigned')[0]).toBeInTheDocument();
    expect(screen.getByText('142')).toBeInTheDocument();

    expect(screen.getByText('Due Today')).toBeInTheDocument();
    expect(screen.getByText('08')).toBeInTheDocument();

    expect(screen.getByText('SLA at risk')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();

    expect(screen.getByText('Ressolved')).toBeInTheDocument();
    expect(screen.getByText('64')).toBeInTheDocument();
  });

  it('renders the recent incidents table with initial incident records', () => {
    renderDashboard();
    expect(screen.getByText('Recent Incidents')).toBeInTheDocument();

    // Table rows
    expect(screen.getByText('INC-4820')).toBeInTheDocument();
    expect(screen.getByText('Classroom projector not working')).toBeInTheDocument();

    expect(screen.getByText('INC-4821')).toBeInTheDocument();
    expect(screen.getByText('Gate malfunction at main entrance')).toBeInTheDocument();

    expect(screen.getByText('INC-4819')).toBeInTheDocument();
    expect(screen.getByText('Email delivery issue (external)')).toBeInTheDocument();

    expect(screen.getByText('INC-4818')).toBeInTheDocument();
    expect(screen.getByText('Water leak in Block B')).toBeInTheDocument();

    expect(screen.getByText('INC-4817')).toBeInTheDocument();
    expect(screen.getByText('Access card not working')).toBeInTheDocument();
  });

  it('filters incidents when priority tab is clicked', () => {
    renderDashboard();

    // Initially all 5 are rendered
    expect(screen.getByText('INC-4820')).toBeInTheDocument();

    // Click P1 filter tab
    const p1Tab = screen.getByRole('tab', { name: 'P1' });
    fireEvent.click(p1Tab);

    // Only P1 tickets should remain (INC-4819 and INC-4818)
    expect(screen.queryByText('INC-4820')).not.toBeInTheDocument();
    expect(screen.getByText('INC-4819')).toBeInTheDocument();
    expect(screen.getByText('INC-4818')).toBeInTheDocument();
  });

  it('filters incidents via search bar input', () => {
    renderDashboard();

    const searchInput = screen.getByPlaceholderText('Search tickets, assets...');
    fireEvent.change(searchInput, { target: { value: 'projector' } });

    expect(screen.getByText('INC-4820')).toBeInTheDocument();
    expect(screen.queryByText('INC-4821')).not.toBeInTheDocument();
    expect(screen.queryByText('INC-4819')).not.toBeInTheDocument();
  });

  it('opens incident details modal on ticket click', () => {
    renderDashboard();

    const ticketButton = screen.getByText('INC-4820');
    fireEvent.click(ticketButton);

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Issue Description')).toBeInTheDocument();
  });
});
