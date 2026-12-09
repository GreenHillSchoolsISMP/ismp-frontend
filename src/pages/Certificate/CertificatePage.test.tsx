import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { apiClient } from '../../api/client';
import type { StaffCertificate } from '../../api/certificates';
import { certificatePdfUrl } from '../../api/certificates';
import { certificateSignature, staffCertificate } from '../../test/certificateFixture';
import { CertificatePage } from './CertificatePage';

// The QR library needs a canvas; a data URL is all the sheet asks of it.
vi.mock('qrcode', () => ({
  default: {
    toDataURL: vi.fn(async () => 'data:image/png;base64,QRCODE'),
  },
}));

const SIGNED = [
  certificateSignature(),
  certificateSignature({
    role: 'supervisor',
    label: 'Verified by: Department Supervisor',
    signer_name: 'Peter Wanyama',
    signed_as: 'Department Supervisor',
    typed_text: 'P. Wanyama',
    comment: 'Left clean and dry.',
    signed_at: '2026-03-12T10:05:00Z',
  }),
  certificateSignature({
    role: 'head',
    label: 'Approved by: Head of Department',
    signer_name: 'Grace Nabirye',
    signed_as: 'Department Head',
    typed_text: 'G. Nabirye',
    comment: 'Approved for the department.',
    signed_at: '2026-03-13T08:30:00Z',
  }),
];

/** The capabilities the Action Officer holds on a certificate waiting for them. */
const OFFICER_PEN = {
  awaiting_step: 'officer',
  can: {
    edit_work_done: true,
    sign_as_officer: true,
    sign_as_supervisor: false,
    sign_as_head: false,
    return_for_changes: false,
    change_public_enabled: false,
  },
} satisfies Partial<StaffCertificate>;

