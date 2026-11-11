import {
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';

interface ModalProps {
  /** Id of the element naming the dialog. */
  labelledBy: string;
  /** Id of the element describing the dialog. */
  describedBy?: string;
  /** Narrower box, for single-message pop-ups. */
  small?: boolean;
  /** Extra class on the dialog box, for a pop-up that needs its own width. */
  className?: string;
  /** Escape and a click on the backdrop close the dialog when true. */
  dismissible?: boolean;
  /**
   * Selector for the control that should take the caret on opening. Without
   * one the dialog itself is focused, which is the right place for a message.
   */
  autoFocusSelector?: string;
  onClose?: () => void;
  children: ReactNode;
}

const FOCUSABLE = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

/**
 * The public page's own dialog. It is portalled to the document body so it
 * covers the sidebar and the mobile drawer, keeps Tab inside itself, and puts
 * focus back where it came from when it closes.
 */
export function Modal({
  labelledBy,
  describedBy,
  small = false,
  className,
  dismissible = false,
  autoFocusSelector,
  onClose,
  children,
}: ModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  // Captured once: the target belongs to this opening, so a later prop change
  // must not move the caret out of whatever the person is typing in.
  const [initialFocus] = useState(autoFocusSelector);

  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const target = initialFocus
      ? dialogRef.current?.querySelector<HTMLElement>(initialFocus)
      : null;
    (target ?? dialogRef.current)?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
      if (opener?.isConnected) opener.focus();
    };
  }, [initialFocus]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        // A dialog that cannot be dismissed still swallows Escape, so nothing
        // behind it reacts while it is open.
        event.preventDefault();
        if (dismissible) closeRef.current?.();
        return;
      }

      if (event.key !== 'Tab') return;
      const dialog = dialogRef.current;
      if (!dialog) return;

      const items = Array.from(
        dialog.querySelectorAll<HTMLElement>(FOCUSABLE)
      );

      if (items.length === 0) {
        event.preventDefault();
        dialog.focus();
        return;
      }

      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;

      if (event.shiftKey && (active === first || active === dialog)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [dismissible]);

  const handleBackdrop = (event: MouseEvent<HTMLDivElement>) => {
    if (!dismissible) return;
    if (event.target === event.currentTarget) closeRef.current?.();
  };

  return createPortal(
    // The portal lands outside `.gh-brand`, so the overlay carries the class
    // itself to keep the public palette and type while it is open.
    <div className="pr-modal-wrap gh-brand" onClick={handleBackdrop}>
      <div
        className={[small ? 'pr-modal pr-modal-small' : 'pr-modal', className]
          .filter(Boolean)
          .join(' ')}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        tabIndex={-1}
        ref={dialogRef}
      >
        {children}
      </div>
    </div>,
    document.body
  );
}
