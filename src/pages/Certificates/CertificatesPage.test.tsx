import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { apiClient } from '../../api/client';
import { UserContext, type UserContextValue } from '../../context/UserContext';
import { certificateSummary } from '../../test/certificateFixture';
import { CertificatesPage } from './CertificatesPage';

const ROWS = [
  certificateSummary({ certificate_no: 'CC-2026-0001', status: 'awaiting_officer' }),
  certificateSummary({
    certificate_no: 'CC-2026-0002',
    status: 'approved',
    is_approved: true,
    request_number: 'SR-0015',
  }),
  certificateSummary({
    certificate_no: 'CC-2026-0003',
    status: 'returned_for_changes',
    request_number: 'SR-0018',
    is_altered: true,
  }),
];

let get: MockInstance;

function renderPage(role = 'Action Officer') {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <UserContext.Provider value={{ profile: { role } } as unknown as UserContextValue}>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/certificates']}>
          <Routes>
            <Route path="/certificates" element={<CertificatesPage />} />
            <Route path="/certificates/:certificateNo" element={<p>One certificate</p>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </UserContext.Provider>
  );
}

beforeEach(() => {
  get = vi.spyOn(apiClient, 'get').mockImplementation((async (url: string) => {
    if (url === '/campuses/') {
      return { data: [{ id: 1, name: 'Kibuli', location: 'Kampala' }] };
    }
    return { data: { count: ROWS.length, awaiting_my_signature: 1, results: ROWS } };
  }) as never);
});

afterEach(() => {
  cleanup();
});

describe('CertificatesPage', () => {
  it('lists the certificates this person keeps, with the count that is waiting for them', async () => {
    renderPage();

    expect(await screen.findByTestId('cert-row-CC-2026-0001')).toBeInTheDocument();
    expect(screen.getByTestId('cert-row-CC-2026-0002')).toBeInTheDocument();
    expect(screen.getByTestId('cert-row-CC-2026-0003')).toBeInTheDocument();

    const awaiting = screen.getByTestId('cert-stat-awaiting');
    expect(within(awaiting).getByText('Awaiting my signature')).toBeInTheDocument();
    expect(within(awaiting).getByText('1')).toBeInTheDocument();

    // The approved one offers the download, the others open the signing page.
    expect(within(screen.getByTestId('cert-row-CC-2026-0002')).getByRole('button', { name: 'View / Download' })).toBeInTheDocument();
    expect(within(screen.getByTestId('cert-row-CC-2026-0001')).getByRole('button', { name: 'Open' })).toBeInTheDocument();
    expect(within(screen.getByTestId('cert-row-CC-2026-0003')).getByText('Altered')).toBeInTheDocument();
  });

  it('asks the backend again when a filter changes', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByTestId('cert-row-CC-2026-0001');

    await user.selectOptions(screen.getByTestId('cert-filter-status'), 'approved');

    await waitFor(() => {
      const last = get.mock.calls[get.mock.calls.length - 1];
      expect(last[1]).toMatchObject({ params: expect.objectContaining({ status: 'approved' }) });
    });
  });

  it('narrows to the certificates waiting for this person from the summary card', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByTestId('cert-row-CC-2026-0001');

    await user.click(screen.getByTestId('cert-stat-awaiting'));

    await waitFor(() => {
      const last = get.mock.calls[get.mock.calls.length - 1];
      expect(last[1]).toMatchObject({ params: expect.objectContaining({ awaiting: '1' }) });
    });
  });

  it('draws the staff frame, with the rail beside the content', async () => {
    renderPage();
    await screen.findByTestId('cert-row-CC-2026-0001');

    // The same shell as every staff page: the page's own column is the one the
    // rail is drawn beside, so no navigation is ever painted over the rows or
    // the Print button.
    const main = document.querySelector('.gh-dashboard > main.gh-main');
    expect(main).not.toBeNull();

    const header = (main as HTMLElement).querySelector('[data-testid="page-header"]');
    expect(header).not.toBeNull();
    expect(within(header as HTMLElement).getByRole('heading', { level: 1 })).toHaveTextContent(
      'Certificates'
    );
    expect(
      within(main as HTMLElement).getByTestId('cert-row-CC-2026-0001')
    ).toBeInTheDocument();
  });

  it('says so when nothing matches the filters', async () => {
    get.mockImplementation((async (url: string) => {
      if (url === '/campuses/') return { data: [] };
      return { data: { count: 0, awaiting_my_signature: 0, results: [] } };
    }) as never);

    renderPage();

    expect(await screen.findByText('No certificates match these filters yet.')).toBeInTheDocument();
  });

  it('shows the error the backend sends when the role may not keep certificates', async () => {
    get.mockImplementation((async (url: string) => {
      if (url === '/campuses/') return { data: [] };
      throw Object.assign(new Error('Forbidden'), {
        isAxiosError: true,
        response: { status: 403, data: { detail: 'You do not keep completion certificates.' } },
      });
    }) as never);

    renderPage('Public Reporter');

    expect(
      await screen.findByText('You do not keep completion certificates.', { exact: false })
    ).toBeInTheDocument();
  });
});

describe('Completion certificates — the summary cards', () => {
  it('keeps its three numbers in the shared grid', async () => {
    renderPage();
    await screen.findByTestId('cert-stat-awaiting');

    const grids = document.querySelectorAll('.stat-grid');
    expect(grids).toHaveLength(1);
    expect(grids[0].querySelectorAll('.stat-tile')).toHaveLength(3);
    expect(grids[0].querySelector('.stat-tile')).toHaveTextContent('Awaiting my signature');
  });
});
