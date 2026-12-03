import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import DemoLogin from './DemoLogin';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

function mockFetch(login: () => Response = () => json({ signed_in: true })) {
  let signedIn = false;
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.endsWith('/auth/demo-login/') && init?.method === 'POST') {
      const response = login();
      signedIn = response.ok;
      return response;
    }
    if (url.endsWith('/auth/session/')) {
      return signedIn
        ? json({ signed_in: true, user: { id: 1, email: 'a@b', name: 'Demo Staff', role: 'Staff', is_staff: false } })
        : json({ signed_in: false });
    }
    return json({}, 404);
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

const replace = vi.fn();

beforeEach(() => {
  vi.stubGlobal('location', { ...window.location, replace, origin: 'http://localhost' });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  replace.mockReset();
});

const renderPage = () =>
  render(
    <MemoryRouter>
      <DemoLogin />
    </MemoryRouter>
  );

describe('DemoLogin', () => {
  it('asks for an email and a password, with no list of accounts', () => {
    mockFetch();
    renderPage();

    expect(screen.getByPlaceholderText('Email')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Password')).toBeInTheDocument();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  });

  it('signs in with the email and opens that role home page', async () => {
    const fetchMock = mockFetch();
    renderPage();

    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: '  Demo.Staff@Demo.Greenhill.invalid ' },
    });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'demo-password-1' } });
    fireEvent.click(screen.getByRole('button', { name: /Login/ }));

    await waitFor(() => expect(replace).toHaveBeenCalledWith('/staff'));
    const call = fetchMock.mock.calls.find(([url]) => String(url).endsWith('/auth/demo-login/'));
    expect(JSON.parse(String(call?.[1]?.body))).toEqual({
      username: 'demo.staff@demo.greenhill.invalid',
      password: 'demo-password-1',
    });
  });

  it('shows the reason when the details are wrong and stays on the page', async () => {
    mockFetch(() => json({ detail: 'That username and password did not match.' }, 400));
    renderPage();

    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'someone@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'wrong-password' } });
    fireEvent.click(screen.getByRole('button', { name: /Login/ }));

    expect(await screen.findByRole('alert')).toHaveTextContent('did not match');
    expect(replace).not.toHaveBeenCalled();
  });

  it('asks for both fields before trying', () => {
    const fetchMock = mockFetch();
    renderPage();

    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'a@b.c' } });
    fireEvent.click(screen.getByRole('button', { name: /Login/ }));

    expect(screen.getByRole('alert')).toHaveTextContent(/enter your email and password/i);
    expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith('/auth/demo-login/'))).toBe(false);
  });

  it('can show and hide the password', () => {
    mockFetch();
    renderPage();

    const field = screen.getByLabelText('Password');
    expect(field).toHaveAttribute('type', 'password');
    fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(field).toHaveAttribute('type', 'text');
    fireEvent.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(field).toHaveAttribute('type', 'password');
  });

  it('switches to dark mode and remembers the choice', () => {
    mockFetch();
    const { container } = renderPage();
    const page = container.querySelector('.demo-login');
    expect(page).not.toHaveClass('is-dark');

    fireEvent.click(screen.getByRole('button', { name: 'Switch to dark mode' }));
    expect(page).toHaveClass('is-dark');
    expect(window.localStorage.getItem('ismp.login-dark')).toBe('1');

    fireEvent.click(screen.getByRole('button', { name: 'Switch to light mode' }));
    expect(page).not.toHaveClass('is-dark');
    window.localStorage.removeItem('ismp.login-dark');
  });
});
