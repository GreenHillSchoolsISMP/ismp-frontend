import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Shield, Wrench } from 'lucide-react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import type { Department } from '../../../data/departments';
import { CategoryGrid } from './CategoryGrid';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function makeDepartment(
  overrides: Partial<Department> & { id: string; name: string }
): Department {
  return {
    description: '',
    shortName: overrides.name,
    image: '',
    tagline: 'How can we help?',
    about: '',
    faqs: [],
    icon: Shield,
    allowAnonymous: false,
    ...overrides,
  };
}

const DEPARTMENTS: Department[] = [
  makeDepartment({
    id: '1',
    name: 'Security',
    description: 'Safety, gates, theft or strangers on site',
    icon: Shield,
    allowAnonymous: true,
  }),
  makeDepartment({
    id: '2',
    name: 'Facilities',
    description: 'Buildings, water, power and furniture',
    icon: Wrench,
  }),
];

describe('CategoryGrid', () => {
  it('renders one card per department', () => {
    render(<CategoryGrid departments={DEPARTMENTS} onPick={vi.fn()} />);

    expect(screen.getAllByRole('button')).toHaveLength(DEPARTMENTS.length);
  });

  it('shows the department name and its one-line description', () => {
    render(<CategoryGrid departments={DEPARTMENTS} onPick={vi.fn()} />);

    expect(screen.getByRole('button', { name: /Security/ })).toHaveTextContent(
      'Safety, gates, theft or strangers on site'
    );
    expect(screen.getByRole('button', { name: /Facilities/ })).toHaveTextContent(
      'Buildings, water, power and furniture'
    );
  });

  it('falls back to the tagline when the API has no description', () => {
    const departments = [
      makeDepartment({ id: '3', name: 'Transport', tagline: 'Bus schedules and routes' }),
    ];

    render(<CategoryGrid departments={departments} onPick={vi.fn()} />);

    expect(screen.getByRole('button', { name: /Transport/ })).toHaveTextContent(
      'Bus schedules and routes'
    );
  });

  it('never advertises an anonymous option on the cards', () => {
    const { container } = render(
      <CategoryGrid departments={DEPARTMENTS} onPick={vi.fn()} />
    );

    expect(container).not.toHaveTextContent(/anonymous/i);
    expect(container.querySelector('.pr-tag')).toBeNull();
  });

  it('tells the page which team is being looked at, so its form can start loading', async () => {
    const user = userEvent.setup();
    const onPreview = vi.fn();
    render(
      <CategoryGrid departments={DEPARTMENTS} onPick={vi.fn()} onPreview={onPreview} />
    );

    await user.hover(screen.getByRole('button', { name: /Security/ }));
    expect(onPreview).toHaveBeenLastCalledWith(DEPARTMENTS[0]);

    // The keyboard counts as looking too.
    await user.tab();
    screen.getByRole('button', { name: /Facilities/ }).focus();
    expect(onPreview).toHaveBeenLastCalledWith(DEPARTMENTS[1]);
  });

  it('reports the chosen department', async () => {
    const user = userEvent.setup();
    const onPick = vi.fn();
    render(<CategoryGrid departments={DEPARTMENTS} onPick={onPick} />);

    await user.click(screen.getByRole('button', { name: /Facilities/ }));

    expect(onPick).toHaveBeenCalledWith(DEPARTMENTS[1]);
  });

  it('can be driven from the keyboard', async () => {
    const user = userEvent.setup();
    const onPick = vi.fn();
    render(<CategoryGrid departments={DEPARTMENTS} onPick={onPick} />);

    await user.tab();
    await user.keyboard('{Enter}');

    expect(onPick).toHaveBeenCalledWith(DEPARTMENTS[0]);
  });

  it('marks the icon tile as decoration', () => {
    const { container } = render(
      <CategoryGrid departments={DEPARTMENTS} onPick={vi.fn()} />
    );
    const tiles = container.querySelectorAll('.pr-ci');

    expect(tiles).toHaveLength(DEPARTMENTS.length);
    tiles.forEach((tile) => {
      expect(tile).toHaveAttribute('aria-hidden', 'true');
      expect(tile.querySelector('svg')).not.toBeNull();
    });
  });
});
