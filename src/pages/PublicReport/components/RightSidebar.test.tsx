import { render, screen, cleanup, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, afterEach, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { RightSidebar } from './RightSidebar';
import type { PublicNavKey } from '../constants';

function renderSidebar(overrides: Partial<Parameters<typeof RightSidebar>[0]> = {}) {
  const props = {
    active: 'report' as PublicNavKey,
    onNavigate: vi.fn(),
    open: false,
    onClose: vi.fn(),
    ...overrides,
  };
  render(
    <MemoryRouter>
      <RightSidebar {...props} />
    </MemoryRouter>
  );
  return props;
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('RightSidebar', () => {
  it('shows the school brand and the section it belongs to', () => {
    renderSidebar();
    expect(screen.getByAltText('GreenHill Schools crest')).toBeInTheDocument();
    expect(screen.getByText('Public reporting')).toBeInTheDocument();
    expect(screen.getByLabelText('Menu and information')).toBeInTheDocument();
  });

  it('shows the crest as a plain image, not a link', () => {
    renderSidebar();
    const crest = screen.getByAltText('GreenHill Schools crest');

    expect(crest.tagName).toBe('IMG');
    expect(crest.closest('a')).toBeNull();
    expect(crest.closest('button')).toBeNull();
  });

  it('keeps the public crest unchanged, never the staff logo', () => {
    renderSidebar();
    const crest = screen.getByAltText('GreenHill Schools crest');

    expect(crest.getAttribute('src')).toContain('greenhill-crest-white');
    expect(crest.getAttribute('src')).not.toContain('ISMPlog');
    expect(document.querySelector('.staff-logo')).toBeNull();
  });

  it('lists the three public destinations', () => {
    renderSidebar();
    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(nav).toBeInTheDocument();
    for (const label of ['Report an incident', 'Track your report', 'Settings']) {
      expect(screen.getByRole('button', { name: label })).toBeInTheDocument();
    }
  });

  it('lists no notification settings', () => {
    renderSidebar();
    const nav = screen.getByRole('navigation', { name: 'Main' });

    expect(within(nav).getAllByRole('button')).toHaveLength(3);
    expect(within(nav).queryByRole('button', { name: /notification/i })).toBeNull();
    expect(screen.queryByText(/notification/i)).toBeNull();
  });

  it('marks only the active destination as current', () => {
    renderSidebar({ active: 'track' });
    expect(screen.getByRole('button', { name: 'Track your report' })).toHaveAttribute(
      'aria-current',
      'page'
    );
    expect(
      screen.getByRole('button', { name: 'Report an incident' })
    ).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('button', { name: 'Settings' })).not.toHaveAttribute(
      'aria-current'
    );
  });

  it('reports the chosen destination', async () => {
    const user = userEvent.setup();
    const props = renderSidebar();

    await user.click(screen.getByRole('button', { name: 'Track your report' }));

    expect(props.onNavigate).toHaveBeenCalledWith('track');
  });

  it('opens "How it works" first and keeps one panel open at a time', async () => {
    const user = userEvent.setup();
    renderSidebar();

    const how = screen.getByRole('button', { name: 'How it works' });
    const questions = screen.getByRole('button', { name: 'Questions' });
    const privacy = screen.getByRole('button', { name: 'Your privacy' });

    expect(how).toHaveAttribute('aria-expanded', 'true');
    expect(questions).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByText('Choose what the incident is about.')).toBeInTheDocument();

    await user.click(questions);

    expect(questions).toHaveAttribute('aria-expanded', 'true');
    expect(how).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByText('Who can see my report?')).toBeInTheDocument();
    expect(
      document.getElementById('pr-acc-how')
    ).toHaveAttribute('hidden');

    await user.click(privacy);
    expect(privacy).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(/Data Protection and Privacy Act, 2019/)).toBeInTheDocument();
  });

  it('closes an open section when its header is clicked again', async () => {
    const user = userEvent.setup();
    renderSidebar();

    const how = screen.getByRole('button', { name: 'How it works' });
    expect(how).toHaveAttribute('aria-expanded', 'true');

    await user.click(how);

    expect(how).toHaveAttribute('aria-expanded', 'false');
    expect(document.getElementById('pr-acc-how')).toHaveAttribute('hidden');
  });

  it('keeps only the clicked section open and allows all to be closed', async () => {
    const user = userEvent.setup();
    renderSidebar();

    const how = screen.getByRole('button', { name: 'How it works' });
    const questions = screen.getByRole('button', { name: 'Questions' });
    const privacy = screen.getByRole('button', { name: 'Your privacy' });

    await user.click(questions);
    expect(questions).toHaveAttribute('aria-expanded', 'true');
    expect(how).toHaveAttribute('aria-expanded', 'false');
    expect(privacy).toHaveAttribute('aria-expanded', 'false');

    await user.click(questions);
    expect(questions).toHaveAttribute('aria-expanded', 'false');
    expect(how).toHaveAttribute('aria-expanded', 'false');
    expect(privacy).toHaveAttribute('aria-expanded', 'false');
  });

  it('opens and closes a section with the keyboard', async () => {
    const user = userEvent.setup();
    renderSidebar();

    const privacy = screen.getByRole('button', { name: 'Your privacy' });
    privacy.focus();

    await user.keyboard('{Enter}');
    expect(privacy).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(/Data Protection and Privacy Act, 2019/)).toBeInTheDocument();

    await user.keyboard(' ');
    expect(privacy).toHaveAttribute('aria-expanded', 'false');
    expect(document.getElementById('pr-acc-privacy')).toHaveAttribute('hidden');
  });

  it('links each header to its body with aria-controls', () => {
    renderSidebar();

    for (const [name, id] of [
      ['How it works', 'pr-acc-how'],
      ['Questions', 'pr-acc-faq'],
      ['Your privacy', 'pr-acc-privacy'],
    ]) {
      const header = screen.getByRole('button', { name });
      expect(header).toHaveAttribute('aria-controls', id);
      expect(document.getElementById(id)).toBeInTheDocument();
    }
  });

  it('links staff to the sign-in page', () => {
    renderSidebar();
    expect(screen.getByRole('link', { name: /School staff\?.*Sign in/s })).toHaveAttribute(
      'href',
      '/login'
    );
  });

  it('exposes a close button that reports the close action', async () => {
    const user = userEvent.setup();
    const props = renderSidebar({ open: true });

    await user.click(screen.getByRole('button', { name: 'Close menu' }));

    expect(props.onClose).toHaveBeenCalledTimes(1);
  });

  it('is a closed drawer unless opened', () => {
    renderSidebar();
    expect(screen.getByLabelText('Menu and information')).not.toHaveClass('open');
    cleanup();

    renderSidebar({ open: true });
    expect(screen.getByLabelText('Menu and information')).toHaveClass('open');
  });

  it('moves focus to the close button when the drawer opens', () => {
    renderSidebar({ open: true });
    expect(screen.getByRole('button', { name: 'Close menu' })).toHaveFocus();
  });

  it('opens a section and puts the caret on it when Settings asks', () => {
    renderSidebar({ reveal: { sheet: 'privacy', nonce: 1 } });

    const privacy = screen.getByRole('button', { name: 'Your privacy' });
    expect(privacy).toHaveAttribute('aria-expanded', 'true');
    expect(privacy).toHaveFocus();
    expect(screen.getByText(/Data Protection and Privacy Act, 2019/)).toBeInTheDocument();
  });

  it('opens "Questions" for the sheet the links ask for', () => {
    renderSidebar({ reveal: { sheet: 'faq', nonce: 3 } });

    const questions = screen.getByRole('button', { name: 'Questions' });
    expect(questions).toHaveAttribute('aria-expanded', 'true');
    expect(questions).toHaveFocus();
    expect(
      screen.getByRole('button', { name: 'How it works' })
    ).toHaveAttribute('aria-expanded', 'false');
  });

  describe('drawer mode', () => {
    function useDrawerMode() {
      vi.spyOn(window, 'matchMedia').mockImplementation(
        (query: string) =>
          ({
            matches: query.includes('max-width: 900px'),
            media: query,
            onchange: null,
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
            addListener: vi.fn(),
            removeListener: vi.fn(),
            dispatchEvent: vi.fn(),
          }) as unknown as MediaQueryList
      );
    }

    it('hides the closed drawer from assistive tech and the tab order', async () => {
      useDrawerMode();
      renderSidebar();

      const drawer = document.querySelector('.pr-side') as HTMLElement;
      await waitFor(() => expect(drawer).toHaveAttribute('aria-hidden', 'true'));
      expect(drawer).toHaveAttribute('inert');
    });

    it('keeps the open drawer reachable', async () => {
      useDrawerMode();
      renderSidebar({ open: true });

      const drawer = screen.getByLabelText('Menu and information');
      expect(drawer).not.toHaveAttribute('inert');
      await waitFor(() => expect(drawer).not.toHaveAttribute('aria-hidden'));
    });

    it('leaves the sidebar reachable on desktop', () => {
      vi.spyOn(window, 'matchMedia').mockImplementation(
        (query: string) =>
          ({
            matches: false,
            media: query,
            onchange: null,
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
            addListener: vi.fn(),
            removeListener: vi.fn(),
            dispatchEvent: vi.fn(),
          }) as unknown as MediaQueryList
      );
      renderSidebar();

      const drawer = screen.getByLabelText('Menu and information');
      expect(drawer).not.toHaveAttribute('inert');
      expect(drawer).not.toHaveAttribute('aria-hidden');
    });
  });
});
