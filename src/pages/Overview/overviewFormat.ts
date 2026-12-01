import type { ActivityPoint, NeededState, OverviewScope } from '../../api/overview';

/** "Good morning", "Good afternoon" or "Good evening" by the hour of the day. */
export function greeting(date: Date = new Date()): string {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

/** The first name of a full name, or a fallback when there is none. */
export function firstName(fullName: string | undefined, fallback = 'there'): string {
  const first = (fullName ?? '').trim().split(/\s+/)[0];
  return first || fallback;
}

/** Where the numbers come from, in words: "ICT · Kibuli". */
export function scopeLabel(scope: OverviewScope | undefined): string {
  if (!scope) return '';
  return `${scope.department ?? 'All departments'} · ${scope.campus ?? 'All campuses'}`;
}

/** A round top for the chart's scale, so the lines never touch the edge. */
export function niceMax(highest: number): number {
  if (highest <= 5) return 5;
  if (highest <= 10) return 10;
  const step = highest <= 50 ? 5 : highest <= 200 ? 10 : 50;
  return Math.ceil(highest / step) * step;
}

export interface ChartGeometry {
  width: number;
  height: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export const CHART: ChartGeometry = { width: 640, height: 220, left: 36, right: 14, top: 14, bottom: 28 };

/** The x and y of a point on the chart, in its own units. */
export function plot(index: number, count: number, value: number, top: number): { x: number; y: number } {
  const inner = CHART.width - CHART.left - CHART.right;
  const high = CHART.height - CHART.top - CHART.bottom;
  const x = CHART.left + (count <= 1 ? inner / 2 : (inner * index) / (count - 1));
  const y = CHART.top + high - (top ? (value / top) * high : 0);
  return { x, y };
}

export function linePoints(points: readonly ActivityPoint[], key: 'received' | 'completed', top: number): string {
  return points
    .map((point, index) => {
      const spot = plot(index, points.length, point[key], top);
      return `${spot.x},${spot.y}`;
    })
    .join(' ');
}

/** Which x labels to print: every one for a week, about six for a month. */
export function labelEvery(count: number): number {
  return count <= 8 ? 1 : Math.ceil(count / 6);
}

export const NEEDED_LABELS: Record<NeededState, string> = {
  overdue: 'Overdue',
  soon: 'Soon',
  later: 'Later',
  none: 'No date',
};

export const shortDate = (iso: string | null): string =>
  iso ? new Date(iso).toLocaleDateString([], { day: 'numeric', month: 'short' }) : 'Not set';

export const shortTime = (iso: string | null): string =>
  iso ? new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '';

/** The colours of the donut, biggest slice first. */
export const MIX_COLOURS = ['#1d4ed8', '#f4c644', '#6d28d9', '#7fb9cf', '#cbd5e1', '#94a3b8'];

/** The donut as a CSS gradient. An empty month is a plain grey ring. */
export function donutGradient(items: readonly { percent: number }[]): string {
  const total = items.reduce((sum, item) => sum + item.percent, 0);
  if (total <= 0) return '#e2e8f0';
  let at = 0;
  const stops = items.map((item, index) => {
    const from = at;
    at += (item.percent / total) * 100;
    return `${MIX_COLOURS[index % MIX_COLOURS.length]} ${from}% ${at}%`;
  });
  return `conic-gradient(${stops.join(', ')})`;
}
