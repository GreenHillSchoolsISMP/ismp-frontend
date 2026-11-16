import React from 'react';
import type { LucideIcon } from 'lucide-react';

export type MetricTone = 'blue' | 'rose' | 'amber' | 'green';

interface MetricCardProps {
  title: string;
  value: number | string;
  trend?: string;
  trendType?: 'up' | 'down';
  /** A plain note under the number, for cards that have no trend to show. */
  caption?: string;
  icon: LucideIcon;
  tone?: MetricTone;
  accent?: 'default' | 'danger';
}

export const MetricCard: React.FC<MetricCardProps> = ({
  title,
  value,
  trend,
  trendType,
  caption,
  icon: Icon,
  tone = 'blue',
  accent = 'default',
}) => (
  <div className="gh-metric" data-testid={`metric-${title.replace(/\s+/g, '-').toLowerCase()}`}>
    <div>
      <p className="gh-metric-title">{title}</p>
      <p className={`gh-metric-value ${accent === 'danger' ? 'danger' : ''}`}>{value}</p>
        {trend && trendType && (
        <p className={`gh-metric-trend ${trendType}`}>
          {trendType === 'up' ? '↑' : '↓'} {trend}
        </p>
      )}
      {caption && <p className="gh-metric-caption">{caption}</p>}
    </div>
    <span className={`gh-metric-icon ${tone}`}>
      <Icon size={20} strokeWidth={1.9} aria-hidden="true" />
    </span>
  </div>
);