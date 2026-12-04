import type { ReactNode } from 'react';

interface StatCardProps {
  label: string;
  value: number;
  hint: string;
  icon: ReactNode;
  tone: 'blue' | 'red' | 'purple' | 'green' | 'amber' | 'slate';
  active?: boolean;
  onClick: () => void;
}

/** Clickable summary tile that also applies the matching status filter. */
export function StatCard({
  label,
  value,
  hint,
  icon,
  tone,
  active = false,
  onClick,
}: StatCardProps) {
  return (
    <button
      type="button"
      className={`stat-card stat-card--${tone}${active ? ' is-active' : ''}`}
      aria-pressed={active}
      onClick={onClick}
    >
      <span className="stat-card__top">
        <span className="stat-card__label">{label}</span>
        <span className="stat-card__icon" aria-hidden="true">
          {icon}
        </span>
      </span>
      <span className="stat-card__value">{value}</span>
      <span className="stat-card__hint">{hint}</span>
    </button>
  );
}
