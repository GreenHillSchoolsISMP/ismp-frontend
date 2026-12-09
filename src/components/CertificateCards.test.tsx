import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { certificatePdfUrl, type CertificateSummary, type StaffCertificate } from '../api/certificates';
import { certificateSummary, staffCertificate } from '../test/certificateFixture';
import { CertificateSignCard, signPath } from './CertificateSignCard';
import { CertificateReadyBanner } from './CertificateReadyBanner';
import {
  AwaitingCertificatesCard,
  AwaitingCertificatesSection,
} from './AwaitingCertificatesCard';

/**
 * The ticket panel and the banner ask the API for the ticket's certificate, and
 * the dashboard card asks how many signatures are waiting. Both answers are set
 * per test here, so every case starts from a certificate the backend would
 * really return.
 */
let ticketCertificate: StaffCertificate | undefined;
vi.mock('../hooks/useTicketCertificate', () => ({
  useTicketCertificate: () => ({
    certificateNo: ticketCertificate?.certificate_no ?? '',
    certificate: ticketCertificate,
  }),
}));

let awaiting: { items: CertificateSummary[]; count: number } = { items: [], count: 0 };
vi.mock('../hooks/useAwaitingCertificates', () => ({
  useAwaitingCertificates: () => awaiting,
}));

/** The capabilities nobody has, then the ones a single step grants. */
const NO_CAPABILITIES = {
  edit_work_done: false,
  sign_as_officer: false,
  sign_as_supervisor: false,
  sign_as_head: false,
  return_for_changes: false,
  change_public_enabled: false,
};

const show = (ui: React.ReactElement) => render(<MemoryRouter>{ui}</MemoryRouter>);

afterEach(() => {
  cleanup();
  ticketCertificate = undefined;
  awaiting = { items: [], count: 0 };
});

describe('signPath', () => {
  it('opens the certificate with the signing dialog already up', () => {
    expect(signPath('CC-2026-0001')).toBe('/certificates/CC-2026-0001?sign=1');
  });
});

describe('CertificateSignCard', () => {
  it('offers the officer holding the pen one big Sign certificate button', () => {
    ticketCertificate = staffCertificate({
      can: { ...NO_CAPABILITIES, sign_as_officer: true },
      awaiting_step: 'officer',
    });
    show(<CertificateSignCard ticketNumber="SR-0012" />);

    expect(
      screen.getByRole('heading', { name: 'Completion certificate' })
    ).toBeInTheDocument();
    expect(screen.getByTestId('ticket-certificate-status')).toHaveTextContent(
      'Waiting for your signature'
    );

    const sign = screen.getByTestId('ticket-certificate-sign');
    expect(sign).toHaveTextContent('Sign certificate');
    expect(sign).toHaveAttribute('href', '/certificates/CC-2026-0001?sign=1');
    expect(screen.queryByTestId('ticket-certificate-download')).toBeNull();
  });

  it('names the supervisor as the one being waited for, with no button to press', () => {
    ticketCertificate = staffCertificate({
      status: 'awaiting_supervisor',
      awaiting_step: 'supervisor',
      can: NO_CAPABILITIES,
    });
    show(<CertificateSignCard ticketNumber="SR-0012" />);

    expect(screen.getByTestId('ticket-certificate-status')).toHaveTextContent(
      'Waiting for the Department Supervisor'
    );
    expect(screen.queryByTestId('ticket-certificate-sign')).toBeNull();
  });

  it('offers the download once the certificate is issued', () => {
    ticketCertificate = staffCertificate({
      status: 'approved',
      is_approved: true,
      approved_at: '2026-03-13T08:30:00Z',
      awaiting_step: '',
      can: NO_CAPABILITIES,
    });
    show(<CertificateSignCard ticketNumber="SR-0012" />);

    expect(screen.getByTestId('ticket-certificate-status')).toHaveTextContent('Issued');
    const download = screen.getByTestId('ticket-certificate-download');
    expect(download).toHaveTextContent('Download certificate');
    expect(download).toHaveAttribute('href', certificatePdfUrl('CC-2026-0001'));
    expect(screen.queryByTestId('ticket-certificate-sign')).toBeNull();
  });

  it('draws nothing at all for a ticket with no certificate', () => {
    show(<CertificateSignCard ticketNumber="SR-0012" />);

    expect(screen.queryByTestId('ticket-certificate-card')).toBeNull();
    expect(screen.queryByText('Completion certificate')).toBeNull();
  });
});

