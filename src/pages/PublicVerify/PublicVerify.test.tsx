import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { apiClient } from '../../api/client';
import { UserContext, type UserContextValue } from '../../context/UserContext';
import { publicCertificate } from '../../test/certificateFixture';
import { VerifyCertificate } from './VerifyCertificate';
import { VerifyPhotos } from './VerifyPhotos';

vi.mock('qrcode', () => ({
  default: { toDataURL: vi.fn(async () => 'data:image/png;base64,QRCODE') },
}));

let get: MockInstance;

/**
 * The public routes are mounted without the staff app, exactly as `App.tsx`
 * does: no `StaffApp`, no `RoleGuard`, no side menu, and a `/signin` route
 * standing by to prove nothing ever sends the visitor there.
 */
function renderPublic(path: '/verify/tok-1234' | '/verify/tok-1234/photos', signedInRole?: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const tree = (
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/verify/:token" element={<VerifyCertificate />} />
          <Route path="/verify/:token/photos" element={<VerifyPhotos />} />
          <Route path="/signin" element={<p>Sign in page</p>} />
          <Route path="/" element={<p>Home page</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );

  if (!signedInRole) return render(tree);

  return render(
    <UserContext.Provider
      value={
        {
          profile: { fullName: 'Grace Nabirye', role: signedInRole },
          isLoggedIn: true,
        } as unknown as UserContextValue
      }
    >
      {tree}
    </UserContext.Provider>
  );
}

beforeEach(() => {
  get = vi.spyOn(apiClient, 'get').mockImplementation((async (url: string) => {
    if (url.endsWith('/photos/')) {
      return {
        data: {
          count: 2,
          photos: [
            { index: 1, name: 'new-downpipe.jpg', content_type: 'image/jpeg', url: '/media/1.jpg' },
            { index: 2, name: 'gutter.jpg', content_type: 'image/jpeg', url: '/media/2.jpg' },
          ],
        },
      };
    }
    if (url.includes('public/certificates')) {
      return { data: publicCertificate({ photo_count: 2 }) };
    }
    throw Object.assign(new Error('Not found'), {
      isAxiosError: true,
      response: { status: 404, data: { detail: 'This certificate link is not available.' } },
    });
  }) as never);
});

afterEach(() => {
  cleanup();
});

describe('the public certificate page', () => {
  it('opens for a visitor who is not signed in, with no login and no staff chrome', async () => {
    renderPublic('/verify/tok-1234');

    expect(await screen.findByTestId('certificate-sheet')).toBeInTheDocument();
    expect(screen.getByTestId('certificate-status')).toHaveTextContent('Approved · 2 of 2 signed');
    expect(screen.queryByText('Sign in page')).toBeNull();
    expect(screen.queryByText('Home page')).toBeNull();
    expect(screen.queryByRole('navigation')).toBeNull();
    expect(screen.queryByText(/menu/i)).toBeNull();
    expect(screen.getByRole('button', { name: /Download PDF/ })).toBeInTheDocument();
    expect(document.querySelector('meta[name="robots"]')).toHaveAttribute(
      'content',
      'noindex'
    );

    // The public certificate is the read-only sheet: no editing, no signing.
    expect(screen.queryByRole('region', { name: 'Edit the work done' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Review and sign/ })).toBeNull();
  });

  it('opens the same way for somebody who is signed in, without sending them anywhere', async () => {
    renderPublic('/verify/tok-1234', 'Administrator');

    expect(await screen.findByTestId('certificate-sheet')).toBeInTheDocument();
    expect(screen.queryByText('Sign in page')).toBeNull();
    expect(screen.queryByText('Home page')).toBeNull();
    // Not the staff page: an administrator here is just another reader.
    expect(screen.queryByRole('button', { name: /public link/ })).toBeNull();
  });

  it('shows the friendly page for a link the backend will not open', async () => {
    get.mockRejectedValueOnce(
      Object.assign(new Error('Not found'), {
        isAxiosError: true,
        response: { status: 404, data: { detail: 'This certificate link is not available.' } },
      })
    );
    renderPublic('/verify/tok-1234');

    expect(await screen.findByTestId('verify-unavailable')).toHaveTextContent(
      'This certificate link is not available'
    );
    expect(screen.queryByText('Sign in page')).toBeNull();
  });
});

describe('the public evidence photos page', () => {
  it('shows the photos in a grid and opens one large', async () => {
    renderPublic('/verify/tok-1234/photos');

    const grid = await screen.findByTestId('verify-photo-grid');
    expect(grid).toBeInTheDocument();
    expect(screen.getAllByRole('img', { name: /\.jpg$/ })).toHaveLength(2);

    await userEvent.click(screen.getByRole('button', { name: 'Open photo 2 larger' }));
    const lightbox = await screen.findByRole('dialog', { name: 'Photo 2' });
    expect(lightbox).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Close the photo' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Photo 2' })).toBeNull());
  });

  it('shows the friendly page when the link is not available', async () => {
    get.mockRejectedValueOnce(
      Object.assign(new Error('Not found'), {
        isAxiosError: true,
        response: { status: 404, data: { detail: 'This certificate link is not available.' } },
      })
    );
    renderPublic('/verify/tok-1234/photos');

    expect(await screen.findByTestId('verify-unavailable')).toBeInTheDocument();
  });
});
