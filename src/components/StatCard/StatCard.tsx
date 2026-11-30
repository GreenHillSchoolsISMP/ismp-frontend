import type { LucideIcon } from 'lucide-react';
import './StatCard.css';

/** The accent colours the dashboards use on their tiles. */
export type StatTone = 'blue' | 'rose' | 'amber' | 'green' | 'purple' | 'slate';

export interface StatCardProps {
  label: string;
  value: string | number;
  /** Small line under the number, for the period or a short explanation. */
  subtitle?: string;
  icon: LucideIcon;
  tone?: StatTone;
  /**
   * Turns the card into a button. Leave it out for a card that only reports a
   * number: those render as a non-interactive article and never lift on hover.
   */
  onClick?: () => void;
  /** Pressed state of a card that filters a list. Ignored without onClick. */
  selected?: boolean;
  testId?: string;
}

const slug = (label: string) => label.trim().toLowerCase().replace(/\s+/g, '-');

/**
 * One number on a dashboard. The Action Queue tile is the reference design: a
 * tone-coloured left edge, a tinted icon square, a big number and a short label.
 */
export const StatCard = ({
  label,
  value,
  subtitle,
  icon: Icon,
  tone = 'blue',
  onClick,
  selected,
  testId,
}: StatCardProps) => {
  const className = [
    'stat-tile',
    `stat-tile--${tone}`,
    onClick ? 'stat-tile--interactive' : '',
    onClick && selected ? 'stat-tile--selected' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const content = (
    <>
      <span className="stat-tile__body">
        <span className="stat-tile__label">{label}</span>
        <span className="stat-tile__value">{value}</span>
        {subtitle ? <span className="stat-tile__subtitle">{subtitle}</span> : null}
      </span>
      <span className="stat-tile__icon" aria-hidden="true">
        <Icon size={20} strokeWidth={1.9} />
      </span>
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        className={className}
        onClick={onClick}
        aria-pressed={selected}
        data-testid={testId ?? `stat-${slug(label)}`}
      >
        {content}
      </button>
    );
  }

  return (
    <article className={className} data-testid={testId ?? `stat-${slug(label)}`}>
      {content}
    </article>
  );
};
