import { cleanup, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { apiClient } from '../../api/client';
import { UserContext, type UserContextValue } from '../../context/UserContext';
import { certificateSummary } from '../../test/certificateFixture';
import type { CertificateStatus } from '../../api/certificates';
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

function serve(status: CertificateStatus, extra: Record<string, unknown> = {}) {
  get.mockResolvedValue({
    data: {
      count: 1,
      awaiting_my_signature: 0,
      results: [certificateSummary({ status, is_approved: status === 'approved', ...extra })],
    },
  });
}

beforeEach(() => {
  get = vi.spyOn(apiClient, 'get').mockResolvedValue({ data: {} });
});

afterEach(() => {
  cleanup();
});

describe('the certificate panel on a request page', () => {
  it.each([
    ['Campus Action Officer', 'awaiting_officer', 'Review and sign'],
    ['Campus Action Officer', 'returned_for_changes', 'Review and sign'],
    ['Campus Action Officer', 'awaiting_supervisor', 'Open certificate'],
    ['Department Supervisor', 'awaiting_supervisor', 'Review and sign'],
    ['Department Head', 'awaiting_supervisor', 'Review and sign'],
    ['Administrator', 'awaiting_officer', 'Review and sign'],
    ['Administrator', 'awaiting_supervisor', 'Review and sign'],
    ['Administrator', 'approved', 'View / Download'],
    ['Department Supervisor', 'approved', 'View / Download'],
  ] as const)('gives a %s the right button on a %s certificate', async (role, status, label) => {
    serve(status);
    renderPanel(role);

    const link = await screen.findByRole('link', { name: label });
    expect(link).toHaveAttribute('href', '/certificates/CC-2026-0001');
    expect(screen.getByTestId('request-certificate-status')).toBeInTheDocument();
  });

  it('says nothing at all for somebody who has no certificates to keep', async () => {
    renderPanel('Student');

    // The panel is not rendered, so no call is made and nothing appears.
    expect(screen.queryByLabelText('Certificate')).toBeNull();
    expect(get).not.toHaveBeenCalled();
  });

  it('shows the state of the certificate and its warnings', async () => {
    serve('awaiting_supervisor', { is_altered: true, reopened_after_approval: true });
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
