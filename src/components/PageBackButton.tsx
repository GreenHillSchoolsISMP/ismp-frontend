import { ArrowLeft } from 'lucide-react';
import './PageBackButton.css';

interface PageBackButtonProps {
  onClick: () => void;
  /** What the button says. */
  label?: string;
}

/**
 * The "Back" button that sits in its own row under a page's navy banner. It is
 * only as wide as its words, so it never stretches across the page.
 */
export function PageBackButton({ onClick, label = 'Back' }: PageBackButtonProps) {
  return (
    <button type="button" className="page-back" onClick={onClick}>
      <ArrowLeft size={15} aria-hidden="true" />
      {label}
    </button>
  );
}

export default PageBackButton;
