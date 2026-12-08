import { cleanup, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { Inbox, Ticket, UserRound } from 'lucide-react';
import { afterEach, describe, expect, it } from 'vitest';
import { StatCard } from '../StatCard/StatCard';
import { StatGrid } from './StatGrid';

afterEach(cleanup);

/**
 * jsdom has no layout engine, so the responsive contract is checked against the
 * stylesheets themselves, the way SideNav and BottomNav are.
 */
function readCss(file: string): string {
  const self = decodeURIComponent(import.meta.url.replace(/^file:\/\//, ''));
  const dir = self.slice(0, self.lastIndexOf('/')).replace(/^\/(?=[A-Za-z]:)/, '');
  return readFileSync(`${dir}/${file}`, 'utf8').replace(/\r\n/g, '\n');
}

const gridCss = readCss('StatGrid.css');
const cardCss = readCss('../StatCard/StatCard.css');

/** The declarations of one rule, so an assertion cannot match a neighbour. */
function rule(css: string, selector: string): string {
  const start = css.indexOf(`\n${selector} {`);
  expect(start, `${selector} must exist`).toBeGreaterThan(-1);
  return css.slice(start, css.indexOf('}', start) + 1);
}

/** The body of one media query block, matched with its braces. */
function mediaBlock(css: string, query: string): string {
  const start = css.indexOf(`@media ${query} {`);
  expect(start, `${query} must exist`).toBeGreaterThan(-1);
  let depth = 0;
  for (let index = css.indexOf('{', start); index < css.length; index += 1) {
    if (css[index] === '{') depth += 1;
    if (css[index] === '}') {
      depth -= 1;
      if (depth === 0) return css.slice(start, index + 1);
    }
  }
  throw new Error(`${query} is not closed`);
}

const threeCards = () => (
  <StatGrid className="odd-group" label="Odd group">
    <StatCard icon={Ticket} label="Unassigned" value={0} tone="rose" />
    <StatCard icon={Inbox} label="In progress" value={4} tone="amber" />
    <StatCard icon={UserRound} label="Resolved" value={12} tone="green" />
  </StatGrid>
);

describe('StatGrid', () => {
  it('is two columns from 320px, three from 768px and four from 1200px', () => {
    const base = rule(gridCss, '.stat-grid');
    expect(base).toContain('display: grid');
    expect(base).toContain('grid-template-columns: repeat(2, minmax(0, 1fr))');
    expect(base).toContain('gap: 12px');

    const tablet = mediaBlock(gridCss, '(min-width: 768px)');
    expect(tablet).toContain('grid-template-columns: repeat(3, minmax(0, 1fr))');
    expect(tablet).toContain('gap: 16px');

    const laptop = mediaBlock(gridCss, '(min-width: 1200px)');
    expect(laptop).toContain('grid-template-columns: repeat(4, minmax(0, 1fr))');

    // The bug was a single-column override on narrow screens.
    expect(gridCss).not.toContain('grid-template-columns: 1fr');
  });

  it('never stretches an odd last card across both columns', () => {
    expect(gridCss).not.toContain(':last-child');
    expect(gridCss).not.toContain('grid-column: 1 / -1');
  });

  it('owns the columns, so no page stylesheet can force one column', () => {
    // The review wizard used to stack its three numbers below 520px.
    const review = readCss('../../pages/CampusActionOfficer/ReviewWizard.css');
    expect(rule(review, '.rv-stats')).not.toContain('grid-template-columns');
    expect(mediaBlock(review, '(max-width: 520px)')).not.toContain('.rv-stats');
  });

  it('renders one group with the caller class and a shrinking tile rule', () => {
    const { container } = render(threeCards());

    const grids = container.querySelectorAll('.stat-grid');
    expect(grids).toHaveLength(1);
    expect(grids[0]).toHaveClass('odd-group');
    expect(grids[0]).toHaveAttribute('aria-label', 'Odd group');
    expect(screen.getAllByRole('article')).toHaveLength(3);
    expect(rule(gridCss, '.stat-grid > *')).toContain('min-width: 0');
  });

  it('keeps three tiles as three direct children, so the last stays half width', () => {
    const { container } = render(threeCards());
    const grid = container.querySelector('.stat-grid') as HTMLElement;

    expect(grid.children).toHaveLength(3);
    expect(Array.from(grid.children).every((child) => child.classList.contains('stat-tile'))).toBe(
      true
    );
  });
});

describe('StatCard on phones', () => {
  const phones = () => mediaBlock(cardCss, '(max-width: 639px)');

  it('uses the compact tile: 12px padding, 32px icon, coloured edge kept', () => {
    const body = phones();
    expect(body).toContain('.stat-tile {');
    expect(body).toContain('padding: 12px');
    expect(body).toContain('width: 32px');
    expect(body).toContain('height: 32px');
    expect(body).toContain('svg');

    // The tone edge stays on every screen.
    expect(rule(cardCss, '.stat-tile::before')).toContain('background: var(--tone)');
  });

  it('lets the label and the hint wrap instead of cutting them off', () => {
    const body = phones();
    expect(body).toContain('font-size: 11px');
    expect(body).toContain('font-size: 12px');

    // A clamp hides the end of a long label such as "CUSTOMER SATISFACTION"
    // once the tile is half a phone wide.
    expect(body).not.toContain('line-clamp');
    expect(body).not.toContain('overflow: hidden');
    expect(body).toContain('overflow-wrap: anywhere');
  });

  it('keeps a 26px number on the phone and leaves the laptop look alone', () => {
    expect(phones()).toContain('font-size: 26px');
    expect(rule(cardCss, '.stat-tile')).toContain('padding: 20px');
    expect(rule(cardCss, '.stat-tile__value')).toContain('font-size: 34px');
  });
});
