import { useCallback, useEffect, useId, useRef, useState, type RefObject } from 'react';

const FOCUSABLE =
  'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

const PANEL_MARGIN = 12;
const PANEL_GAP = 10;
/** Below this width a panel is a full-width sheet instead of a dropdown. */
export const NARROW_VIEWPORT = 600;

export interface PanelPlacement {
  top: number;
  left: number;
  width: number;
}

/**
 * Where a panel anchored to a header button goes.
 *
 * The panels live in the header band, which clips its own overflow, so each is
 * fixed to the viewport and placed from the button's box instead of being
 * nested inside it. On a phone the panel is the full width of the screen.
 */
export function placePanel(anchor: HTMLElement, maxWidth: number): PanelPlacement {
  const rect = anchor.getBoundingClientRect();
  const viewport = window.innerWidth;
  const top = rect.bottom + PANEL_GAP;
  if (viewport < NARROW_VIEWPORT) {
    return { top, left: 0, width: viewport };
  }
  const width = Math.min(maxWidth, viewport - PANEL_MARGIN * 2);
  const left = Math.min(
    Math.max(PANEL_MARGIN, rect.right - width),
    viewport - width - PANEL_MARGIN
  );
  return { top, left, width };
}

export interface HeaderPanel {
  open: boolean;
  toggle: () => void;
  /** Closes the panel and hands the focus back to its button. */
  close: () => void;
  placement: PanelPlacement | null;
  buttonRef: RefObject<HTMLButtonElement | null>;
  panelRef: RefObject<HTMLDivElement | null>;
  panelId: string;
  /** Wires the panel to its button, for the `aria-*` attributes. */
  buttonProps: {
    'aria-expanded': boolean;
    'aria-controls': string | undefined;
    'aria-haspopup': 'dialog';
  };
}

/**
 * The behaviour every header panel shares: a button that opens it, placement
 * that follows the button, focus moved into the panel, Escape and an outside
 * click to close, and Tab kept inside while it is open.
 *
 * @param maxWidth the panel's width on a pointer-sized screen.
 */
export function useHeaderPanel(maxWidth: number): HeaderPanel {
  const [open, setOpen] = useState(false);
  const [placement, setPlacement] = useState<PanelPlacement | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const panelId = useId();

  const toggle = useCallback(() => setOpen((current) => !current), []);
  const dismiss = useCallback(() => setOpen(false), []);
  const close = useCallback(() => {
    setOpen(false);
    buttonRef.current?.focus();
  }, []);

  // Place the panel, and follow the button while the page scrolls or resizes.
  useEffect(() => {
    if (!open) return undefined;
    const button = buttonRef.current;
    if (!button) return undefined;
    const update = () => setPlacement(placePanel(button, maxWidth));
    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [open, maxWidth]);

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

    // A click outside closes it but leaves the focus where the person put it.
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (panelRef.current?.contains(target)) return;
      if (buttonRef.current?.contains(target)) return;
      dismiss();
    };

    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [open, close, dismiss]);

  return {
    open,
    toggle,
    close,
    placement,
    buttonRef,
    panelRef,
    panelId,
    buttonProps: {
      'aria-expanded': open,
      'aria-controls': open ? panelId : undefined,
      'aria-haspopup': 'dialog',
    },
  };
}
