import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { MoreMenu } from './MoreMenu';
import { ThemeProvider } from '../context/ThemeContext';

function renderMenu(onSettingsSelect = vi.fn()) {
  render(
    <ThemeProvider>
      <MoreMenu onSettingsSelect={onSettingsSelect} />
    </ThemeProvider>
  );
  return { onSettingsSelect };
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('MoreMenu', () => {
  it('is a labelled menu button that starts closed', () => {
    renderMenu();

    const trigger = screen.getByRole('button', { name: 'More options' });
    expect(trigger).toHaveAttribute('aria-haspopup', 'menu');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('opens on click and focuses the first item', async () => {
    const user = userEvent.setup();
    renderMenu();

    await user.click(screen.getByRole('button', { name: 'More options' }));

    expect(screen.getByRole('button', { name: 'More options' })).toHaveAttribute(
      'aria-expanded',
      'true'
    );
    expect(screen.getByRole('menuitem', { name: /settings/i })).toHaveFocus();
  });

  it('walks the items with the arrow keys, wrapping at both ends', async () => {
    const user = userEvent.setup();
    renderMenu();

    await user.click(screen.getByRole('button', { name: 'More options' }));
    const settings = screen.getByRole('menuitem', { name: /settings/i });
    const theme = screen.getByRole('menuitem', { name: /theme/i });

    await user.keyboard('{ArrowDown}');
    expect(theme).toHaveFocus();

    await user.keyboard('{ArrowDown}');
    expect(settings).toHaveFocus();

    await user.keyboard('{ArrowUp}');
    expect(theme).toHaveFocus();

    await user.keyboard('{Home}');
    expect(settings).toHaveFocus();

    await user.keyboard('{End}');
    expect(theme).toHaveFocus();
  });

  it('closes on Escape and returns focus to the trigger', async () => {
    const user = userEvent.setup();
    renderMenu();

    const trigger = screen.getByRole('button', { name: 'More options' });
    await user.click(trigger);
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('menu')).toBeNull();
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveFocus();
  });

  it('closes on Tab so focus can leave the menu', async () => {
    const user = userEvent.setup();
    renderMenu();

    await user.click(screen.getByRole('button', { name: 'More options' }));
    await user.keyboard('{Tab}');

    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('runs the Settings action and puts focus back on the trigger', async () => {
    const user = userEvent.setup();
    const { onSettingsSelect } = renderMenu();

    const trigger = screen.getByRole('button', { name: 'More options' });
    await user.click(trigger);
    await user.click(screen.getByRole('menuitem', { name: /settings/i }));

    expect(onSettingsSelect).toHaveBeenCalledTimes(1);
    expect(trigger).toHaveFocus();
  });

  it('closes when a pointer goes down outside the menu', async () => {
    const user = userEvent.setup();
    render(
      <ThemeProvider>
        <div>
          <MoreMenu />
          <button type="button">Outside</button>
        </div>
      </ThemeProvider>
    );

    await user.click(screen.getByRole('button', { name: 'More options' }));
    expect(screen.getByRole('menu')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Outside' }));
    expect(screen.queryByRole('menu')).toBeNull();
  });
});
