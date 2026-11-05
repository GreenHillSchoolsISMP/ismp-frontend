import { render, screen, cleanup } from '@testing-library/react';
import { describe, it, expect, afterEach } from 'vitest';
import { ProgressBar } from './ProgressBar';

afterEach(cleanup);

describe('ProgressBar', () => {
  it('names the part and how many of the five details are in', () => {
    render(<ProgressBar part={1} filled={2} total={5} />);

    expect(
      screen.getByText('Part 1 of 2 · 2 of 5 fields complete')
    ).toBeInTheDocument();
    expect(screen.getByText('40%')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute(
      'aria-label',
      'Form progress'
    );
  });

  it('exposes the percentage to assistive technology', () => {
    render(<ProgressBar part={1} filled={3} total={5} />);

    const bar = screen.getByRole('progressbar');
    expect(bar).toHaveAttribute('aria-valuemin', '0');
    expect(bar).toHaveAttribute('aria-valuemax', '100');
    expect(bar).toHaveAttribute('aria-valuenow', '60');
  });

  it('takes its percentage from the total it is given', () => {
    render(<ProgressBar part={1} filled={2} total={4} />);

    expect(
      screen.getByText('Part 1 of 2 · 2 of 4 fields complete')
    ).toBeInTheDocument();
    expect(screen.getByText('50%')).toBeInTheDocument();
  });

  it('runs navy to blue during part 1', () => {
    const { container } = render(<ProgressBar part={1} filled={1} total={5} />);

    expect(container.querySelector('.pr-pbar-fill')).toHaveClass('pr-pbar-p1');
    expect(container.querySelector('.pr-pbar-fill')).toHaveStyle({
      width: '20%',
    });
  });

  it('runs blue to gold during part 2', () => {
    const { container } = render(<ProgressBar part={2} filled={4} total={5} />);

    expect(container.querySelector('.pr-pbar-fill')).toHaveClass('pr-pbar-p2');
  });

  it('turns green once all five details are in', () => {
    const { container } = render(<ProgressBar part={2} filled={5} total={5} />);

    expect(container.querySelector('.pr-pbar-fill')).toHaveClass(
      'pr-pbar-full'
    );
    expect(screen.getByText('100%')).toBeInTheDocument();
  });

  it('shows no captions under the bar', () => {
    const { container } = render(<ProgressBar part={1} filled={1} total={5} />);

    expect(container.querySelector('.pr-pbar-parts')).toBeNull();
    expect(container.textContent).not.toMatch(/Details|Contact/);
  });
});
