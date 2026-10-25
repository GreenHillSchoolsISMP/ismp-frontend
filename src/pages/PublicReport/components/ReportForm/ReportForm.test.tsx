import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Shield } from 'lucide-react';
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import type { Department } from '../../../../data/departments';
import {
  useCampuses,
  useDepartmentSubcategories,
} from '../../../../hooks/useCatalogue';
import { useGeolocation } from '../../hooks/useGeolocation';
import type { GeolocationState } from '../../hooks/useGeolocation';
import { ReportForm } from './ReportForm';

vi.mock('../../../../hooks/useCatalogue', () => ({
  useDepartmentSubcategories: vi.fn(),
  useCampuses: vi.fn(),
}));

vi.mock('../../hooks/useGeolocation', () => ({
  useGeolocation: vi.fn(),
}));

const DEPARTMENT: Department = {
  id: '7',
  name: 'Security',
  description: 'Security description',
  shortName: 'Security',
  image: '',
  tagline: 'Security tagline',
  about: '',
  faqs: [],
  icon: Shield,
  allowAnonymous: false,
};

const REQUEST_LOCATION = vi.fn();

beforeEach(() => {
  vi.mocked(useDepartmentSubcategories).mockReturnValue({
    subcategories: [],
    options: [
      { value: '1', label: 'Theft' },
      { value: '2', label: 'Trespassing' },
    ],
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
    enabled: true,
  });
  vi.mocked(useCampuses).mockReturnValue({
    campuses: [],
    options: [
      { value: '1', label: 'GreenHill Main — Kasoa' },
      { value: '2', label: 'GreenHill City — Accra' },
    ],
    isLoading: false,
  });
  vi.mocked(useGeolocation).mockReturnValue({
    state: { status: 'idle' },
    request: REQUEST_LOCATION,
  });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function renderForm() {
  const onBack = vi.fn();
  const utils = render(
    <ReportForm department={DEPARTMENT} onBack={onBack} />
  );
  return { ...utils, onBack };
}

describe('ReportForm', () => {
  it('heads part 1 with the chosen team', () => {
    const { container } = renderForm();

    expect(
      screen.getByRole('heading', {
        level: 2,
        name: 'Security: tell us what happened',
      })
    ).toHaveAttribute('id', 'pr-form-heading');
    expect(container.querySelector('section')).toHaveAttribute(
      'aria-labelledby',
      'pr-form-heading'
    );
  });

  it('reads subcategories for the chosen team and the campus list', () => {
    renderForm();

    expect(useDepartmentSubcategories).toHaveBeenCalledWith('7', {
      allowFallback: false,
    });
    expect(useCampuses).toHaveBeenCalledWith({ allowFallback: false });
    expect(
      screen.getByRole('option', { name: 'Trespassing' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('option', { name: 'GreenHill City — Accra' })
    ).toBeInTheDocument();
  });

  it('returns to the categories screen', async () => {
    const user = userEvent.setup();
    const { onBack } = renderForm();

    await user.click(screen.getByRole('button', { name: 'Categories' }));

    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('starts the progress bar at zero of five', () => {
    renderForm();

    expect(screen.getByRole('progressbar')).toHaveAttribute(
      'aria-valuenow',
      '0'
    );
    expect(
      screen.getByText('Part 1 of 2 · 0 of 5 fields complete')
    ).toBeInTheDocument();
    expect(screen.getByText('0%')).toBeInTheDocument();
  });

  it('counts each of the three part 1 fields as they are filled in', async () => {
    const user = userEvent.setup();
    renderForm();

    await user.selectOptions(
      screen.getByLabelText('What kind of problem?'),
      '1'
    );
    expect(
      screen.getByText('Part 1 of 2 · 1 of 5 fields complete')
    ).toBeInTheDocument();
    expect(screen.getByText('20%')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Which campus?'), '2');
    await user.type(screen.getByLabelText('Where exactly?'), 'Block B, Room 201');

    expect(screen.getByRole('progressbar')).toHaveAttribute(
      'aria-valuenow',
      '60'
    );
    expect(
      screen.getByText('Part 1 of 2 · 3 of 5 fields complete')
    ).toBeInTheDocument();
  });

  it('blocks Next until every part 1 field is answered', async () => {
    const user = userEvent.setup();
    renderForm();

    await user.click(screen.getByRole('button', { name: /Next/ }));

    expect(screen.getByLabelText('What kind of problem?')).toHaveAttribute(
      'aria-invalid',
      'true'
    );
    expect(screen.getByLabelText('Which campus?')).toHaveAttribute(
      'aria-invalid',
      'true'
    );
    expect(screen.getByLabelText('Where exactly?')).toHaveAttribute(
      'aria-invalid',
      'true'
    );
    expect(screen.getByText('Choose the kind of problem.')).toBeInTheDocument();
    expect(screen.getByText('Choose a campus.')).toBeInTheDocument();
    expect(screen.getByText('Tell us where it happened.')).toBeInTheDocument();
    expect(screen.getByLabelText('What kind of problem?')).toHaveFocus();
  });

  it('treats a one-character place as not yet answered', async () => {
    const user = userEvent.setup();
    renderForm();

    await user.type(screen.getByLabelText('Where exactly?'), 'B');
    await user.click(screen.getByRole('button', { name: /Next/ }));

    expect(screen.getByText('Tell us where it happened.')).toBeInTheDocument();
  });

  it('clears an error as soon as the field is answered', async () => {
    const user = userEvent.setup();
    renderForm();

    await user.click(screen.getByRole('button', { name: /Next/ }));
    expect(screen.getByText('Choose a campus.')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Which campus?'), '1');

    expect(screen.queryByText('Choose a campus.')).toBeNull();
    expect(screen.getByLabelText('Which campus?')).not.toHaveAttribute(
      'aria-invalid'
    );
  });

  it('accepts a complete part 1 without reporting problems', async () => {
    const user = userEvent.setup();
    renderForm();

    await user.selectOptions(
      screen.getByLabelText('What kind of problem?'),
      '2'
    );
    await user.selectOptions(screen.getByLabelText('Which campus?'), '1');
    await user.type(screen.getByLabelText('Where exactly?'), 'Block B');
    await user.click(screen.getByRole('button', { name: /Next/ }));

    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText('Choose a campus.')).toBeNull();
    expect(screen.getByLabelText('Which campus?')).not.toHaveAttribute(
      'aria-invalid'
    );
  });

  it('asks the browser for a location only when the button is pressed', async () => {
    const user = userEvent.setup();
    renderForm();

    expect(REQUEST_LOCATION).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Use my location' }));

    expect(REQUEST_LOCATION).toHaveBeenCalledTimes(1);
  });

  it('writes a GPS reading in front of whatever else was typed', async () => {
    vi.mocked(useGeolocation).mockReturnValue({
      state: {
        status: 'success',
        latitude: 5.56789,
        longitude: -0.23456,
        accuracy: 12,
      } satisfies GeolocationState,
      request: REQUEST_LOCATION,
    });
    renderForm();

    expect(screen.getByLabelText('Where exactly?')).toHaveValue(
      'GPS 5.56789, -0.23456 · '
    );
    expect(screen.getByText('Location added')).toBeInTheDocument();
    expect(
      screen.getByText(/Accurate to about 12 m/)
    ).toBeInTheDocument();
  });

  it('shows a failed reading without losing the place field', async () => {
    const user = userEvent.setup();
    vi.mocked(useGeolocation).mockReturnValue({
      state: {
        status: 'error',
        message: 'Location access is blocked.',
      },
      request: REQUEST_LOCATION,
    });
    renderForm();

    await user.type(screen.getByLabelText('Where exactly?'), 'Block B');

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Location access is blocked.'
    );
    expect(screen.getByLabelText('Where exactly?')).toHaveValue('Block B');
  });
});
