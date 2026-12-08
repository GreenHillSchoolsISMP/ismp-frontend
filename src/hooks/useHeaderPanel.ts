import { useCallback, useEffect, useId, useRef, useState, type RefObject } from 'react';

const FOCUSABLE =
  'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** The closest a panel may come to the edge of the screen. */
const PANEL_EDGE = 8;
/** Between the button's lower edge and the panel's upper edge. */
const PANEL_GAP = 10;
/** No panel is ever wider than this, whatever it holds. */
export const PANEL_MAX_WIDTH = 360;
/** And never taller than this share of the screen. */
export const PANEL_MAX_HEIGHT = 0.7;

export interface PanelPlacement {
  top: number;
  left: number;
  width: number;
  height: number;
}

/**
 * Where a panel anchored to a header button goes.
 *
 * The panels are portalled to `<body>` and fixed to the viewport, so none of
 * them is ever clipped by the band it was opened from; each is placed from its
 * button's box instead. The rule is the same at every screen size: a card under
 * the button, its right edge lined up with the button's, never wider than
 * 360px, never more than 70% of the screen tall, and always at least 8px clear
 * of the edges.
 */
export function placePanel(anchor: HTMLElement, maxWidth: number): PanelPlacement {
  const rect = anchor.getBoundingClientRect();
  const viewport = window.innerWidth;
  const screen = window.innerHeight;

  // The width the screen can give, so the panel is never wider than the screen
  // it sits on however narrow that is.
  const width = Math.min(maxWidth, PANEL_MAX_WIDTH, viewport - PANEL_EDGE * 2);
  // Right edges line up with the button unless that would cross an edge.
  const left = Math.min(
    Math.max(PANEL_EDGE, rect.right - width),
    viewport - width - PANEL_EDGE
  );

  const top = rect.bottom + PANEL_GAP;
  // Taller than 70% of the screen, or taller than the room under the button,
  // and the panel would run off the bottom; it scrolls inside instead.
  const height = Math.max(
    0,
    Math.min(screen * PANEL_MAX_HEIGHT, screen - top - PANEL_EDGE)
  );

  return { top, left, width, height };
}

/**
 * The panels that are open right now, each with the way to close it.
 *
 * Two panels must never be open together: one would sit on the other's
 * backdrop, and the page behind would be frozen twice. A panel registers
 * itself while it is open, and opening any panel closes all the others.
 */
const openPanels = new Set<() => void>();

interface FrozenPage {
  scrollY: number;
  position: string;
  top: string;
  left: string;
  right: string;
  width: string;
  overflow: string;
}

let freezeCount = 0;
let frozenPage: FrozenPage | null = null;

/**
 * Stops the page behind a panel from scrolling, and puts it back exactly where
 * it was.
 *
 * `overflow: hidden` on its own does not hold on iOS Safari: the page still
 * scrolls under the overlay. Fixing the body at its current offset does hold,
 * so the offset is remembered, applied as a negative `top`, and restored on
 * release. A count lets overlapping overlays share one lock instead of one of
 * them unfixing the body under the other.
 */
