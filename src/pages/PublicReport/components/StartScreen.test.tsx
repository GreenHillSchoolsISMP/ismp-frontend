import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { CornerPhoto, PhotoCollage, StartScreen } from './StartScreen';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function renderStartScreen() {
  const onReport = vi.fn();
  const onTrack = vi.fn();
  const utils = render(<StartScreen onReport={onReport} onTrack={onTrack} />);
  return { ...utils, onReport, onTrack };
}

describe('StartScreen', () => {
  it('labels the screen with its main heading', () => {
    const { container } = renderStartScreen();
    const section = container.querySelector('section');

    expect(section).toHaveAttribute('aria-labelledby', 'pr-start-heading');
    expect(screen.getByRole('heading', { level: 1 })).toHaveAttribute(
      'id',
      'pr-start-heading'
    );
  });

  it('introduces the service in the eyebrow and lead', () => {
    const { container } = renderStartScreen();

    expect(container.querySelector('.pr-eyebrow')).toHaveTextContent(
      'GreenHill Schools · Public reporting'
    );
    expect(container.querySelector('.pr-lead')).toHaveTextContent(
      'For parents, guardians, visitors and our community.'
    );
  });

  it('starts the report flow from the primary button', async () => {
    const user = userEvent.setup();
    const { onReport, onTrack } = renderStartScreen();

    await user.click(screen.getByRole('button', { name: /Report an incident/ }));

    expect(onReport).toHaveBeenCalledTimes(1);
    expect(onTrack).not.toHaveBeenCalled();
  });

  it('opens the tracking flow from the secondary button', async () => {
    const user = userEvent.setup();
    const { onReport, onTrack } = renderStartScreen();

    await user.click(screen.getByRole('button', { name: 'Track your report' }));

    expect(onTrack).toHaveBeenCalledTimes(1);
    expect(onReport).not.toHaveBeenCalled();
  });

  it('lists the reassurance chips and the drop-down chip', () => {
    const { container } = renderStartScreen();
    const chips = container.querySelectorAll('.pr-chip');

    expect(chips).toHaveLength(3);
    expect(chips[0]).toHaveTextContent('No account needed');
    expect(chips[1]).toHaveTextContent('About the system');
    expect(chips[2]).toHaveTextContent('Takes a few minutes');
  });

  it('opens "About the system" in place, below the chips', async () => {
    const user = userEvent.setup();
    const { container } = renderStartScreen();
    const chip = screen.getByRole('button', { name: /About the system/ });
    const panel = document.getElementById('pr-about-system') as HTMLElement;

    expect(chip).toHaveAttribute('aria-controls', 'pr-about-system');
    expect(chip).toHaveAttribute('aria-expanded', 'false');
    expect(panel).toHaveAttribute('aria-hidden', 'true');
    expect(panel).toHaveAttribute('inert');
    expect(screen.queryByRole('button', { name: 'How it works' })).toBeNull();

    await user.click(chip);

    expect(chip).toHaveAttribute('aria-expanded', 'true');
    expect(panel).toHaveClass('open');
    expect(panel).not.toHaveAttribute('inert');
    expect(container.querySelector('.pr-chips + .pr-drop')).toBe(panel);
    expect(screen.getByRole('button', { name: 'How it works' })).toHaveAttribute(
      'aria-expanded',
      'true'
    );
  });

  it('closes "About the system" from the chip again', async () => {
    const user = userEvent.setup();
    renderStartScreen();
    const chip = screen.getByRole('button', { name: /About the system/ });

    await user.click(chip);
    await user.click(chip);

    expect(chip).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('button', { name: 'How it works' })).toBeNull();
  });

  it('closes "About the system" with Escape and returns the caret to the chip', async () => {
    const user = userEvent.setup();
    renderStartScreen();
    const chip = screen.getByRole('button', { name: /About the system/ });

    await user.click(chip);
    await user.click(screen.getByRole('button', { name: 'Your privacy' }));
    await user.keyboard('{Escape}');

    expect(chip).toHaveAttribute('aria-expanded', 'false');
    expect(chip).toHaveFocus();
    expect(screen.queryByRole('button', { name: 'Your privacy' })).toBeNull();
  });

  it('opens and closes "About the system" from the keyboard', async () => {
    const user = userEvent.setup();
    renderStartScreen();
    const chip = screen.getByRole('button', { name: /About the system/ });

    chip.focus();
    await user.keyboard('{Enter}');
    expect(chip).toHaveAttribute('aria-expanded', 'true');

    await user.keyboard(' ');
    expect(chip).toHaveAttribute('aria-expanded', 'false');
  });
});

describe('PhotoCollage', () => {
  it('stays out of the accessibility tree', () => {
    const { container } = render(<PhotoCollage />);
    const collage = container.querySelector('.pr-collage');

    expect(collage).toHaveAttribute('aria-hidden', 'true');
    expect(collage?.querySelectorAll('img')).toHaveLength(2);
  });

  it('reassures the reporter about routing', () => {
    const { container } = render(<PhotoCollage />);

    expect(container.querySelector('.pr-float')).toHaveTextContent(
      'Sent to the right team'
    );
  });
});

describe('CornerPhoto', () => {
  it('renders the decorative rings and dots behind the copy', () => {
    const { container } = render(<CornerPhoto />);
    const photo = container.querySelector('.pr-sidephoto');

    expect(photo).toHaveAttribute('aria-hidden', 'true');
    expect(photo?.querySelector('.pr-sp-ring')).not.toBeNull();
    expect(photo?.querySelector('.pr-sp-ring2')).not.toBeNull();
    expect(photo?.querySelectorAll('.pr-sp-dot')).toHaveLength(2);
  });

  it('uses a decorative image without alternative text', () => {
    const { container } = render(<CornerPhoto />);
    const image = container.querySelector('.pr-sp-img img');

    expect(image).not.toBeNull();
    expect(image).toHaveAttribute('alt', '');
  });
});
