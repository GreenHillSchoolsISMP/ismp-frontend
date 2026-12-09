import { useCallback, useEffect, useRef, useState } from 'react';
import {
  hasUnsavedInput as pageHasUnsavedInput,
  trackUnsavedInput,
} from '../utils/unsavedInput';

export const SERVICE_WORKER_URL = '/sw.js';

/** How often an app left open asks the server whether a newer build exists. */
export const UPDATE_CHECK_INTERVAL_MS = 15 * 60 * 1000;

/**
 * A second reload this soon after the last one means the worker is being
 * replaced again and again; the page stops reloading itself and shows the bar
 * instead, so a broken deploy cannot trap the app in a reload loop.
 */
const RELOAD_GUARD_KEY = 'ismp.sw.autoReloadAt';
const RELOAD_GUARD_MS = 30 * 1000;

export interface UseServiceWorkerUpdateOptions {
  /** Off in development: the dev server must never be cached by a worker. */
  enabled?: boolean;
  intervalMs?: number;
  hasUnsavedInput?: () => boolean;
}

export interface ServiceWorkerUpdate {
  /** A new build took over but the page kept its input, so it asks first. */
  updateReady: boolean;
  reload: () => void;
}

/**
 * Keeps the installed app on the newest build.
 *
 * The worker is registered here rather than at startup so that the same effect
 * owns the registration, the update checks and the hand-over. A worker that
 * takes control of a page that already had one is a new build; when nothing is
 * being typed the page reloads itself straight away, and when the user is
 * halfway through a form it shows the bar from `updateReady` instead.
 */
export function useServiceWorkerUpdate(
  options: UseServiceWorkerUpdateOptions = {}
): ServiceWorkerUpdate {
  const {
    enabled = import.meta.env.PROD,
    intervalMs = UPDATE_CHECK_INTERVAL_MS,
    hasUnsavedInput = pageHasUnsavedInput,
  } = options;
  const [updateReady, setUpdateReady] = useState(false);
  const reloading = useRef(false);

  const reload = useCallback(() => {
    if (reloading.current) return;
    reloading.current = true;
    window.location.reload();
  }, []);

  useEffect(() => {
    if (!enabled) return undefined;
    const container = navigator.serviceWorker;
    if (!container) return undefined;

    let registration: ServiceWorkerRegistration | undefined;
    let cancelled = false;
    // Typing is recorded from the moment the page opens: by the time a new
    // worker takes over it is far too late to start listening.
    const stopTracking = trackUnsavedInput();
    // A page that already had a controller was served by a worker, so the next
    // hand-over is a new build. On a first visit the worker claims the page
    // itself and there is nothing to reload.
    let controlled = Boolean(container.controller);

    const checkForUpdate = () => {
      if (cancelled || !registration) return;
      // A failed check is not worth telling anyone about: the next one, or the
      // next navigation, will try again.
      registration.update().catch(() => {});
    };

    const onVisibilityChange = () => {
      if (!document.hidden) checkForUpdate();
    };

    const onControllerChange = () => {
      if (!controlled) {
        controlled = true;
        return;
      }
      if (hasUnsavedInput() || !canAutoReload()) {
        setUpdateReady(true);
        return;
      }
      markAutoReload();
      reload();
    };

    container.addEventListener('controllerchange', onControllerChange);
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('focus', checkForUpdate);
    const timer = window.setInterval(checkForUpdate, intervalMs);

    container
      .register(SERVICE_WORKER_URL)
      .then((registered) => {
        if (cancelled) return;
        registration = registered;
        // The app has just opened: ask now instead of waiting for the timer, so
        // a browser holding an old worker picks up the deploy it missed.
        checkForUpdate();
      })
      .catch(() => {
        // An installable app is a bonus; failing to register must never break the page.
      });

    return () => {
      cancelled = true;
      container.removeEventListener('controllerchange', onControllerChange);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('focus', checkForUpdate);
      window.clearInterval(timer);
      stopTracking();
    };
  }, [enabled, intervalMs, hasUnsavedInput, reload]);

  return { updateReady, reload };
}

function canAutoReload(now = Date.now()): boolean {
  try {
    const last = Number(window.sessionStorage.getItem(RELOAD_GUARD_KEY) || 0);
    return !last || now - last > RELOAD_GUARD_MS;
  } catch {
    // Storage can be blocked; reloading is still better than staying stale.
    return true;
  }
}

function markAutoReload(now = Date.now()): void {
  try {
    window.sessionStorage.setItem(RELOAD_GUARD_KEY, String(now));
  } catch {
    // Nothing to remember it with; the guard is a safety net, not a requirement.
  }
}
