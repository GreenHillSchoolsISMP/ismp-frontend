import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Inbox } from 'lucide-react';
import { StatCard } from './StatCard';

afterEach(cleanup);

describe('StatCard', () => {
  it('renders a card without a click handler as a plain, non-interactive tile', () => {
    render(
      <StatCard
        label="SLA BREACHES"
        value={3}
        subtitle="Past their deadline · last 30 days"
        icon={Inbox}
        tone="rose"
      />
    );

    const card = screen.getByTestId('stat-sla-breaches');
    expect(card.tagName).toBe('ARTICLE');
    expect(card).toHaveTextContent('SLA BREACHES');
    expect(card).toHaveTextContent('3');
    expect(card).toHaveTextContent('Past their deadline · last 30 days');
    expect(card).not.toHaveClass('stat-tile--interactive');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(card).not.toHaveAttribute('aria-pressed');
  });

  it('renders a card with a click handler as a button that calls it', () => {
    const onClick = vi.fn();
    render(
      <StatCard
        label="RESOLVED"
        value={4}
        icon={Inbox}
        tone="green"
        onClick={onClick}
        selected={false}
      />
    );

    const card = screen.getByRole('button', { name: /RESOLVED/ });
    expect(card).toHaveClass('stat-tile', 'stat-tile--interactive');
    expect(card).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(card);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('marks a selected filter card as pressed', () => {
    render(
      <StatCard label="CLOSED" value={2} icon={Inbox} tone="purple" onClick={() => {}} selected />
    );

    const card = screen.getByRole('button', { name: /CLOSED/ });
    expect(card).toHaveAttribute('aria-pressed', 'true');
    expect(card).toHaveClass('stat-tile--selected');
  });

  it('keeps the icon decorative', () => {
    render(<StatCard label="PENDING" value={1} icon={Inbox} />);

    const card = screen.getByTestId('stat-pending');
    const icon = card.querySelector('.stat-tile__icon');
    expect(icon).toHaveAttribute('aria-hidden', 'true');
  });
});
