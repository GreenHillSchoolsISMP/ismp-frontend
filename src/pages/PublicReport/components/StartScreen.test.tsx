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
  const onSettings = vi.fn();
  const utils = render(
    <StartScreen
      onReport={onReport}
      onTrack={onTrack}
      onSettings={onSettings}
    />
  );
  return { ...utils, onReport, onTrack, onSettings };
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

  it('opens the settings from a button below the other two', async () => {
    const user = userEvent.setup();
    const { onSettings, onReport, onTrack } = renderStartScreen();

    const track = screen.getByRole('button', { name: 'Track your report' });
    const settings = screen.getByRole('button', { name: 'Settings' });
    expect(
      track.compareDocumentPosition(settings) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();

    await user.click(settings);

    expect(onSettings).toHaveBeenCalledTimes(1);
    expect(onReport).not.toHaveBeenCalled();
    expect(onTrack).not.toHaveBeenCalled();
  });

  it('lists the reassurance chips', () => {
    const { container } = renderStartScreen();
    const chips = container.querySelectorAll('.pr-chip');

    expect(chips).toHaveLength(3);
    expect(chips[0]).toHaveTextContent('No account needed');
    expect(chips[1]).toHaveTextContent('Anonymous option for sensitive reports');
    expect(chips[2]).toHaveTextContent('Takes a few minutes');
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
