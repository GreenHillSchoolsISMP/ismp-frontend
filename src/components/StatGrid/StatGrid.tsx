import type { ReactNode } from 'react';
import './StatGrid.css';

interface StatGridProps {
  children: ReactNode;
  /** Extra class for screens that still scope their own spacing or tests. */
  className?: string;
  /** Accessible name for the group of numbers. */
  label?: string;
}

/** The one responsive grid every group of dashboard numbers sits in. */
export function StatGrid({ children, className, label }: StatGridProps) {
  return (
    <div
      className={['stat-grid', className].filter(Boolean).join(' ')}
      aria-label={label}
    >
      {children}
    </div>
  );
}
