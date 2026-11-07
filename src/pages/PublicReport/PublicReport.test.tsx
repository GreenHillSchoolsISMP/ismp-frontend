import { render, screen, cleanup, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, afterEach, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import App from '../../App';
import { apiClient } from '../../api/client';
import { installApiMock } from '../../test/apiMock';
import PublicReport from './PublicReport';

// The backend switch that enables checking ticket proofs.
const identitySwitch = vi.hoisted(() => ({ connected: false }));
vi.mock('./hooks/usePublicIdentityCheck', () => ({
  usePublicIdentityCheck: () => identitySwitch.connected,
}));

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
  identitySwitch.connected = false;
  window.localStorage.clear();
  const root = document.documentElement;
  root.removeAttribute('data-theme');
  root.removeAttribute('data-text-size');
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

describe('Public report page without a sidebar', () => {
  it('has no sidebar, menu button or drawer for visitors without an account', () => {
    const { container } = renderPublicReport();

    expect(screen.queryByRole('button', { name: 'Open menu' })).toBeNull();
    expect(screen.queryByLabelText('Menu and information')).toBeNull();
    expect(screen.queryByRole('navigation', { name: 'Main' })).toBeNull();
    expect(container.querySelector('.pr-side')).toBeNull();
    expect(container.querySelector('.pr-scrim')).toBeNull();
  });

  it('puts the Settings button below the other buttons on the start screen', () => {
    renderPublicReport();

    const report = screen.getByRole('button', { name: /^Report an incident/ });
    const track = screen.getByRole('button', { name: /Track your report/ });
    const settings = screen.getByRole('button', { name: /^Settings$/ });

    // Document order: the two main actions first, then Settings.
    expect(
      report.compareDocumentPosition(track) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(
      track.compareDocumentPosition(settings) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    // It is the last of the three, spanning a row of its own below the others.
    expect(settings).toHaveClass('pr-cta-settings');
    expect(settings.closest('.pr-cta')?.lastElementChild).toBe(settings);
  });

  it('opens the settings from the start screen', async () => {
    const user = userEvent.setup();
    renderPublicReport();

    await user.click(screen.getByRole('button', { name: /^Settings$/ }));

    expect(
      screen.getByRole('heading', { level: 2, name: 'Settings' })
    ).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Appearance' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Light' })).toBeChecked();
    expect(screen.queryByLabelText('Ticket number')).toBeNull();

    await user.click(screen.getByRole('button', { name: /Home/ }));
    expect(
      screen.getByRole('heading', { level: 1, name: /Report an incident\./ })
    ).toBeInTheDocument();
  });

  it('offers no notification settings anywhere on the page', async () => {
    const user = userEvent.setup();
    renderPublicReport();

    expect(screen.queryByText(/notification/i)).toBeNull();

    await user.click(screen.getByRole('button', { name: /^Settings$/ }));

    expect(screen.queryByText(/notification/i)).toBeNull();
    expect(screen.queryByRole('switch')).toBeNull();
  });

  it('applies the chosen appearance to the whole page at once', async () => {
    const user = userEvent.setup();
    const { unmount } = renderPublicReport();

    await user.click(screen.getByRole('button', { name: /^Settings$/ }));

    await user.click(screen.getByRole('radio', { name: 'Navy' }));
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');

    unmount();
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false);

    renderPublicReport();
    await user.click(screen.getByRole('button', { name: /^Settings$/ }));

    // Remembered on this device: the page opens in Navy without asking again.
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(screen.getByRole('radio', { name: 'Navy' })).toBeChecked();
  });

  it('opens in Light again when an old "Match my device" choice was saved', async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(
      'ismp.public-settings',
      JSON.stringify({ appearance: 'device', textSize: 'standard', reduceMotion: true })
    );

    renderPublicReport();
    await user.click(screen.getByRole('button', { name: /^Settings$/ }));

    expect(screen.getByRole('radio', { name: 'Light' })).toBeChecked();
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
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

    await user.selectOptions(
      within(stage).getByLabelText('Subcategory'),
      'Classroom Tech Failure'
    );
    await user.selectOptions(
      within(stage).getByLabelText('Incident Title'),
      'Smartboard, projector, or teacher PC offline during scheduled classes'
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
      'Part 1: Smartboard, projector, or teacher PC offline during scheduled classes'
    );
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('Public report tracking form', () => {
  function stageTrack(container: HTMLElement) {
    const stage = container.querySelector('.pr-stage') as HTMLElement;
    return within(stage).getByRole('button', { name: /Track your report/ });
  }

  afterEach(() => {
    window.history.replaceState({}, '', '/');
  });

  it('opens straight on the search form, with no pop-up in the way', async () => {
    const user = userEvent.setup();
    const { container } = renderPublicReport();

    await user.click(stageTrack(container));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByLabelText('Ticket number')).toBeInTheDocument();
    // While the backend cannot check details, the ticket number is all it asks.
    expect(screen.queryByLabelText('Phone number or email')).toBeNull();
    expect(screen.queryByText(/Confirm it/)).toBeNull();
  });

  it('asks for the ticket and one proof on the same screen once the backend can check', async () => {
    const user = userEvent.setup();
    identitySwitch.connected = true;
    const { container } = renderPublicReport();

    await user.click(stageTrack(container));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByLabelText('Ticket number')).toBeInTheDocument();
    expect(screen.getByLabelText('Phone number or email')).toBeInTheDocument();
    // No name is asked for any more.
    expect(screen.queryByLabelText('Full name')).toBeNull();
    expect(screen.getByRole('button', { name: /^Track/ })).toBeInTheDocument();
  });

  it('swaps the phone for the tracking code when the report was anonymous', async () => {
    const user = userEvent.setup();
    identitySwitch.connected = true;
    const { container } = renderPublicReport();

    await user.click(stageTrack(container));
    await user.click(screen.getByRole('radio', { name: 'I stayed anonymous' }));

    expect(screen.getByLabelText('Tracking code')).toBeInTheDocument();
    expect(screen.queryByLabelText('Phone number or email')).toBeNull();
  });

  it('opens a tracking link with its ticket already in the form', async () => {
    identitySwitch.connected = true;
    window.history.replaceState({}, '', '/report?ticket=inc-20261028-0016');
    renderPublicReport();

    expect(screen.getByLabelText('Ticket number')).toHaveValue('INC-20261028-0016');
    expect(screen.getByLabelText('Phone number or email')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('ignores a tracking link that is not a ticket number', () => {
    window.history.replaceState({}, '', '/report?ticket=hello');
    renderPublicReport();

    expect(
      screen.getByRole('heading', { level: 1, name: /Report an incident\./ })
    ).toBeInTheDocument();
    expect(screen.queryByLabelText('Ticket number')).toBeNull();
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
    // Nothing from the staff session or its data is fetched: only the app info
    // the identity check reads.
    expect(apiClient.get).not.toHaveBeenCalledWith('/profile/');
  });
});
