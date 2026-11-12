import { useEffect, useRef, type MouseEvent } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

interface PhotoViewerProps {
  /** The address of the picture to show. */
  src: string;
  /** The file name, shown under the picture. */
  name: string;
  onClose: () => void;
}

/**
 * A full-size look at one photo, over whatever is open (the review pop-up
 * included). The X, Escape, or a click outside the picture takes the person
 * straight back to where they were.
 */
export function PhotoViewer({ src, name, onClose }: PhotoViewerProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();

    // Caught before anything underneath: Escape closes the photo only, not
    // the pop-up behind it, and Tab stays on the X.
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onCloseRef.current();
      } else if (event.key === 'Tab') {
        event.preventDefault();
        event.stopPropagation();
        closeRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);

    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      if (opener?.isConnected) opener.focus();
    };
  }, []);

  const handleBackdrop = (event: MouseEvent<HTMLDivElement>) => {
    event.stopPropagation();
    if (event.target === event.currentTarget) onClose();
  };

  return createPortal(
    <div
      className="photo-viewer"
      role="dialog"
      aria-modal="true"
      aria-label={`Photo: ${name}`}
      onClick={handleBackdrop}
    >
      <button
        type="button"
        className="photo-viewer-close"
        ref={closeRef}
        onClick={(event) => {
          event.stopPropagation();
          onClose();
        }}
        aria-label="Close photo"
        title="Close"
      >
        <X size={22} aria-hidden="true" />
      </button>
      <figure className="photo-viewer-figure">
        <img src={src} alt={name} className="photo-viewer-img" />
        <figcaption className="photo-viewer-caption">{name}</figcaption>
      </figure>
    </div>,
    document.body
  );
}
