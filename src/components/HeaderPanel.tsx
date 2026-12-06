import React from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useMediaQuery } from '../hooks/useMediaQuery';
import type { PanelPlacement } from '../hooks/useHeaderPanel';
import './HeaderPanel.css';

/** The width below which a panel is a sheet rather than a dropdown. */
export const SHEET_QUERY = '(max-width: 599px)';

interface HeaderPanelProps {
  open: boolean;
  /** Closes the panel; the hook hands the focus back to the button. */
  onClose: () => void;
  /** The panel element, owned by `useHeaderPanel`. */
  panelRef: React.RefObject<HTMLDivElement | null>;
  panelId: string;
  /** Shown in the sheet's header row on a phone. */
  title: string;
  /** The dialog's accessible name. */
  label: string;
  /** Where the dropdown sits under its button. */
  placement: PanelPlacement | null;
  /** The panel's own class, for whatever it holds. */
  className?: string;
  children: React.ReactNode;
}

/**
 * The frame every header panel is drawn in: the app grid, the account menu and
 * any notifications panel.
 *
 * It is portalled into `<body>` so the header band's own overflow can never
 * clip it, and painted over the sidebar, the bottom navigation and the page
 * behind a dimmed backdrop. Under 600px it is a full-screen sheet with a
 * header row and its own scrolling; from 600px up it is the dropdown under its
 * button, still with its own scrolling and a cap on its height.
 */
export const HeaderPanel: React.FC<HeaderPanelProps> = ({
  open,
  onClose,
  panelRef,
  panelId,
  title,
  label,
  placement,
  className,
  children,
}) => {
  // The sheet is a phone layout, so only a phone gets its header row.
  const sheet = useMediaQuery(SHEET_QUERY);

  if (!open) return null;

  // On a phone the stylesheet owns the sheet's size: an inline `top`/`left`
  // would win over its full-screen rules, so no placement is applied there.
  const style: React.CSSProperties | undefined = sheet
    ? undefined
    : placement
      ? { top: placement.top, left: placement.left, width: placement.width }
      : // Placed on the next frame; the first paint must not flash in the corner.
        { opacity: 0 };

  return createPortal(
    <>
      <div
        className="header-panel__backdrop"
        aria-hidden="true"
        onMouseDown={(event) => {
          if (event.target === event.currentTarget) onClose();
        }}
      />
      <div
        ref={panelRef}
        id={panelId}
        className={`header-panel${sheet ? ' header-panel--sheet' : ''}${
          className ? ` ${className}` : ''
        }`}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        style={style}
      >
        {sheet && (
          <div className="header-panel__head">
            <p className="header-panel__title">{title}</p>
            <button
              type="button"
              className="header-panel__close"
              aria-label="Close"
              onClick={onClose}
            >
              <X size={20} aria-hidden="true" />
            </button>
          </div>
        )}
        <div className="header-panel__body">{children}</div>
      </div>
    </>,
    document.body
  );
};
