import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, afterEach } from 'vitest';
import { AboutSystemPanel } from './AboutSystemPanel';

function renderPanel(open = true) {
  return render(<AboutSystemPanel id="pr-about-system" open={open} />);
}

afterEach(cleanup);

describe('AboutSystemPanel', () => {
  it('shows the three information sections under the chip', () => {
    renderPanel();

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

  it('opens "How it works" first and keeps one section open at a time', async () => {
    const user = userEvent.setup();
    renderPanel();

    const how = screen.getByRole('button', { name: 'How it works' });
    const questions = screen.getByRole('button', { name: 'Questions' });
    const privacy = screen.getByRole('button', { name: 'Your privacy' });

    expect(how).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Choose what the incident is about.')).toBeInTheDocument();

    await user.click(questions);

    expect(questions).toHaveAttribute('aria-expanded', 'true');
    expect(how).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByText('Who can see my report?')).toBeInTheDocument();
    expect(document.getElementById('pr-acc-how')).toHaveAttribute('hidden');

    await user.click(privacy);
    expect(privacy).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(/Data Protection and Privacy Act, 2019/)).toBeInTheDocument();
  });

  it('keeps the same questions and answers as before', () => {
    renderPanel();

    for (const question of [
      'Who can see my report?',
      'How long will it take?',
      'Can I stay anonymous?',
      'How do I track my report?',
    ]) {
      expect(screen.getByText(question)).toBeInTheDocument();
    }
  });

  it('closes an open section when its header is clicked again', async () => {
    const user = userEvent.setup();
    renderPanel();

    const how = screen.getByRole('button', { name: 'How it works' });
    await user.click(how);

    expect(how).toHaveAttribute('aria-expanded', 'false');
    expect(document.getElementById('pr-acc-how')).toHaveAttribute('hidden');
  });

  it('opens and closes a section with the keyboard', async () => {
    const user = userEvent.setup();
    renderPanel();

    const privacy = screen.getByRole('button', { name: 'Your privacy' });
    privacy.focus();

    await user.keyboard('{Enter}');
    expect(privacy).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(/Data Protection and Privacy Act, 2019/)).toBeInTheDocument();

    await user.keyboard(' ');
    expect(privacy).toHaveAttribute('aria-expanded', 'false');
  });

  it('stays out of the accessibility tree while the chip is shut', () => {
    const { container } = renderPanel(false);
    const panel = container.querySelector('.pr-drop') as HTMLElement;

    expect(panel).toHaveAttribute('aria-hidden', 'true');
    expect(panel).toHaveAttribute('inert');
    expect(screen.queryByRole('button', { name: 'How it works' })).toBeNull();
  });
});
