import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import type { OfficerTicket } from '../../utils/ticketProgress';
import { RecentTicketDetailsPage } from './RecentTicketDetailsPage';

afterEach(cleanup);

const ticket = (overrides: Partial<OfficerTicket> = {}): OfficerTicket => ({
  id: 'INC-20261104-0021',
  title: 'Printer in the staff room shows paper jam',
  description: 'The staff room printer reports a paper jam.',
  department: 'ICT',
  campus: 'Greenhill Kibuli',
  priority: 'Medium',
  status: 'Resolved',
  reportedBy: 'Ms. Namatovu',
  reportedOn: '40m ago',
  ...overrides,
});

const renderPage = (value: OfficerTicket) =>
  render(
    <MemoryRouter>
      <RecentTicketDetailsPage
        ticket={value}
        escalation={null}
        escalationError={null}
        comments={[]}
        comment=""
        setComment={() => {}}
        toasts={[]}
        onBack={() => {}}
        onRecordAction={() => true}
        onAssign={() => {}}
        onEscalate={() => {}}
        onChangePriority={() => {}}
        onTransfer={() => {}}
      />
    </MemoryRouter>
  );

describe('RecentTicketDetailsPage resolution', () => {
  it('shows the resolution explanation and the awaiting-confirmation status', () => {
    renderPage(ticket({ resolutionSummary: 'Cleared the jam and replaced the roller.' }));

    expect(screen.getByText('Resolved – Awaiting Confirmation')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'How this was resolved' })).toBeInTheDocument();
    expect(screen.getByTestId('resolution-summary')).toHaveTextContent(
      'Cleared the jam and replaced the roller.'
    );
  });

  it('shows no resolution section while the ticket is still open', () => {
    renderPage(ticket({ status: 'In Progress', resolutionSummary: undefined }));

    expect(screen.queryByTestId('resolution-summary')).not.toBeInTheDocument();
    expect(screen.queryByText(/Awaiting Confirmation/)).not.toBeInTheDocument();
  });

  it('shows a closed ticket as Closed, never as awaiting confirmation', () => {
    renderPage(ticket({ status: 'Closed', closed: true, resolutionSummary: 'Cleared the jam.' }));

    expect(screen.getByText('Closed')).toBeInTheDocument();
    expect(screen.queryByText(/Awaiting Confirmation/)).not.toBeInTheDocument();
  });

  it('reads a closed flag even when the status still says resolved', () => {
    renderPage(ticket({ status: 'Resolved', closed: true }));

    expect(screen.getByText('Closed')).toBeInTheDocument();
    expect(screen.queryByText(/Awaiting Confirmation/)).not.toBeInTheDocument();
  });
});
