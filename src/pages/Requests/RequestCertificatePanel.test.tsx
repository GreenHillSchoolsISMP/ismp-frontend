import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { apiClient } from '../../api/client';
import { certificatePdfUrl, type CertificateStatus } from '../../api/certificates';
import { UserContext, type UserContextValue } from '../../context/UserContext';
import {
  certificateSignature,
  certificateSummary,
  staffCertificate,
} from '../../test/certificateFixture';
import { RequestCertificatePanel } from './RequestCertificatePanel';

let get: MockInstance;

function renderPanel(role: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <UserContext.Provider value={{ profile: { role } } as unknown as UserContextValue}>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <RequestCertificatePanel requestNumber="SR-0012" />
        </MemoryRouter>
      </QueryClientProvider>
    </UserContext.Provider>
  );
}

/** Serves the list the panel starts with, then the certificate it opens. */
function serve(
  status: CertificateStatus,
  options: { canReturn?: boolean; signatures?: ReturnType<typeof certificateSignature>[] } = {}
) {
  const summary = certificateSummary({ status, is_approved: status === 'approved' });
  const detail = staffCertificate({
    ...summary,
    signatures: options.signatures ?? [],
    awaiting_step:
      status === 'awaiting_head'
        ? 'head'
        : status === 'awaiting_supervisor'
          ? 'supervisor'
          : status === 'approved'
            ? ''
            : 'officer',
    can: {
      edit_work_done: false,
      sign_as_officer: false,
      sign_as_supervisor: false,
      sign_as_head: false,
      return_for_changes: options.canReturn ?? false,
      change_public_enabled: false,
    },
  });

  get.mockImplementation(async (url: string) => {
    if (url === '/certificates/') {
      return { data: { count: 1, awaiting_my_signature: 0, results: [summary] } } as never;
    }
    return { data: detail } as never;
  });
  return { summary, detail };
}

beforeEach(() => {
  get = vi.spyOn(apiClient, 'get').mockResolvedValue({ data: {} });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('the certificate panel on a request page', () => {
  it.each([
    ['Campus Action Officer', 'awaiting_officer', 'Sign as Action Officer'],
    ['Campus Action Officer', 'returned_for_changes', 'Sign as Action Officer'],
    ['Department Supervisor', 'awaiting_supervisor', 'Sign as Supervisor'],
    ['Department Head', 'awaiting_head', 'Sign as Head of Department'],
    ['Administrator', 'awaiting_officer', 'Sign as Action Officer'],
    ['Administrator', 'awaiting_head', 'Sign as Head of Department'],
  ] as const)('lets a %s sign a %s certificate', async (role, status, label) => {
    serve(status);
    renderPanel(role);

    const link = await screen.findByRole('link', { name: label });
    expect(link).toHaveAttribute('href', '/certificates/CC-2026-0001');
    expect(screen.getByTestId('request-certificate-status')).toBeInTheDocument();
  });

  it.each([
    ['Campus Action Officer', 'awaiting_supervisor'],
    ['Campus Action Officer', 'awaiting_head'],
    ['Department Supervisor', 'awaiting_head'],
    ['Department Supervisor', 'awaiting_officer'],
    ['Department Head', 'awaiting_supervisor'],
  ] as const)('hides the pen from a %s on a %s certificate', async (role, status) => {
    serve(status);
    renderPanel(role);

    await screen.findByTestId('request-certificate-status');
    expect(screen.queryByRole('link', { name: /^Sign as/ })).toBeNull();
    expect(screen.getByRole('link', { name: 'Open certificate' })).toBeInTheDocument();
  });

  it('offers "Return for changes" to the reviewer who may send it back', async () => {
    serve('awaiting_supervisor', { canReturn: true });
    renderPanel('Department Supervisor');

    expect(await screen.findByRole('link', { name: 'Return for changes' })).toHaveAttribute(
      'href',
      '/certificates/CC-2026-0001'
    );
  });

  it('keeps "Return for changes" away from everyone else', async () => {
    serve('awaiting_officer', { canReturn: false });
    renderPanel('Campus Action Officer');

    await screen.findByTestId('request-certificate-status');
    expect(screen.queryByRole('link', { name: 'Return for changes' })).toBeNull();
  });

  it('shows who signed each step, when, and the comment they left', async () => {
    serve('awaiting_head', {
      signatures: [
        certificateSignature({ role: 'officer', signer_name: 'Amina Okello' }),
        certificateSignature({
          role: 'supervisor',
          signer_name: 'Ann Auma',
          signed_as: 'Administrator',
          on_behalf_of: 'Department Supervisor',
          comment: 'The supervisor is away; I checked the work.',
          signed_at: '2026-03-12T10:05:00Z',
        }),
      ],
    });
    renderPanel('Department Head');

    const officerStep = await screen.findByTestId('request-certificate-step-officer');
    await waitFor(() => expect(officerStep).toHaveTextContent('Amina Okello'));
    expect(officerStep).toHaveClass('req-cert__step--signed');

    const supervisorStep = screen.getByTestId('request-certificate-step-supervisor');
    expect(supervisorStep).toHaveTextContent('Ann Auma');
    expect(supervisorStep).toHaveTextContent('on behalf of the Department Supervisor');
    expect(supervisorStep).toHaveTextContent('The supervisor is away; I checked the work.');

    expect(screen.getByTestId('request-certificate-step-head')).toHaveTextContent(
      'Waiting for a signature'
    );
    expect(screen.getByTestId('request-certificate-step-issued')).toHaveTextContent(
      'After the head of department signs'
    );
  });

  it('gives the officer the PDF once the certificate is issued', async () => {
    serve('approved');
    renderPanel('Campus Action Officer');

    const download = await screen.findByTestId('request-certificate-download');
    expect(download).toHaveTextContent('Download certificate');
    expect(download).toHaveAttribute('href', certificatePdfUrl('CC-2026-0001'));
    expect(screen.getByTestId('request-certificate-step-issued')).toHaveTextContent(
      'Ready to download'
    );
  });

  it('offers no download before the certificate is issued', async () => {
    serve('awaiting_head');
    renderPanel('Campus Action Officer');

    await screen.findByTestId('request-certificate-status');
    expect(screen.queryByTestId('request-certificate-download')).toBeNull();
  });

  it('says nothing at all for somebody who has no certificates to keep', async () => {
    renderPanel('Student');

    // The panel is not rendered, so no call is made and nothing appears.
    expect(screen.queryByLabelText('Certificate')).toBeNull();
    expect(get).not.toHaveBeenCalled();
  });

  it('shows the state of the certificate and its warnings', async () => {
    serve('awaiting_supervisor');
    get.mockImplementation(async (url: string) => {
      const summary = certificateSummary({
        status: 'awaiting_supervisor',
        is_altered: true,
        reopened_after_approval: true,
      });
      if (url === '/certificates/') {
        return { data: { count: 1, awaiting_my_signature: 0, results: [summary] } } as never;
      }
      return { data: staffCertificate({ ...summary, awaiting_step: 'supervisor' }) } as never;
    });
    renderPanel('Department Supervisor');

    expect(await screen.findByTestId('request-certificate-status')).toHaveTextContent(
      'Awaiting supervisor'
    );
    expect(
      screen.getByText('This certificate has been altered since it was signed')
    ).toBeInTheDocument();
    expect(screen.getByText('Ticket reopened after approval')).toBeInTheDocument();
  });
});