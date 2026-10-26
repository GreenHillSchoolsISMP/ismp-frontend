import { render, screen, cleanup, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, afterEach, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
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

  it('opens the notification settings from the drawer', async () => {
    const user = userEvent.setup();
    renderPublicReport();

    const nav = screen.getByRole('navigation', { name: 'Main' });

    await user.click(screen.getByRole('button', { name: 'Open menu' }));
    await user.click(
      within(nav).getByRole('button', { name: 'Notification settings' })
    );

    expect(
      screen.getByRole('heading', { level: 2, name: 'Notification settings' })
    ).toBeInTheDocument();
    expect(
      screen.getByText('Choose how we keep you updated about your report.')
    ).toBeInTheDocument();
    expect(
      within(nav).getByRole('button', { name: 'Notification settings' })
    ).toHaveAttribute('aria-current', 'page');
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
      within(stage).getByRole('heading', {
        level: 2,
        name: 'Security: tell us what happened',
      })
    ).toBeInTheDocument();
    expect(within(stage).getByRole('progressbar')).toHaveAttribute(
      'aria-valuenow',
      '0'
    );
    expect(within(stage).getByLabelText('Where exactly?')).toBeInTheDocument();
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

    await user.click(within(stage).getByRole('button', { name: 'Categories' }));

    expect(
      within(stage).getByRole('heading', {
        level: 2,
        name: 'What is the incident about?',
      })
    ).toBeInTheDocument();
  });

  it('raises the part 1 notice above the whole page', async () => {
    const user = userEvent.setup();
    const { container } = renderWithCatalogue();
    const stage = container.querySelector('.pr-stage') as HTMLElement;

    await user.click(
      within(stage).getByRole('button', { name: /Report an incident/ })
    );
    await user.click(await within(stage).findByRole('button', { name: /ICT/ }));

    await user.selectOptions(
      within(stage).getByLabelText('What kind of problem?'),
      '100'
    );
    await user.selectOptions(
      within(stage).getByLabelText('Which campus?'),
      '1'
    );
    await user.type(
      within(stage).getByLabelText('Where exactly?'),
      'Block B'
    );
    await user.click(within(stage).getByRole('button', { name: /Next/ }));

    const dialog = screen.getByRole('dialog', { name: 'Part 1 complete' });
    expect(stage.contains(dialog)).toBe(false);
    expect(within(dialog).getByText('5')).toBeInTheDocument();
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