describe('CertificateReadyBanner', () => {
  it('meets the officer with the signing button the moment the work is resolved', async () => {
    const user = userEvent.setup();
    const dismiss = vi.fn();
    ticketCertificate = staffCertificate({
      can: { ...NO_CAPABILITIES, sign_as_officer: true },
      awaiting_step: 'officer',
    });
    show(<CertificateReadyBanner ticketNumber="SR-0012" onDismiss={dismiss} />);

    const banner = screen.getByRole('status', { name: 'Completion certificate ready' });
    expect(banner).toHaveTextContent(/completion certificate is ready/i);

    const sign = within(banner).getByTestId('certificate-ready-sign');
    expect(sign).toHaveTextContent('Sign the completion certificate');
    expect(sign).toHaveAttribute('href', '/certificates/CC-2026-0001?sign=1');

    await user.click(within(banner).getByRole('button', { name: 'Dismiss' }));
    expect(dismiss).toHaveBeenCalledTimes(1);
  });

  it('explains the resolved work but offers no signature to someone else', () => {
    ticketCertificate = staffCertificate({ can: NO_CAPABILITIES, awaiting_step: 'supervisor' });
    show(<CertificateReadyBanner ticketNumber="SR-0012" />);

    // Someone else's pen: the banner still opens the certificate, it just does
    // not claim a signature this reader cannot give.
    const button = screen.getByTestId('certificate-ready-sign');
    expect(button).toHaveTextContent('Open the completion certificate');
    expect(screen.getByTestId('certificate-ready-banner')).toBeInTheDocument();
  });

  it('still leads to the certificate before the number has arrived', () => {
    // The server has not answered yet, or the list call was slow: the button
    // must not vanish, so it opens the list with this certificate at the top.
    ticketCertificate = undefined;
    show(<CertificateReadyBanner ticketNumber="SR-0012" />);

    const button = screen.getByTestId('certificate-ready-sign');
    expect(button).toHaveTextContent('Sign the completion certificate');
    expect(button).toHaveAttribute('href', '/certificates');
  });
});

describe('AwaitingCertificatesCard', () => {
  const twoWaiting = [
    certificateSummary(),
    certificateSummary({
      certificate_no: 'CC-2026-0002',
      request_number: 'SR-0013',
      nature_of_work: 'Repaired the gate light',
      status: 'awaiting_supervisor',
      status_display: 'Awaiting supervisor',
    }),
  ];

  it('lists every certificate waiting for this person, each with its own Sign button', () => {
    show(<AwaitingCertificatesCard items={twoWaiting} count={2} />);

    const card = screen.getByTestId('certificates-awaiting-card');
    expect(
      within(card).getByRole('heading', { name: 'Certificates waiting for your signature (2)' })
    ).toBeInTheDocument();

    const signs = within(card).getAllByRole('link', { name: /^Sign certificate/ });
    expect(signs).toHaveLength(2);
    expect(signs[0]).toHaveAttribute('href', '/certificates/CC-2026-0001?sign=1');
    expect(signs[1]).toHaveAttribute('href', '/certificates/CC-2026-0002?sign=1');
    expect(within(card).getByText('Repaired the gate light')).toBeInTheDocument();
  });

  it('hides itself when nothing is waiting', () => {
    show(<AwaitingCertificatesCard items={[]} count={0} />);

    expect(screen.queryByTestId('certificates-awaiting-card')).toBeNull();
  });

  it('reads its own count when a dashboard drops the section in', () => {
    awaiting = { items: [certificateSummary()], count: 1 };
    show(<AwaitingCertificatesSection />);

    expect(screen.getByTestId('certificates-awaiting-card')).toHaveTextContent(
      'Certificates waiting for your signature (1)'
    );
  });
});
