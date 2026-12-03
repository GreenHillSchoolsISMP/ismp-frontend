import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { ExternalLink, Grid3x3 } from 'lucide-react';
import { useUser } from '../context/UserContext';
import { authWorkspaceUrl } from '../api/workspace';
import { availableSystems } from '../data/systems';
import './AppSwitcher.css';

const FOCUSABLE =
  'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Width of the panel on a pointer-sized screen; phones get the full width. */
const PANEL_WIDTH = 320;
const PANEL_MARGIN = 12;
const PANEL_GAP = 10;
const NARROW_VIEWPORT = 600;

interface PanelPlacement {
  top: number;
  left: number;
  width: number;
}

/**
 * The switcher sits in the header band, which clips its own overflow, so the
 * panel is fixed to the viewport and placed from the button's box each time
 * that box can have moved.
 */
function placePanel(button: HTMLElement): PanelPlacement {
  const rect = button.getBoundingClientRect();
  const viewport = window.innerWidth;
  const top = rect.bottom + PANEL_GAP;
  if (viewport < NARROW_VIEWPORT) {
    return {
      top,
      left: PANEL_MARGIN,
      width: viewport - PANEL_MARGIN * 2,
    };
  }
  const width = Math.min(PANEL_WIDTH, viewport - PANEL_MARGIN * 2);
  const left = Math.min(
    Math.max(PANEL_MARGIN, rect.right - width),
    viewport - width - PANEL_MARGIN
  );
  return { top, left, width };
}

/**
 * The app switcher: a grid of the GreenHill systems this account may open, as
 * reported by the session, plus the workspace itself.
 *
 * The panel closes on Escape and on a click outside it, keeps Tab inside while
 * it is open, and turns into a full-width sheet on a phone.
 */
export const AppSwitcher: React.FC = () => {
  const { isLoggedIn, systems } = useUser();
  const [open, setOpen] = useState(false);
  const [placement, setPlacement] = useState<PanelPlacement | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const panelId = useId();

  const tiles = availableSystems(systems);
  const workspace = authWorkspaceUrl();
  // `pick=1` says the workspace was opened on purpose: it must not jump on to
  // the system this account used last.
  const workspaceHref = workspace
    ? `${workspace}${workspace.includes('?') ? '&' : '?'}pick=1`
    : '';

  const close = useCallback(() => {
    setOpen(false);
    buttonRef.current?.focus();
  }, []);

  // Place the panel, and follow the button while the page scrolls or resizes.
  useEffect(() => {
    if (!open) return undefined;
    const button = buttonRef.current;
    if (!button) return undefined;
    const update = () => setPlacement(placePanel(button));
    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const panel = panelRef.current;
    const first = panel?.querySelector<HTMLElement>(FOCUSABLE);
    (first ?? panel)?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
        return;
      }
      if (event.key !== 'Tab' || !panel) return;
      const focusable = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (focusable.length === 0) return;
      const firstEl = focusable[0];
      const lastEl = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === firstEl) {
        event.preventDefault();
        lastEl.focus();
      } else if (!event.shiftKey && document.activeElement === lastEl) {
        event.preventDefault();
        firstEl.focus();
      }
    };

    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (panelRef.current?.contains(target)) return;
      if (buttonRef.current?.contains(target)) return;
      setOpen(false);
    };

    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [open, close]);

  // Nothing to offer: no session, no systems and no workspace address.
  if (!isLoggedIn || (tiles.length === 0 && !workspaceHref)) return null;

  return (
    <div className="app-switcher">
      <button
        ref={buttonRef}
        type="button"
        className="app-header__icon-btn app-switcher__btn"
        aria-label={open ? 'Close app switcher' : 'Open app switcher'}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen((current) => !current)}
      >
        <Grid3x3 size={20} aria-hidden="true" />
      </button>

      {open && (
        <div
          ref={panelRef}
          id={panelId}
          className="app-switcher__panel"
          role="dialog"
          aria-label="GreenHill apps"
          tabIndex={-1}
          style={
            placement
              ? {
                  top: placement.top,
                  left: placement.left,
                  width: placement.width,
                }
              : undefined
          }
        >
          {tiles.length > 0 && (
            <ul className="app-switcher__grid">
              {tiles.map((tile) =>
                tile.current ? (
                  <li key={tile.id}>
                    <div
                      className="app-switcher__tile app-switcher__tile--current"
                      aria-current="page"
                      title={tile.name}
                    >
                      <img className="app-switcher__logo" src={tile.logo} alt="" />
                      <span className="app-switcher__name">{tile.id}</span>
                      <span className="app-switcher__here">You&rsquo;re here</span>
                    </div>
                  </li>
                ) : (
                  <li key={tile.id}>
                    <a
                      className="app-switcher__tile"
                      href={tile.url}
                      title={tile.name}
                      aria-label={`${tile.name} (${tile.id})`}
                    >
                      <img className="app-switcher__logo" src={tile.logo} alt="" />
                      <span className="app-switcher__name">{tile.id}</span>
                    </a>
                  </li>
                )
              )}
            </ul>
          )}

          {workspaceHref && (
            <a className="app-switcher__workspace" href={workspaceHref}>
              <ExternalLink size={15} aria-hidden="true" />
              GreenHill Workspace
            </a>
          )}
        </div>
      )}
    </div>
  );
};