let get: MockInstance;
let patch: MockInstance;
function renderPage(path = '/certificates/CC-2026-0001') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/certificates/:certificateNo" element={<CertificatePage />} />
          <Route path="/certificates" element={<p>Certificates list</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

/** Answers `GET certificates/<no>/` with the given certificate. */
function serve(certificate: ReturnType<typeof staffCertificate>) {
  get.mockResolvedValue({ data: certificate });
}

beforeEach(() => {
  get = vi.spyOn(apiClient, 'get');
  patch = vi.spyOn(apiClient, 'patch').mockResolvedValue({ data: staffCertificate() });
});

afterEach(() => {
  cleanup();
});

describe('CertificatePage', () => {
  it('offers the officer the work-done editor and the officer signature only', async () => {
    serve(
      staffCertificate({
        can: {
          edit_work_done: true,
          sign_as_officer: true,
          sign_as_supervisor: false,
          sign_as_head: false,
          return_for_changes: false,
          change_public_enabled: false,
        },
      })
    );
    renderPage();

    expect(await screen.findByRole('button', { name: /Sign as Action Officer/ })).toBeEnabled();
    expect(screen.queryByRole('button', { name: /Review and sign/ })).toBeNull();
    expect(screen.getByRole('region', { name: 'Edit the work done' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /public link/ })).toBeNull();
    expect(screen.getByTestId('certificate-status')).toHaveTextContent(
      'Awaiting officer · 0 of 3 signed'
    );
  });

  it('keeps the sheet read only for the supervisor and offers the review instead', async () => {
    serve(
      staffCertificate({
        status: 'awaiting_supervisor',
        can: {
          edit_work_done: false,
          sign_as_officer: false,
          sign_as_supervisor: true,
          sign_as_head: false,
          return_for_changes: false,
          change_public_enabled: false,
        },
      })
    );
    renderPage();

    expect(await screen.findByRole('button', { name: /Review and sign/ })).toBeEnabled();
    expect(screen.queryByRole('button', { name: /Sign as Action Officer/ })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Edit the work done' })).toBeNull();
  });

  it('saves the work-done rows as a whole list', async () => {
    const user = userEvent.setup();
    serve(
      staffCertificate({
        can: {
          edit_work_done: true,
          sign_as_officer: true,
          sign_as_supervisor: false,
          sign_as_head: false,
          return_for_changes: false,
          change_public_enabled: false,
        },
      })
    );
    renderPage();

    const editor = await screen.findByRole('region', { name: 'Edit the work done' });
    const first = within(editor).getByLabelText('Work 1');
    await user.clear(first);
    await user.type(first, 'Fitted a new downpipe');
    await user.click(within(editor).getByRole('button', { name: /Add row/ }));
    await user.type(within(editor).getByLabelText('Work 3'), 'Cleaned the gutter');

    await user.click(within(editor).getByRole('button', { name: /Save work done/ }));

    await waitFor(() => expect(patch).toHaveBeenCalled());
    expect(patch.mock.calls[0][0]).toBe('/certificates/CC-2026-0001/work-done/');
    expect(patch.mock.calls[0][1]).toEqual({
      work_done: [
        { description: 'Fitted a new downpipe', quantity: '1' },
        { description: 'Repainted the gutter board', quantity: '2 m' },
        { description: 'Cleaned the gutter', quantity: '' },
      ],
    });
  });

  it('shows an issued certificate with its badge, QR and all three signatures', async () => {
    serve(
      staffCertificate({
        status: 'approved',
        is_approved: true,
        approved_at: '2026-03-13T08:30:00Z',
        signatures: SIGNED,
        supervisor_review: { result: 'satisfactory', comment: 'Left clean and dry.' },
      })
    );
    renderPage();

    expect(await screen.findByTestId('certificate-sheet')).toBeInTheDocument();
    expect(screen.getByTestId('certificate-status')).toHaveTextContent('Issued · 3 of 3 signed');
    expect(screen.queryByRole('button', { name: /Sign as Action Officer/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Review and sign/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Sign as Head of Department/ })).toBeNull();

    // Exactly three boxes, and the requester is in none of them.
    expect(screen.getByTestId('signature-box-officer')).toBeInTheDocument();
    expect(screen.getByTestId('signature-box-supervisor')).toBeInTheDocument();
    expect(screen.getByTestId('signature-box-head')).toBeInTheDocument();
    expect(screen.queryByTestId('signature-box-requester')).toBeNull();
    // The person who asked for the work is named, but never signs it.
    expect(
      within(screen.getByTestId('certificate-sheet')).queryAllByText(/requester/i)
    ).toHaveLength(0);
    expect(screen.getByTestId('review-result')).toHaveTextContent(
      'Work completed satisfactorily'
    );

    const qr = screen.getByTestId('qr-certificate');
    expect(qr).toHaveAttribute(
      'data-target',
      `${window.location.origin}/verify/tok-1234`
    );
  });

  it('names the signer by the role they actually hold', async () => {
    serve(
      staffCertificate({
        status: 'approved',
        is_approved: true,
        signatures: [
          certificateSignature(),
          certificateSignature({
            role: 'supervisor',
            label: 'Verified by: Supervisor/Head',
            signer_name: 'Grace Nabirye',
            signed_as: 'Administrator',
          }),
        ],
      })
    );
    renderPage();

    expect(await screen.findByTestId('signature-role-officer')).toHaveTextContent(
      'Campus Action Officer'
    );
    expect(screen.getByTestId('signature-role-supervisor')).toHaveTextContent('Administrator');
    // The real name is under the mark, not the role and not the box's caption.
    expect(screen.getByTestId('signature-name-supervisor')).toHaveTextContent('Grace Nabirye');
  });

  it('draws the typed text but prints the real name below it', async () => {
    serve(
      staffCertificate({
        status: 'approved',
        is_approved: true,
        signatures: [
          certificateSignature({ typed_text: 'A. Okello' }),
          certificateSignature({ role: 'supervisor', signed_as: 'Department Supervisor' }),
        ],
      })
    );
    renderPage();

    const officerMark = await screen.findByTestId('signature-mark-officer');
    expect(officerMark).toHaveTextContent('A. Okello');
    expect(officerMark.className).toContain('cert-sign__typed');
    expect(screen.getByTestId('signature-name-officer')).toHaveTextContent('Amina Okello');
    expect(screen.getByTestId('signature-name-officer')).not.toHaveTextContent('A. Okello');
  });

  it('falls back to the box caption when the API sends no role of its own', async () => {
    serve(
      staffCertificate({
        status: 'approved',
        is_approved: true,
        signatures: [
          certificateSignature({ signed_as: '' }),
          certificateSignature({
            role: 'supervisor',
            label: 'Verified by: Supervisor/Head',
            signed_as: '',
          }),
        ],
      })
    );
    renderPage();

    expect(await screen.findByTestId('signature-role-supervisor')).toHaveTextContent(
      'Supervisor/Head'
    );
  });

  it('shows the evidence box and the photos QR only when there are photos', async () => {
    serve(staffCertificate({ evidence_photo_count: 0 }));
    const view = renderPage();

    expect(await screen.findByTestId('certificate-sheet')).toBeInTheDocument();
    expect(screen.queryByTestId('evidence-photos')).toBeNull();
    expect(screen.queryByTestId('qr-photos')).toBeNull();
    view.unmount();

    serve(staffCertificate({ evidence_photo_count: 3 }));
    renderPage();

    expect(await screen.findByTestId('evidence-photos')).toBeInTheDocument();
    expect(screen.getByTestId('qr-photos')).toHaveAttribute(
      'data-target',
      `${window.location.origin}/verify/tok-1234/photos`
    );
  });

  it('warns in red that the certificate was altered, and in amber that it was reopened', async () => {
    serve(staffCertificate({ is_altered: true, reopened_after_approval: true }));
    renderPage();

    expect(await screen.findByTestId('certificate-altered')).toHaveTextContent(
      'This certificate has been altered since it was signed'
    );
    expect(screen.getByTestId('certificate-reopened')).toHaveTextContent(
      'Ticket reopened after approval'
    );
  });

  it('lets an administrator switch the public link on', async () => {
    const user = userEvent.setup();
    serve(
      staffCertificate({
        public_enabled: false,
        can: {
          edit_work_done: false,
          sign_as_officer: false,
          sign_as_supervisor: false,
          sign_as_head: false,
          return_for_changes: false,
          change_public_enabled: true,
        },
      })
    );
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Turn public link on' }));

    await waitFor(() => expect(patch).toHaveBeenCalled());
    expect(patch.mock.calls[0][0]).toBe('/certificates/CC-2026-0001/public/');
    expect(patch.mock.calls[0][1]).toEqual({ public_enabled: true });
  });

  it('links the issued certificate to the PDF the API makes', async () => {
    serve(staffCertificate({ status: 'approved', is_approved: true }));
    renderPage();

    const download = await screen.findByTestId('certificate-download');
    expect(download).toHaveTextContent('Download PDF');
    expect(download).toHaveAttribute('href', certificatePdfUrl('CC-2026-0001'));
  });

  it('offers no PDF until the certificate is issued', async () => {
    serve(staffCertificate({ status: 'awaiting_head' }));
    renderPage();

    await screen.findByTestId('certificate-status');
    expect(screen.queryByTestId('certificate-download')).toBeNull();
  });

  it('says under the title what the reader is to do next', async () => {
    serve(staffCertificate({ ...OFFICER_PEN }));
    renderPage();

    await screen.findByTestId('certificate-status');
    const header = screen.getByTestId('page-header');
    expect(within(header).getByRole('heading', { level: 1 })).toHaveTextContent(
      'Certificate CC-2026-0001'
    );
    expect(header).toHaveTextContent('Check the work done, then sign.');
    // The signing button stays the one thing at the top of the page.
    expect(screen.getByRole('button', { name: /Sign as Action Officer/ })).toBeEnabled();
  });

  it('names the person the certificate is waiting for when it is not your pen', async () => {
    serve(staffCertificate({ status: 'awaiting_supervisor', awaiting_step: 'supervisor' }));
    renderPage();

    await screen.findByTestId('certificate-status');
    expect(screen.getByTestId('page-header')).toHaveTextContent(
      'Waiting for the Department Supervisor.'
    );
  });

  it('opens the signing dialog at once when a Sign button sends the reader here', async () => {
    serve(staffCertificate({ ...OFFICER_PEN }));
    renderPage('/certificates/CC-2026-0001?sign=1');

    expect(await screen.findByTestId('sign-submit')).toBeInTheDocument();
  });
});
