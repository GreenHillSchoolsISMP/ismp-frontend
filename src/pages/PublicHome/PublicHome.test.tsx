import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import PublicHome from './PublicHome';

/*
 * The public page is the heavy one and has its own tests; here it is a marker,
 * so the test can tell "the public page was shown" from "the workspace was
 * chosen".
 */
vi.mock('../PublicReport/PublicReport', () => ({
  default: () => <div>public report page</div>,
}));

const WORKSPACE = 'https://auth.test/workspaces';

const original = window.location;
const replace = vi.fn();

function renderHome() {
  return render(
    <MemoryRouter>
      <PublicHome />
    </MemoryRouter>
  );
}

describe('PublicHome after signing out', () => {
  beforeEach(() => {
    replace.mockReset();
    vi.stubEnv('VITE_SSO_ENABLED', 'true');
    vi.stubEnv('VITE_AUTH_WORKSPACE_URL', WORKSPACE);
    // Nobody is signed in: the session question is answered "no".
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ signed_in: false }) }))
    );
    Object.defineProperty(window, 'location', {
      value: { ...original, replace, assign: vi.fn() },
      configurable: true,
      writable: true,
    });
  });

  afterEach(() => {
    Object.defineProperty(window, 'location', {
      value: original,
      configurable: true,
      writable: true,
    });
    window.sessionStorage.clear();
    window.localStorage.clear();
    cleanup();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('goes to the workspace when the tab has just signed out', () => {
    window.sessionStorage.setItem('ismp.signed_out', '1');

    renderHome();

    expect(replace).toHaveBeenCalledWith(WORKSPACE);
    expect(screen.queryByText('public report page')).not.toBeInTheDocument();
    // Used up: a later visit to the home page is an ordinary visit.
    expect(window.sessionStorage.getItem('ismp.signed_out')).toBeNull();
  });

  it('shows the public page to an ordinary visitor', async () => {
    renderHome();

    expect(await screen.findByText('public report page')).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });
});
