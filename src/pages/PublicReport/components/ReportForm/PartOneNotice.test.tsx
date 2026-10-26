import { render, screen, cleanup, act } from '@testing-library/react';
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { PartOneNotice } from './PartOneNotice';

/** Moves the countdown on by whole seconds, one render at a time. */
function tick(seconds: number) {
  for (let step = 0; step < seconds; step += 1) {
    act(() => {
      vi.advanceTimersByTime(1000);
    });
  }
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('PartOneNotice', () => {
  it('announces that part 1 is complete', () => {
    render(<PartOneNotice onDone={vi.fn()} />);

    expect(
      screen.getByRole('heading', { level: 2, name: 'Part 1 complete' })
    ).toHaveAttribute('id', 'pr-m-t');
    expect(screen.getByText(/remaining fields in part 2/)).toHaveAttribute(
      'id',
      'pr-m-d'
    );
  });

  it('has no buttons at all', () => {
    render(<PartOneNotice onDone={vi.fn()} />);

    expect(screen.queryByRole('button')).toBeNull();
  });

  it('tells screen readers that part 2 opens by itself', () => {
    render(<PartOneNotice onDone={vi.fn()} />);

    expect(
      screen.getByText('Part 2 opens automatically in 5 seconds.')
    ).toHaveClass('sr-only');
  });

  it('starts the ring full at five seconds', () => {
    const { container } = render(<PartOneNotice onDone={vi.fn()} />);

    expect(screen.getByText('5')).toBeInTheDocument();
    expect(container.querySelector('.pr-timer')).toHaveAttribute(
      'data-seconds-left',
      '5'
    );
    expect(
      (container.querySelector('.pr-tr-fg') as SVGCircleElement).style
        .strokeDashoffset
    ).toBe('0');
  });

  it('counts down one second at a time and drains the ring', () => {
    const { container } = render(<PartOneNotice onDone={vi.fn()} />);
    const ring = container.querySelector('.pr-tr-fg') as SVGCircleElement;

    tick(1);
    expect(screen.getByText('4')).toBeInTheDocument();
    expect(ring.style.strokeDashoffset).toBe('20');

    tick(2);
    expect(screen.getByText('2')).toBeInTheDocument();
    expect(ring.style.strokeDashoffset).toBe('60');
  });

  it('tells the caller once the countdown ends', () => {
    const onDone = vi.fn();
    render(<PartOneNotice onDone={onDone} />);

    tick(4);
    expect(onDone).not.toHaveBeenCalled();

    tick(1);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('does not call the caller back after it is gone', () => {
    const onDone = vi.fn();
    const { unmount } = render(<PartOneNotice onDone={onDone} />);

    unmount();
    tick(6);

    expect(onDone).not.toHaveBeenCalled();
  });
});
