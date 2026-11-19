import type { ReactNode } from 'react';

interface StatCardProps {
  label: string;
  value: number;
  hint: string;
  icon: ReactNode;
  tone: 'blue' | 'red' | 'purple' | 'green' | 'amber';
  active?: boolean;
  /** This card's share of all requests (0 to 1): drawn as a thin bar. */
  share?: number;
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
  share,
  onClick,
}: StatCardProps) {
  const percent =
    share === undefined ? null : Math.max(0, Math.min(100, Math.round(share * 100)));

  return (
    <button
      type="button"
      className={`stat-card stat-card--${tone}${active ? ' is-active' : ''}`}
      aria-pressed={active}
      onClick={onClick}
    >
      <span className="stat-card__top">
        <span className="stat-card__icon" aria-hidden="true">
          {icon}
        </span>
        <span className="stat-card__label">{label}</span>
      </span>
      <span className="stat-card__value">{value}</span>
      <span className="stat-card__hint">{hint}</span>
      {percent !== null && (
        <span className="stat-card__meter" aria-hidden="true">
          <span className="stat-card__meter-fill" style={{ width: `${percent}%` }} />
        </span>
      )}
    </button>
  );
}
