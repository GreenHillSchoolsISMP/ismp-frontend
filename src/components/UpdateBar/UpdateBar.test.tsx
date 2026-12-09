import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UPDATE_CHECK_INTERVAL_MS } from '../../hooks/useServiceWorkerUpdate';
import { UpdateBar } from './UpdateBar';

type Handler = () => void;

interface WorkerStub {
  container: ServiceWorkerContainer;
  registration: { update: ReturnType<typeof vi.fn> };
  /** What the browser does when a worker takes control of the page. */
  controlChange: () => void;
}

let restoreLocation: () => void = () => undefined;

/**
 * jsdom has no service worker and cannot navigate, so both are replaced here:
 * a container that hands the page to the new worker on demand, and a location
 * that only counts reloads.
 */
function installWorker({ controlled = true } = {}): WorkerStub {
  const handlers = new Map<string, Set<Handler>>();
  const registration = { update: vi.fn(async () => undefined) };
  const container = {
    controller: controlled ? ({} as ServiceWorker) : null,
    register: vi.fn(async () => registration),
    addEventListener: (type: string, handler: Handler) => {
      const set = handlers.get(type) ?? new Set<Handler>();
      set.add(handler);
      handlers.set(type, set);
    },
    removeEventListener: (type: string, handler: Handler) => {
      handlers.get(type)?.delete(handler);
    },
  };

  Object.defineProperty(navigator, 'serviceWorker', {
    value: container,
    configurable: true,
    writable: true,
  });

  return {
    container: container as unknown as ServiceWorkerContainer,
    registration,
    controlChange: () => {
      for (const handler of Array.from(handlers.get('controllerchange') ?? [])) handler();
    },
  };
}

/** Lets the registration promise, and the update check that follows it, run. */
async function settle(): Promise<void> {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

/** The bar lives inside the router in the app, so the tests give it one too. */
function renderBar({ enabled = true }: { enabled?: boolean } = {}) {
  return render(
    <MemoryRouter>
      <UpdateBar enabled={enabled} />
    </MemoryRouter>
  );
}

let goToRequests: () => void = () => undefined;

function Screens() {
  const go = useNavigate();
  goToRequests = () => go('/requests');

  return (
    <>
      <UpdateBar enabled />
      <Routes>
        <Route path="/" element={<p>Home screen</p>} />
        <Route path="/requests" element={<p>Requests screen</p>} />
      </Routes>
    </>
  );
}

function renderBarWithScreens() {
  goToRequests = () => undefined;

  return render(
    <MemoryRouter initialEntries={['/']}>
      <Screens />
      <SearchField />
    </MemoryRouter>
  );
}

/** A page-wide field that is still on screen while the screens change. */
function SearchField() {
  const [search, setSearch] = useState('');
  return (
    <label>
      Search
      <input value={search} onChange={(event) => setSearch(event.target.value)} />
    </label>
  );
}

let reload: ReturnType<typeof vi.fn>;

beforeEach(() => {
  reload = vi.fn();
  const original = window.location;
  Object.defineProperty(window, 'location', {
    value: { ...original, reload },
    configurable: true,
    writable: true,
  });
  restoreLocation = () => {
    Object.defineProperty(window, 'location', {
      value: original,
      configurable: true,
      writable: true,
    });
  };
  window.sessionStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  restoreLocation();
  document.body.innerHTML = '';
  delete (navigator as unknown as { serviceWorker?: ServiceWorkerContainer }).serviceWorker;
});

describe('UpdateBar update checks', () => {
  it('asks for a new worker on open, on return to the tab and every 15 minutes', async () => {
    vi.useFakeTimers();
    const worker = installWorker();

    renderBar();
    await settle();
    // Opening the app is a check in its own right.
    expect(worker.registration.update).toHaveBeenCalledTimes(1);

    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(worker.registration.update).toHaveBeenCalledTimes(2);

    act(() => {
      window.dispatchEvent(new Event('focus'));
    });
    expect(worker.registration.update).toHaveBeenCalledTimes(3);

    act(() => {
      vi.advanceTimersByTime(UPDATE_CHECK_INTERVAL_MS - 1);
    });
    expect(worker.registration.update).toHaveBeenCalledTimes(3);

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(worker.registration.update).toHaveBeenCalledTimes(4);
  });

  it('registers nothing when the check is off, as in development', async () => {
    const worker = installWorker();

    renderBar({ enabled: false });
    await settle();

    expect(worker.container.register).not.toHaveBeenCalled();
    expect(worker.registration.update).not.toHaveBeenCalled();
  });
});

describe('UpdateBar hand-over', () => {
  it('does not reload when the first worker claims a page that had none', async () => {
    const worker = installWorker({ controlled: false });

    renderBar();
    await settle();

    // This is the install, not a new build: there is nothing newer to show.
    act(() => worker.controlChange());
    expect(reload).not.toHaveBeenCalled();
    expect(screen.queryByText('A new version is available')).toBeNull();
  });

  it('reloads once when a new worker takes control and nothing is being typed', async () => {
    const worker = installWorker();

    renderBar();
    await settle();

    act(() => worker.controlChange());
    expect(reload).toHaveBeenCalledTimes(1);

    // A second hand-over on the same page must not reload it again. The stub
    // never navigates away, so this stands in for a browser still on the old
    // page when the next worker arrives.
    act(() => worker.controlChange());
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('keeps the typed input and offers the reload instead', async () => {
    const user = userEvent.setup();
    const worker = installWorker();
    renderBar();
    await settle();

    const field = document.createElement('input');
    document.body.append(field);
    await user.type(field, 'Half a description');

    act(() => worker.controlChange());

    expect(reload).not.toHaveBeenCalled();
    expect(screen.getByText('A new version is available')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Reload' }));
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('reloads again once the user moves to another screen', async () => {
    const user = userEvent.setup();
    const worker = installWorker();
    renderBarWithScreens();
    await settle();

    // Typed into a field that stays on screen, so only the route change can
    // clear it.
    await user.type(screen.getByLabelText('Search'), 'Ada');
    await act(async () => {
      goToRequests();
    });
    expect(await screen.findByText('Requests screen')).toBeInTheDocument();

    act(() => worker.controlChange());

    expect(reload).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('A new version is available')).toBeNull();
  });

  it('shows the bar instead of reloading twice in a row', async () => {
    // What a reload this soon after the last one looks like on the next page.
    window.sessionStorage.setItem('ismp.sw.autoReloadAt', String(Date.now()));
    const worker = installWorker();

    renderBar();
    await settle();

    act(() => worker.controlChange());
    expect(reload).not.toHaveBeenCalled();
    expect(screen.getByText('A new version is available')).toBeInTheDocument();
  });
});