export function lockPageScroll(): () => void {
  if (typeof document === 'undefined') return () => undefined;

  const { body } = document;
  if (freezeCount === 0) {
    const scrollY = window.scrollY || window.pageYOffset || 0;
    frozenPage = {
      scrollY,
      position: body.style.position,
      top: body.style.top,
      left: body.style.left,
      right: body.style.right,
      width: body.style.width,
      overflow: body.style.overflow,
    };
    body.style.position = 'fixed';
    body.style.top = `-${scrollY}px`;
    body.style.left = '0';
    body.style.right = '0';
    body.style.width = '100%';
    body.style.overflow = 'hidden';
  }
  freezeCount += 1;

  let released = false;
  return () => {
    if (released) return;
    released = true;
    freezeCount = Math.max(0, freezeCount - 1);
    if (freezeCount > 0 || !frozenPage) return;

    const frozen = frozenPage;
    frozenPage = null;
    body.style.position = frozen.position;
    body.style.top = frozen.top;
    body.style.left = frozen.left;
    body.style.right = frozen.right;
    body.style.width = frozen.width;
    body.style.overflow = frozen.overflow;
    // Unfixing the body puts the page back at the top; return to where the
    // reader was before the panel opened.
    window.scrollTo(0, frozen.scrollY);
  };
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

export interface HeaderPanelOptions {
  /** Controlled open state; leave it out and the panel looks after itself. */
  open?: boolean;
  /** Told the state the panel wants, so a controlled caller can store it. */
  onOpenChange?: (open: boolean) => void;
  /**
   * The control that opens the panel, when it is not a button of its own: the
   * menu that opens the app grid on a phone passes its own button here, so the
   * grid is placed under the control that was actually tapped.
   */
  anchorRef?: RefObject<HTMLButtonElement | null>;
}

/**
 * The behaviour every header panel shares: a button that opens it, placement
 * that follows the button, a page frozen behind it, focus moved into the panel
 * and handed back to the button when it closes, Escape and a click outside to
 * close, Tab kept inside, and one panel open at a time.
 *
 * Painting the panel is `HeaderPanel`'s job; this only decides where it goes
 * and what it does.
 *
 * @param maxWidth the widest this panel may be, below the shared 360px cap.
 * @param options controlled open state, or the button the panel hangs from.
 */
export function useHeaderPanel(
  maxWidth: number,
  options: HeaderPanelOptions = {}
): HeaderPanel {
  const [internalOpen, setInternalOpen] = useState(false);
  const [placement, setPlacement] = useState<PanelPlacement | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  // Whether this panel was open a moment ago, so the focus is handed back when
  // it closes and not on the first render.
  const wasOpen = useRef(false);
  const panelId = useId();

  // A panel opened from another control hangs from that control's button.
  const anchorRef = options.anchorRef ?? buttonRef;
  // The refs keep the setters stable, so a caller passing an inline
  // `onOpenChange` cannot re-run the effects on every render.
  const controlled = useRef(options.open);
  controlled.current = options.open;
  const onOpenChange = useRef(options.onOpenChange);
  onOpenChange.current = options.onOpenChange;

  const open = options.open ?? internalOpen;
  const openRef = useRef(open);
  openRef.current = open;

  const apply = useCallback((next: boolean) => {
    if (controlled.current === undefined) setInternalOpen(next);
    onOpenChange.current?.(next);
  }, []);
  const toggle = useCallback(() => apply(!openRef.current), [apply]);
  const close = useCallback(() => apply(false), [apply]);

  // Place the panel, and follow the button while the page scrolls or resizes.
  useEffect(() => {
    if (!open) return undefined;
    const button = anchorRef.current;
    if (!button) return undefined;
    const update = () => setPlacement(placePanel(button, maxWidth));
    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [open, maxWidth, anchorRef]);

  // Only one panel at a time: opening this one closes every other.
  useEffect(() => {
    if (!open) return undefined;
    for (const other of Array.from(openPanels)) other();
    openPanels.add(close);
    return () => {
      openPanels.delete(close);
    };
  }, [open, close]);

  // The page behind the panel must not scroll while it is open.
  useEffect(() => {
    if (!open) return undefined;
    return lockPageScroll();
  }, [open]);

  useEffect(() => {
    if (open) {
      wasOpen.current = true;
      const panel = panelRef.current;
      const first = panel?.querySelector<HTMLElement>(FOCUSABLE);
      (first ?? panel)?.focus();
    } else if (wasOpen.current) {
      wasOpen.current = false;
      // Give the focus back to the button, unless something else has already
      // claimed it — opening another panel closes this one, and that panel's
      // own first control must keep the focus.
      const active = document.activeElement;
      const claimed =
        active !== null &&
        active !== document.body &&
        !anchorRef.current?.contains(active);      if (!claimed && anchorRef.current?.isConnected) anchorRef.current.focus();
    }

    if (!open) return undefined;

    const panel = panelRef.current;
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

    // A press anywhere on the page closes the panel too. The backdrop under
    // the panel catches most of them; this covers the rest.
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (panelRef.current?.contains(target)) return;
      if (anchorRef.current?.contains(target)) return;
      close();
    };

    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [open, close]);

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
