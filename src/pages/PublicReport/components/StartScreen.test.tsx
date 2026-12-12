import { render, screen, cleanup, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { CornerPhoto, PhotoCollage, StartScreen } from './StartScreen';
import { DEFAULT_PUBLIC_SETTINGS, LAST_TICKET_KEY, readStoredValue } from '../settings';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  window.localStorage.clear();
});

function renderStartScreen() {
  const onReport = vi.fn();
  const onTrack = vi.fn();
  const onStaffSignIn = vi.fn();
  const onChange = vi.fn();
  const utils = render(
    <StartScreen
      onReport={onReport}
      onTrack={onTrack}
      onStaffSignIn={onStaffSignIn}
      settings={DEFAULT_PUBLIC_SETTINGS}
      onChange={onChange}
    />
  );
  return { ...utils, onReport, onTrack, onStaffSignIn, onChange };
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
      'GreenHill Holdings · Public reporting'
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

  it('offers staff sign-in beside the main action', async () => {
    const user = userEvent.setup();
    const { onStaffSignIn } = renderStartScreen();

    await user.click(
      screen.getByRole('button', { name: /Are you staff\? Sign in/ })
    );

    expect(onStaffSignIn).toHaveBeenCalledTimes(1);
  });

  it('shows the three chips in the agreed order', () => {
    const { container } = renderStartScreen();
    const chips = Array.from(container.querySelectorAll('.pr-chip'));

    expect(chips).toHaveLength(3);
    expect(chips.map((chip) => chip.textContent?.trim())).toEqual([
      'No account needed',
      'About the system',
      'Settings',
    ]);
  });

  it('opens About as a pop-up with three tabs, one topic at a time', async () => {
    const user = userEvent.setup();
    renderStartScreen();

    await user.click(screen.getByRole('button', { name: 'About the system' }));

    const dialog = screen.getByRole('dialog', { name: 'About the system' });
    expect(dialog).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'How it works' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
    expect(screen.getByRole('tabpanel')).toHaveTextContent(
      'Choose what the incident is about.'
    );

    await user.click(screen.getByRole('tab', { name: 'Questions' }));
    expect(screen.getByText('Who can see my report?')).toBeInTheDocument();
    expect(screen.queryByText('Choose what the incident is about.')).toBeNull();

    await user.click(screen.getByRole('tab', { name: 'Your privacy' }));
    expect(screen.getByRole('tabpanel')).toHaveTextContent(
      'Data Protection and Privacy Act, 2019'
    );
  });

  it('moves between About tabs with the arrow keys', async () => {
    const user = userEvent.setup();
    renderStartScreen();

    await user.click(screen.getByRole('button', { name: 'About the system' }));
    expect(screen.getByRole('tab', { name: 'How it works' })).toHaveFocus();

    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Questions' })).toHaveFocus();
    expect(screen.getByRole('tab', { name: 'Questions' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
    await user.keyboard('{End}');
    expect(screen.getByRole('tab', { name: 'Your privacy' })).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'How it works' })).toHaveFocus();
  });

  it('closes the About pop-up with Close, Escape or the backdrop, returning focus', async () => {
    const user = userEvent.setup();
    renderStartScreen();
    const about = screen.getByRole('button', { name: 'About the system' });

    await user.click(about);
    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(about).toHaveFocus();

    await user.click(about);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();

    await user.click(about);
    const wrap = document.querySelector('.pr-modal-wrap') as HTMLElement;
    await user.click(wrap);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('keeps the About pop-up to information only', async () => {
    const user = userEvent.setup();
    renderStartScreen();

    await user.click(screen.getByRole('button', { name: 'About the system' }));
    const dialog = screen.getByRole('dialog');

    expect(
      within(dialog).queryByRole('button', { name: /Report an incident/ })
    ).toBeNull();
    expect(
      within(dialog).queryByRole('button', { name: 'Track your report' })
    ).toBeNull();
  });

  it('opens Settings as a pop-up and closes it with Close, Escape or the backdrop', async () => {
    const user = userEvent.setup();
    renderStartScreen();
    const settings = screen.getByRole('button', { name: 'Settings' });

    await user.click(settings);
    expect(screen.getByRole('dialog', { name: 'Settings' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Appearance' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(settings).toHaveFocus();

    await user.click(settings);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(settings).toHaveFocus();

    await user.click(settings);
    await user.click(document.querySelector('.pr-modal-wrap') as HTMLElement);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('keeps Settings focused on appearance, text size and forgetting the last ticket', async () => {
    const user = userEvent.setup();
    const { onChange } = renderStartScreen();
    const settings = screen.getByRole('button', { name: 'Settings' });

    await user.click(settings);

    expect(screen.getByRole('group', { name: 'Appearance' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Text size' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'About' })).toBeNull();

    await user.click(screen.getByRole('radio', { name: 'Navy' }));
    expect(onChange).toHaveBeenCalledWith({ appearance: 'navy' });
    await user.click(screen.getByRole('radio', { name: 'Large' }));
    expect(onChange).toHaveBeenCalledWith({ textSize: 'large' });

    window.localStorage.setItem(LAST_TICKET_KEY, 'INC-20261028-0016');
    await user.click(
      screen.getByRole('button', { name: 'Forget my last ticket number' })
    );
    expect(readStoredValue(LAST_TICKET_KEY)).toBeNull();
    expect(screen.getByRole('status')).toHaveTextContent(
      'Last ticket number forgotten.'
    );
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
