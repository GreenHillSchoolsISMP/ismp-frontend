import React from 'react';
import { createPortal } from 'react-dom';
import type { PanelPlacement } from '../hooks/useHeaderPanel';
import './HeaderPanel.css';

interface HeaderPanelProps {
  open: boolean;
  /** Closes the panel; the hook hands the focus back to the button. */
  onClose: () => void;
  /** The panel element, owned by `useHeaderPanel`. */
  panelRef: React.RefObject<HTMLDivElement | null>;
  panelId: string;
  /** The dialog's accessible name. */
  label: string;
  /** Where the dropdown sits under its button. */
  placement: PanelPlacement | null;
  /** The panel's own class, for whatever it holds. */
  className?: string;
  children: React.ReactNode;
}

/**
 * The frame every header panel is drawn in: the app grid, the account menu, the
 * ⋮ menu and any notifications panel.
 *
 * It is portalled into `<body>` so the header band's own overflow can never
 * clip it, and painted over the sidebar, the bottom navigation and the page
 * behind a dimmed backdrop. At every screen size, phone included, it is a card
 * under the button that opened it — never a full-screen page — with its own
 * scrolling and a cap on its width and height.
 */
export const HeaderPanel: React.FC<HeaderPanelProps> = ({
  open,
  onClose,
  panelRef,
  panelId,
  label,
  placement,
  className,
  children,
}) => {
  if (!open) return null;

  // Placed on the next frame; the first paint must not flash in the corner.
  const style: React.CSSProperties = placement
    ? {
        top: placement.top,
        left: placement.left,
        width: placement.width,
        maxHeight: placement.height,
      }
    : { opacity: 0 };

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
        className={`header-panel${className ? ` ${className}` : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        style={style}
      >
        <div className="header-panel__body">{children}</div>
      </div>
    </>,
    document.body
  );
};
