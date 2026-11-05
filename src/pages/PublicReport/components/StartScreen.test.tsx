import { useState } from 'react';
import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { DEFAULT_PUBLIC_SETTINGS, type PublicSettings } from '../settings';
import { CornerPhoto, PhotoCollage, StartScreen } from './StartScreen';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  window.localStorage.clear();
});

function renderStartScreen() {
  const onReport = vi.fn();
  const onTrack = vi.fn();
  const onChange = vi.fn();

  function Harness() {
    const [settings, setSettings] = useState<PublicSettings>(DEFAULT_PUBLIC_SETTINGS);
    return (
      <StartScreen
        onReport={onReport}
        onTrack={onTrack}
        settings={settings}
        onChange={(patch) => {
          onChange(patch);
          setSettings((current) => ({ ...current, ...patch }));
        }}
      />
    );
  }

  const utils = render(<Harness />);
  return { ...utils, onReport, onTrack, onChange };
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

  it('lists the reassurance chip and the drop-down chips', () => {
    const { container } = renderStartScreen();
    const chips = container.querySelectorAll('.pr-chip');

    expect(chips).toHaveLength(3);
    expect(chips[0]).toHaveTextContent('No account needed');
    expect(chips[1]).toHaveTextContent('About the system');
    expect(chips[2]).toHaveTextContent('Settings');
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

  it('opens "Settings" in place, below the chips', async () => {
    const user = userEvent.setup();
    const { container } = renderStartScreen();
    const chip = screen.getByRole('button', { name: 'Settings' });
    const panel = document.getElementById('pr-settings') as HTMLElement;

    expect(chip).toHaveAttribute('aria-controls', 'pr-settings');
    expect(chip).toHaveAttribute('aria-expanded', 'false');
    expect(panel).toHaveAttribute('aria-hidden', 'true');
    expect(panel).toHaveAttribute('inert');
    expect(screen.queryByRole('group', { name: 'Appearance' })).toBeNull();

    await user.click(chip);

    expect(chip).toHaveAttribute('aria-expanded', 'true');
    expect(panel).toHaveClass('open');
    expect(panel).not.toHaveAttribute('inert');
    expect(container.querySelector('#pr-settings')).toBe(panel);
    expect(screen.getByRole('group', { name: 'Appearance' })).toBeInTheDocument();
  });

  it('keeps the settings working in the drop-down', async () => {
    const user = userEvent.setup();
    const { onChange } = renderStartScreen();

    await user.click(screen.getByRole('button', { name: 'Settings' }));
    await user.click(screen.getByRole('radio', { name: 'Navy' }));

    expect(onChange).toHaveBeenCalledWith({ appearance: 'navy' });
    expect(screen.getByRole('radio', { name: 'Navy' })).toBeChecked();
  });

  it('closes "Settings" from the chip again', async () => {
    const user = userEvent.setup();
    renderStartScreen();
    const chip = screen.getByRole('button', { name: 'Settings' });

    await user.click(chip);
    await user.click(chip);

    expect(chip).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('group', { name: 'Appearance' })).toBeNull();
  });

  it('closes "Settings" with Escape and returns the caret to the chip', async () => {
    const user = userEvent.setup();
    renderStartScreen();
    const chip = screen.getByRole('button', { name: 'Settings' });

    await user.click(chip);
    await user.click(screen.getByRole('button', { name: 'Forget my last ticket number' }));
    await user.keyboard('{Escape}');

    expect(chip).toHaveAttribute('aria-expanded', 'false');
    expect(chip).toHaveFocus();
    expect(screen.queryByRole('group', { name: 'Appearance' })).toBeNull();
  });

  it('opens and closes "Settings" from the keyboard', async () => {
    const user = userEvent.setup();
    renderStartScreen();
    const chip = screen.getByRole('button', { name: 'Settings' });

    chip.focus();
    await user.keyboard('{Enter}');
    expect(chip).toHaveAttribute('aria-expanded', 'true');

    await user.keyboard(' ');
    expect(chip).toHaveAttribute('aria-expanded', 'false');
  });

  it('keeps only one drop-down open at a time', async () => {
    const user = userEvent.setup();
    renderStartScreen();
    const about = screen.getByRole('button', { name: /About the system/ });
    const settings = screen.getByRole('button', { name: 'Settings' });

    await user.click(about);
    expect(about).toHaveAttribute('aria-expanded', 'true');

    await user.click(settings);
    expect(about).toHaveAttribute('aria-expanded', 'false');
    expect(settings).toHaveAttribute('aria-expanded', 'true');
    expect(screen.queryByRole('button', { name: 'How it works' })).toBeNull();
    expect(screen.getByRole('group', { name: 'Appearance' })).toBeInTheDocument();

    await user.click(about);
    expect(about).toHaveAttribute('aria-expanded', 'true');
    expect(settings).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('group', { name: 'Appearance' })).toBeNull();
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
