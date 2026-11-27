import { renderHook, waitFor, act } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The four landing pages are replaced by fakes whose arrival the test
 * controls, so "the page's code has arrived" is something we can wait for.
 */
const pages = vi.hoisted(() => {
  const gate = { release: () => {}, loads: [] as string[], fail: false };
  const arrive = (name: string) => async () => {
    gate.loads.push(name);
    await new Promise<void>((resolve) => {
      const previous = gate.release;
      gate.release = () => {
        previous();
        resolve();
      };
    });
    if (gate.fail) throw new Error('chunk failed');
    return {};
  };
  return { gate, arrive };
});

vi.mock('./pages/Home/Home', async () => {
  await pages.arrive('home')();
  return { default: () => null };
});
vi.mock('./pages/SupervisorDashboard', async () => {
  await pages.arrive('dashboard')();
  return { SupervisorDashboard: () => null };
});
vi.mock('./pages/CampusActionOfficer', async () => {
  await pages.arrive('officer')();
  return { CampusActionOfficer: () => null };
});
vi.mock('./pages/Admindashboard/Admindashboard', async () => {
  await pages.arrive('admin')();
  return { Admindashboard: () => null };
});

import { landingLoader, loadHome, useWorkspaceReady } from './routePreload';

beforeEach(() => {
  pages.gate.release = () => {};
  pages.gate.loads = [];
  pages.gate.fail = false;
});

afterEach(() => {
  vi.useRealTimers();
});

describe('landingLoader', () => {
  it('sends each role to the page it lands on', () => {
    expect(landingLoader('/staff', 'Staff')).toBe(loadHome);
    expect(landingLoader('/staff', 'Administrator')).not.toBe(loadHome);
    expect(landingLoader('/staff', 'Administrator')).toBe(landingLoader('/admin', 'Staff'));
    expect(landingLoader('/staff', 'Campus Action Officer')).toBe(landingLoader('/officer', 'Staff'));
    expect(landingLoader('/staff', 'Department Supervisor')).toBe(landingLoader('/dashboard', 'Staff'));
  });

  it('has nothing to fetch for any other page', () => {
    expect(landingLoader('/requests/INC-1', 'Staff')).toBeUndefined();
    expect(landingLoader('/admin/catalogue', 'Administrator')).toBeUndefined();
    expect(landingLoader('/report-incident/2', 'Staff')).toBeUndefined();
  });
});

describe('useWorkspaceReady', () => {
  it('waits for the landing page code, then says ready', async () => {
    const { result } = renderHook(() => useWorkspaceReady(true, 'Staff', '/staff'));

    expect(result.current).toBe(false);
    await waitFor(() => expect(pages.gate.loads).toEqual(['home']));
    // Still waiting: the code has not arrived.
    expect(result.current).toBe(false);

    await act(async () => pages.gate.release());
    await waitFor(() => expect(result.current).toBe(true));
  });

  it('fetches the page of the person\'s role when they arrive at /staff', async () => {
    const { result } = renderHook(() => useWorkspaceReady(true, 'Administrator', '/staff'));

    await waitFor(() => expect(pages.gate.loads).toEqual(['admin']));
    await act(async () => pages.gate.release());
    await waitFor(() => expect(result.current).toBe(true));
  });

  it('does nothing until the person is signed in', async () => {
    const { result } = renderHook(() => useWorkspaceReady(false, 'Staff', '/staff'));

    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(result.current).toBe(false);
    expect(pages.gate.loads).toEqual([]);
  });

  it('is ready at once for a page with nothing to fetch', async () => {
    const { result } = renderHook(() =>
      useWorkspaceReady(true, 'Staff', '/requests/INC-1')
    );

    await waitFor(() => expect(result.current).toBe(true));
    expect(pages.gate.loads).toEqual([]);
  });

  it('opens anyway if the download fails', async () => {
    pages.gate.fail = true;
    // (A page not loaded by an earlier test: a loaded module is not fetched twice.)
    const { result } = renderHook(() =>
      useWorkspaceReady(true, 'Department Supervisor', '/staff')
    );

    await waitFor(() => expect(pages.gate.loads).toEqual(['dashboard']));
    await act(async () => pages.gate.release());
    await waitFor(() => expect(result.current).toBe(true));
  });

  it('does not wait longer than the limit for a slow download', async () => {
    const { result } = renderHook(() =>
      useWorkspaceReady(true, 'Campus Action Officer', '/staff', 40)
    );

    expect(result.current).toBe(false);
    // The code never arrives, but the app opens once the limit passes.
    await waitFor(() => expect(result.current).toBe(true));
    // Release so the pending import does not outlive the test.
    pages.gate.release();
  });

  it('stays ready afterwards, whatever page is opened next', async () => {
    const { result, rerender } = renderHook(
      ({ path }) => useWorkspaceReady(true, 'Staff', path),
      { initialProps: { path: '/requests/INC-1' } }
    );
    await waitFor(() => expect(result.current).toBe(true));

    rerender({ path: '/staff' });

    expect(result.current).toBe(true);
    expect(pages.gate.loads).toEqual([]);
  });
});
