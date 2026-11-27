import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Shield } from 'lucide-react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import type { Department } from '../../../data/departments';
import { useDepartments } from '../../../hooks/useCatalogue';
import type { DepartmentsResult } from '../../../hooks/useCatalogue';
import { CategoriesScreen } from './CategoriesScreen';

vi.mock('../../../hooks/useCatalogue', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('../../../hooks/useCatalogue')>();
  return {
    ...actual,
    useDepartments: vi.fn(),
  };
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function makeDepartment(id: string, name: string): Department {
  return {
    id,
    name,
    description: `${name} description`,
    shortName: name,
    image: '',
    tagline: `${name} tagline`,
    about: '',
    faqs: [],
    icon: Shield,
    allowAnonymous: false,
  };
}

const DEPARTMENTS = [
  makeDepartment('1', 'Security'),
  makeDepartment('2', 'Facilities'),
  makeDepartment('3', 'Transport'),
];

function mockCatalogue(overrides: Partial<DepartmentsResult> = {}) {
  const refetch = vi.fn();
  vi.mocked(useDepartments).mockReturnValue({
    departments: DEPARTMENTS,
    isLoading: false,
    isError: false,
    refetch,
    faqIsLoading: false,
    faqIsError: false,
    refetchFaqs: vi.fn(),
    ...overrides,
  });
  return { refetch };
}

function renderScreen() {
  const onBack = vi.fn();
  const onPick = vi.fn();
  const utils = render(<CategoriesScreen onBack={onBack} onPick={onPick} />);
  return { ...utils, onBack, onPick };
}

describe('CategoriesScreen', () => {
  it('asks the question the panel answers', () => {
    mockCatalogue();
    const { container } = renderScreen();
    const section = container.querySelector('section');

    expect(section).toHaveAttribute('aria-labelledby', 'pr-cat-heading');
    expect(
      screen.getByRole('heading', { level: 2, name: 'What is the incident about?' })
    ).toHaveAttribute('id', 'pr-cat-heading');
    expect(screen.getByText('Choose the team best placed to help.')).toBeInTheDocument();
  });

  it('reads the catalogue without the bundled fallback', () => {
    mockCatalogue();
    renderScreen();

    expect(useDepartments).toHaveBeenCalledWith({ allowFallback: false });
  });

  it('returns to the previous screen from the back button', async () => {
    mockCatalogue();
    const user = userEvent.setup();
    const { onBack } = renderScreen();

    await user.click(screen.getByRole('button', { name: /Back/ }));

    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('lists every team the API returned', () => {
    mockCatalogue();
    renderScreen();

    expect(screen.getAllByRole('button')).toHaveLength(DEPARTMENTS.length + 1);
    DEPARTMENTS.forEach((department) => {
      expect(
        screen.getByRole('button', { name: new RegExp(department.name) })
      ).toBeInTheDocument();
    });
  });

  it('does not offer a department that is not in the incident flow', () => {
    mockCatalogue({
      departments: [
        ...DEPARTMENTS,
        { ...makeDepartment('9', 'Handbook'), offersIncidents: false },
        // Only for service requests: still not an incident team.
        { ...makeDepartment('10', 'Print Shop'), offersIncidents: false, offersServices: true },
      ],
    });
    renderScreen();

    expect(screen.queryByRole('button', { name: /Handbook/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Print Shop/ })).not.toBeInTheDocument();
    // The others are untouched, including one with no setting at all.
    expect(screen.getAllByRole('button')).toHaveLength(DEPARTMENTS.length + 1);
  });

  it('forwards the chosen team', async () => {
    mockCatalogue();
    const user = userEvent.setup();
    const { onPick } = renderScreen();

    await user.click(screen.getByRole('button', { name: /Transport/ }));

    expect(onPick).toHaveBeenCalledWith(DEPARTMENTS[2]);
  });

  it('announces that the teams are loading', () => {
    mockCatalogue({ departments: [], isLoading: true });
    renderScreen();

    expect(screen.getByRole('status')).toHaveTextContent('Loading teams…');
    expect(screen.queryByRole('button', { name: /Security/ })).toBeNull();
  });

  it('shows card-shaped placeholders instead of an empty screen while loading', () => {
    mockCatalogue({ departments: [], isLoading: true });
    const { container } = renderScreen();

    const placeholders = container.querySelectorAll('.pr-cat-skeleton');
    expect(placeholders).toHaveLength(9);
    // Decoration only: the status line above is what screen readers hear.
    expect(placeholders[0].closest('.pr-cats')).toHaveAttribute('aria-hidden', 'true');
  });

  it('offers a retry when the catalogue cannot be read', async () => {
    const user = userEvent.setup();
    const { refetch } = mockCatalogue({ departments: [], isError: true });
    renderScreen();

    expect(screen.getByRole('alert')).toHaveTextContent(
      "We couldn't load this right now. Please try again."
    );

    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('explains an empty catalogue instead of showing an empty grid', () => {
    mockCatalogue({ departments: [] });
    const { container } = renderScreen();

    expect(screen.getByRole('status')).toHaveTextContent(
      'No teams are available right now.'
    );
    expect(container.querySelector('.pr-cats')).toBeNull();
  });
});
