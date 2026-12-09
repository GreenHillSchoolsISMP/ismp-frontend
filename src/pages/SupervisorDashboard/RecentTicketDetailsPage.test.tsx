import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { StaffCertificate } from '../../api/certificates';
import { staffCertificate } from '../../test/certificateFixture';
import type { OfficerTicket } from '../../utils/ticketProgress';
import { RecentTicketDetailsPage } from './RecentTicketDetailsPage';

/**
 * The certificate panel asks the server for the ticket's certificate; these
 * cases are about where the panel stands, so the answer is handed over instead.
 */
const held = vi.hoisted(() => ({ certificate: undefined as StaffCertificate | undefined }));

vi.mock('../../hooks/useTicketCertificate', () => ({
  useTicketCertificate: () => ({
    certificateNo: held.certificate?.certificate_no ?? '',
    certificate: held.certificate,
  }),
}));

beforeEach(() => {
  held.certificate = undefined;
});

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

describe('RecentTicketDetailsPage completion certificate', () => {
  const awaitingSupervisor = () =>
    staffCertificate({
      status: 'awaiting_supervisor',
      status_display: 'Awaiting supervisor',
      awaiting_step: 'supervisor',
      can: {
        edit_work_done: false,
        sign_as_officer: false,
        sign_as_supervisor: true,
        sign_as_head: false,
        return_for_changes: true,
        change_public_enabled: false,
      },
    });

  it('puts the certificate above the actions, at the top of the right column', () => {
    held.certificate = awaitingSupervisor();
    renderPage(ticket());

    const card = screen.getByTestId('ticket-certificate-card');
    const actions = screen.getByRole('region', { name: 'Ticket actions' });

    expect(card.compareDocumentPosition(actions)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING
    );
    expect(screen.getByTestId('ticket-certificate-status')).toHaveTextContent(
      'Waiting for your signature'
    );
  });

  it('offers the supervisor one button straight into the sign step', () => {
    held.certificate = awaitingSupervisor();
    renderPage(ticket());

    expect(screen.getByTestId('ticket-certificate-sign')).toHaveAttribute(
      'href',
      '/certificates/CC-2026-0001?sign=1'
    );
  });

  it('names the next signer without offering a pen that is not theirs', () => {
    held.certificate = staffCertificate({ status: 'awaiting_head', awaiting_step: 'head' });
    renderPage(ticket());

    expect(screen.getByTestId('ticket-certificate-status')).toHaveTextContent(
      'Waiting for the Head of Department'
    );
    expect(screen.queryByTestId('ticket-certificate-sign')).toBeNull();
  });

  it('offers the download once the certificate is issued', () => {
    held.certificate = staffCertificate({ status: 'approved', awaiting_step: '', is_approved: true });
    renderPage(ticket());

    expect(screen.getByTestId('ticket-certificate-status')).toHaveTextContent('Issued');
    expect(screen.getByTestId('ticket-certificate-download')).toBeInTheDocument();
    expect(screen.queryByTestId('ticket-certificate-sign')).toBeNull();
  });

  it('draws no panel at all while the ticket has no certificate', () => {
    renderPage(ticket());

    expect(screen.queryByTestId('ticket-certificate-card')).toBeNull();
  });
});
