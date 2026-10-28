import { render, screen, cleanup, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, afterEach, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import App from '../../App';
import { apiClient } from '../../api/client';
import { installApiMock } from '../../test/apiMock';
import { NOTIFICATIONS_SOON_MESSAGE } from './notifications';
import PublicReport from './PublicReport';

function renderPublicReport() {
  return render(
    <MemoryRouter initialEntries={['/report']}>
      <PublicReport />
    </MemoryRouter>
  );
}

function renderWithCatalogue() {
  installApiMock();
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/report']}>
        <PublicReport />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  window.localStorage.clear();
  const root = document.documentElement;
  root.removeAttribute('data-theme');
  root.removeAttribute('data-text-size');
  root.removeAttribute('data-reduce-motion');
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

  it('opens the settings from the drawer', async () => {
    const user = userEvent.setup();
    renderPublicReport();

    const nav = screen.getByRole('navigation', { name: 'Main' });

    await user.click(screen.getByRole('button', { name: 'Open menu' }));
    await user.click(within(nav).getByRole('button', { name: 'Settings' }));

    expect(
      screen.getByRole('heading', { level: 2, name: 'Settings' })
    ).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Appearance' })).toBeInTheDocument();
    expect(screen.getByText(NOTIFICATIONS_SOON_MESSAGE)).toBeInTheDocument();
    expect(screen.queryByLabelText('Ticket number')).toBeNull();
    expect(within(nav).getByRole('button', { name: 'Settings' })).toHaveAttribute(
      'aria-current',
      'page'
    );
  });

  it('applies the chosen appearance to the whole page at once', async () => {
    const user = userEvent.setup();
    const { unmount } = renderPublicReport();

    await user.click(screen.getByRole('button', { name: 'Open menu' }));
    await user.click(screen.getByRole('button', { name: 'Settings' }));

    await user.click(screen.getByRole('radio', { name: 'Navy' }));
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');

    unmount();
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false);

    renderPublicReport();
    await user.click(screen.getByRole('button', { name: 'Open menu' }));
    await user.click(screen.getByRole('button', { name: 'Settings' }));

    // Remembered on this device: the page opens in Navy without asking again.
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(screen.getByRole('radio', { name: 'Navy' })).toBeChecked();
  });

  it('turns motion off for the whole page and keeps it off after a reload', async () => {
    const user = userEvent.setup();
    const { unmount } = renderPublicReport();

    await user.click(screen.getByRole('button', { name: 'Open menu' }));
    await user.click(screen.getByRole('button', { name: 'Settings' }));

    // The device has no preference here, so nothing is switched off to start.
    expect(screen.getByRole('switch', { name: 'Reduce motion' })).not.toBeChecked();
    expect(document.documentElement.hasAttribute('data-reduce-motion')).toBe(false);

    await user.click(screen.getByRole('switch', { name: 'Reduce motion' }));
    expect(document.documentElement.getAttribute('data-reduce-motion')).toBe('on');

    unmount();
    expect(document.documentElement.hasAttribute('data-reduce-motion')).toBe(false);

    renderPublicReport();
    await user.click(screen.getByRole('button', { name: 'Open menu' }));
    await user.click(screen.getByRole('button', { name: 'Settings' }));

    expect(document.documentElement.getAttribute('data-reduce-motion')).toBe('on');
    expect(screen.getByRole('switch', { name: 'Reduce motion' })).toBeChecked();
  });

  it('opens "Your privacy" in the menu from the About links', async () => {
    const user = userEvent.setup();
    renderPublicReport();

    await user.click(screen.getByRole('button', { name: 'Open menu' }));
    await user.click(screen.getByRole('button', { name: 'Settings' }));

    const panel = document.querySelector('.pr-panel') as HTMLElement;
    await user.click(within(panel).getByRole('button', { name: 'Your privacy' }));

    const privacy = screen
      .getAllByRole('button', { name: 'Your privacy' })
      .find((button) => button.getAttribute('aria-controls') === 'pr-acc-privacy');
    expect(privacy).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(/Data Protection and Privacy Act, 2019/)).toBeInTheDocument();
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

describe('Public report categories screen', () => {
  it('opens the team picker from the start screen button', async () => {
    const user = userEvent.setup();
    const { container } = renderWithCatalogue();
    const stage = container.querySelector('.pr-stage') as HTMLElement;

    await user.click(
      within(stage).getByRole('button', { name: /Report an incident/ })
    );

    expect(
      screen.getByRole('heading', {
        level: 2,
        name: 'What is the incident about?',
      })
    ).toBeInTheDocument();
    expect(
      await within(stage).findByRole('button', { name: /Security/ })
    ).toBeInTheDocument();
  });

  it('replaces the start screen when the picker opens', async () => {
    const user = userEvent.setup();
    const { container } = renderWithCatalogue();
    const stage = container.querySelector('.pr-stage') as HTMLElement;

    await user.click(
      within(stage).getByRole('button', { name: /Report an incident/ })
    );

    expect(within(stage).queryByRole('heading', { level: 1 })).toBeNull();
    expect(container.querySelector('.pr-main > .pr-sidephoto')).toBeNull();
  });

  it('goes back to the start screen', async () => {
    const user = userEvent.setup();
    const { container } = renderWithCatalogue();
    const stage = container.querySelector('.pr-stage') as HTMLElement;

    await user.click(
      within(stage).getByRole('button', { name: /Report an incident/ })
    );
    await user.click(within(stage).getByRole('button', { name: /Back/ }));

    expect(
      within(stage).getByRole('heading', {
        level: 1,
        name: /Report an incident\./,
      })
    ).toBeInTheDocument();
  });
});

describe('Public report form screen', () => {
  async function openForm() {
    const user = userEvent.setup();
    const { container } = renderWithCatalogue();
    const stage = container.querySelector('.pr-stage') as HTMLElement;

    await user.click(
      within(stage).getByRole('button', { name: /Report an incident/ })
    );
    await user.click(
      await within(stage).findByRole('button', { name: /Security/ })
    );

    return { user, container, stage };
  }

  it('opens the form for the team that was picked', async () => {
    const { stage } = await openForm();

    expect(
      within(stage).getByRole('heading', { level: 1, name: 'Report Incident' })
    ).toBeInTheDocument();
    expect(
      within(stage).getByText(
        'Let us know what happened. Please provide as much detail as possible.'
      )
    ).toBeInTheDocument();
    expect(within(stage).getByText('Category')).toBeInTheDocument();
    expect(within(stage).getByRole('progressbar')).toHaveAttribute(
      'aria-valuenow',
      '0'
    );
    expect(within(stage).getByLabelText('Incident Title')).toBeInTheDocument();
  });

  it('replaces the team picker once the form opens', async () => {
    const { stage } = await openForm();

    expect(
      within(stage).queryByRole('heading', {
        level: 2,
        name: 'What is the incident about?',
      })
    ).toBeNull();
  });

  it('goes back to the team picker from the form', async () => {
    const { user, stage } = await openForm();

    await user.click(
      within(stage).getByRole('button', { name: 'Back to categories' })
    );

    expect(
      within(stage).getByRole('heading', {
        level: 2,
        name: 'What is the incident about?',
      })
    ).toBeInTheDocument();
  });

  it('moves the form on to part 2 inside the stage', async () => {
    const user = userEvent.setup();
    const { container } = renderWithCatalogue();
    const stage = container.querySelector('.pr-stage') as HTMLElement;

    await user.click(
      within(stage).getByRole('button', { name: /Report an incident/ })
    );
    await user.click(await within(stage).findByRole('button', { name: /ICT/ }));

    await user.type(
      within(stage).getByLabelText('Incident Title'),
      'Projector dead'
    );
    await user.selectOptions(
      within(stage).getByLabelText('Subcategory'),
      '100'
    );
    await user.selectOptions(
      within(stage).getByLabelText('Campus'),
      '1'
    );
    await user.click(
      within(stage).getByRole('button', { name: 'Next part' })
    );

    expect(within(stage).getByLabelText('Location')).toBeInTheDocument();
    expect(within(stage).getByTestId('part-one-summary')).toHaveTextContent(
      'Part 1: Projector dead'
    );
    expect(screen.queryByRole('dialog')).toBeNull();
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
