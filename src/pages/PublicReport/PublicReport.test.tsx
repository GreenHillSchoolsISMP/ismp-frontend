import { render, screen, cleanup, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, afterEach, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import App from '../../App';
import { apiClient } from '../../api/client';
import { installApiMock } from '../../test/apiMock';
import PublicReport from './PublicReport';

function renderPublicReport() {
  return render(
    <MemoryRouter initialEntries={['/report']}>
      <PublicReport />
    </MemoryRouter>
  );
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('PublicReport layout shell', () => {
  it('renders one full-screen brand surface', () => {
    const { container } = renderPublicReport();
    const shell = container.querySelector('.gh-brand.pr-app');
    expect(shell).not.toBeNull();
    expect(container.querySelectorAll('main')).toHaveLength(1);
  });

  it('renders the decorative curves as hidden decoration', () => {
    const { container } = renderPublicReport();
    const deco = container.querySelector('svg.pr-deco');
    expect(deco).not.toBeNull();
    expect(deco).toHaveAttribute('aria-hidden', 'true');
    expect(deco?.querySelectorAll('path')).toHaveLength(3);
  });

  it('renders the stage that will host the screens', () => {
    const { container } = renderPublicReport();
    const stage = container.querySelector('.pr-stage');
    expect(stage).not.toBeNull();
    expect(stage?.closest('.pr-main')).not.toBeNull();
  });

  it('needs no staff providers to render', () => {
    expect(() => renderPublicReport()).not.toThrow();
  });
});

describe('Public report drawer', () => {
  it('keeps the menu closed until the top bar button is used', async () => {
    const user = userEvent.setup();
    const { container } = renderPublicReport();

    const toggle = screen.getByRole('button', { name: 'Open menu' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(toggle).toHaveAttribute('aria-controls', 'public-report-sidebar');
    expect(screen.getByLabelText('Menu and information')).not.toHaveClass('open');
    expect(container.querySelector('.pr-scrim')).toBeNull();

    await user.click(toggle);

    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByLabelText('Menu and information')).toHaveClass('open');
    expect(container.querySelector('.pr-scrim')).not.toBeNull();
  });

  it('closes the drawer with the close button and returns focus to the menu', async () => {
    const user = userEvent.setup();
    renderPublicReport();
    const toggle = screen.getByRole('button', { name: 'Open menu' });

    await user.click(toggle);
    await user.click(screen.getByRole('button', { name: 'Close menu' }));

    expect(screen.getByLabelText('Menu and information')).not.toHaveClass('open');
    expect(toggle).toHaveFocus();
  });

  it('closes the drawer with Escape and returns focus to the menu', async () => {
    const user = userEvent.setup();
    renderPublicReport();
    const toggle = screen.getByRole('button', { name: 'Open menu' });

    await user.click(toggle);
    await user.keyboard('{Escape}');

    expect(screen.getByLabelText('Menu and information')).not.toHaveClass('open');
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(toggle).toHaveFocus();
  });

  it('closes the drawer when a destination is chosen', async () => {
    const user = userEvent.setup();
    renderPublicReport();

    const nav = screen.getByRole('navigation', { name: 'Main' });

    await user.click(screen.getByRole('button', { name: 'Open menu' }));
    await user.click(within(nav).getByRole('button', { name: 'Track your report' }));

    expect(screen.getByLabelText('Menu and information')).not.toHaveClass('open');
    expect(within(nav).getByRole('button', { name: 'Track your report' })).toHaveAttribute(
      'aria-current',
      'page'
    );
  });
});

describe('Public report start screen', () => {
  it('opens on the start screen inside the stage', () => {
    const { container } = renderPublicReport();
    const stage = container.querySelector('.pr-stage');

    expect(
      within(stage as HTMLElement).getByRole('heading', {
        level: 1,
        name: /Report an incident\./,
      })
    ).toBeInTheDocument();
  });

  it('shows the round corner photo next to the start screen only', () => {
    const { container } = renderPublicReport();
    const photo = container.querySelector('.pr-main > .pr-sidephoto');

    expect(photo).not.toBeNull();
    expect(photo).toHaveAttribute('aria-hidden', 'true');
  });
});

describe('Public report route', () => {
  it('serves the public page at /report without the staff shell', () => {
    installApiMock();
    render(
      <MemoryRouter initialEntries={['/report']}>
        <App />
      </MemoryRouter>
    );

    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(document.querySelector('.app-container')).toBeNull();
    expect(apiClient.get).not.toHaveBeenCalled();
  });
});
