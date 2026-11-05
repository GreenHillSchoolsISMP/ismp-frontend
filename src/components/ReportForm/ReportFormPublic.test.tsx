import {
  render,
  screen,
  cleanup,
  within,
  act,
  fireEvent,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Shield } from 'lucide-react';
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import type { Department } from '../../data/departments';
import { submitPublicReport } from '../../api/publicReport';
import {
  useCampuses,
  useDepartmentSubcategories,
  useDepartments,
  useIncidentTitleOptions,
} from '../../hooks/useCatalogue';
import { useGeolocation } from '../../pages/PublicReport/hooks/useGeolocation';
import type { GeolocationState } from '../../pages/PublicReport/hooks/useGeolocation';
import type { TrackIdentity } from '../../pages/PublicReport/tracking';
import { looksLikeTicket } from '../../pages/PublicReport/tracking';
import { ReportForm } from './ReportForm';

vi.mock('../../hooks/useCatalogue', () => ({
  useIncidentTitleOptions: vi.fn(),
  useDepartmentSubcategories: vi.fn(),
  useCampuses: vi.fn(),
  useDepartments: vi.fn(),
}));

vi.mock('../../pages/PublicReport/hooks/useGeolocation', () => ({
  useGeolocation: vi.fn(),
}));

vi.mock('../../api/publicReport', () => ({
  submitPublicReport: vi.fn(),
  failureMessage: vi.fn((error: unknown) =>
    error instanceof Error
      ? error.message
      : 'Your report could not be sent. Check your connection and try again.'
  ),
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
const SECURITY_SUBCATEGORY = 'Crime Scene Management';
const SECOND_SECURITY_SUBCATEGORY = 'Active Safety Breach';
const SECURITY_TITLE =
  'Stolen personal or school property, missing bike, lost wallet review';
const SECOND_SECURITY_TITLE =
  'Unauthorised intruder, perimeter breach, fire alarm trigger';

/** A second team, so the category chip has somewhere to switch to. */
const FACILITIES: Department = {
  ...DEPARTMENT,
  id: '8',
  name: 'Facilities Management',
  shortName: 'Facilities',
  allowAnonymous: true,
};

const TRANSPORT: Department = {
  ...DEPARTMENT,
  id: '9',
  name: 'Transport',
  shortName: 'Transport',
};

beforeEach(() => {
  vi.mocked(useDepartments).mockReturnValue({
    departments: [DEPARTMENT, FACILITIES, TRANSPORT],
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  });
  // The backend offers no incident titles by default, so the form falls back
  // to the bundled title for the chosen subcategory.
  vi.mocked(useIncidentTitleOptions).mockReturnValue({
    options: [],
    titles: [],
    isLoading: false,
    isError: false,
    enabled: false,
  });
  vi.mocked(useDepartmentSubcategories).mockReturnValue({
    subcategories: [
      {
        id: 1,
        name: 'Theft',
        priority: 'P2',
        sla: '24 hours',
        description: '',
        category: 12,
        category_name: SECURITY_SUBCATEGORY,
        department: 7,
        department_name: 'Security',
      },
      {
        id: 2,
        name: SECOND_SECURITY_TITLE,
        priority: 'P3',
        sla: '48 hours',
        description: '',
        category: 13,
        category_name: SECOND_SECURITY_SUBCATEGORY,
        department: 7,
        department_name: 'Security',
      },
    ],
    options: [
      { value: '1', label: SECURITY_SUBCATEGORY },
      { value: '2', label: SECOND_SECURITY_SUBCATEGORY },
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
    isError: false,
    refetch: vi.fn(),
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

type OnTrack = (
  identity: TrackIdentity | null,
  ticketNumber: string
) => void;

function renderForm(
  department: Department = DEPARTMENT,
  onDone?: () => void,
  onTrack?: OnTrack
) {
  const onBack = vi.fn();
  const utils = render(
    <ReportForm
      variant="public"
      department={department}
      onBack={onBack}
      onDone={onDone}
      onTrack={onTrack}
    />
  );
  return { ...utils, onBack };
}

describe('ReportForm', () => {
  it('heads the form the way the staff form does', () => {
    const { container } = renderForm();

    expect(
      screen.getByRole('heading', { level: 1, name: 'Report Incident' })
    ).toHaveAttribute('id', 'pr-form-heading');
    expect(
      screen.getByText(
        'Let us know what happened. Please provide as much detail as possible.'
      )
    ).toBeInTheDocument();

    const chip = container.querySelector('.pr-dept');
    expect(chip).not.toBeNull();
    expect(within(chip as HTMLElement).getByText('Category')).toBeInTheDocument();
    expect(within(chip as HTMLElement).getByText('Security')).toBeInTheDocument();

    expect(container.querySelector('section')).toHaveAttribute(
      'aria-labelledby',
      'pr-form-heading'
    );
  });

  it('offers no Next button and no part 1 notice', () => {
    renderForm();

    expect(screen.queryByRole('button', { name: /^next$/i })).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(
      screen.getByRole('button', { name: 'Next part' })
    ).toHaveAttribute('aria-disabled', 'true');
  });

  it('reads incident subcategories for the chosen team and the campus list', () => {
    renderForm();

    expect(useDepartmentSubcategories).toHaveBeenCalledWith('7', {
      allowFallback: false,
    });
    expect(useCampuses).toHaveBeenCalledWith({ allowFallback: false });
    expect(
      within(screen.getByLabelText('Subcategory')).getByRole('option', {
        name: SECOND_SECURITY_SUBCATEGORY,
      })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('option', { name: 'GreenHill City — Accra' })
    ).toBeInTheDocument();
  });

  it('shows only subcategories listed for the selected department', () => {
    renderForm();

    expect(
      within(screen.getByLabelText('Subcategory')).getByRole('option', {
        name: SECURITY_SUBCATEGORY,
      })
    ).toBeInTheDocument();
    expect(
      within(screen.getByLabelText('Subcategory')).getByRole('option', {
        name: SECOND_SECURITY_SUBCATEGORY,
      })
    ).toBeInTheDocument();
  });

  it('offers the incident titles the backend returns for the subcategory', () => {
    vi.mocked(useIncidentTitleOptions).mockReturnValue({
      options: [],
      titles: ['Printer jam', 'Mouse/keyboard replacement'],
      isLoading: false,
      isError: false,
      enabled: true,
    });
    renderForm();

    fireEvent.change(screen.getByLabelText('Subcategory'), {
      target: { value: SECURITY_SUBCATEGORY },
    });

    expect(useIncidentTitleOptions).toHaveBeenLastCalledWith(expect.any(String), {
      allowFallback: false,
    });
    expect(
      within(screen.getByLabelText('Incident Title'))
        .getAllByRole('option')
        .map((option) => option.textContent)
    ).toEqual([
      'Select an incident title',
      'Printer jam',
      'Mouse/keyboard replacement',
    ]);
  });

  it('changes the incident title options to match the selected subcategory', async () => {
    const user = userEvent.setup();
    renderForm();

    const title = screen.getByLabelText('Incident Title');
    // Not disabled: until a subcategory is chosen it only offers the prompt.
    expect(title).toBeEnabled();
    expect(within(title).getAllByRole('option')).toHaveLength(1);

    await user.selectOptions(
      screen.getByLabelText('Subcategory'),
      SECURITY_SUBCATEGORY
    );
    expect(title).toBeEnabled();
    expect(
      within(title).getByRole('option', { name: SECURITY_TITLE })
    ).toBeInTheDocument();
    await user.selectOptions(title, SECURITY_TITLE);

    await user.selectOptions(
      screen.getByLabelText('Subcategory'),
      SECOND_SECURITY_SUBCATEGORY
    );
    expect(title).toHaveValue('');
    expect(
      within(title).getByRole('option', { name: SECOND_SECURITY_TITLE })
    ).toBeInTheDocument();
    expect(
      within(title).queryByRole('option', { name: SECURITY_TITLE })
    ).not.toBeInTheDocument();
  });

  it('returns to the categories screen', async () => {
    const user = userEvent.setup();
    const { onBack } = renderForm();

    await user.click(screen.getByRole('button', { name: 'Back to categories' }));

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
      screen.getByLabelText('Subcategory'),
      SECURITY_SUBCATEGORY
    );
    expect(
      screen.getByText('Part 1 of 2 · 1 of 5 fields complete')
    ).toBeInTheDocument();
    expect(screen.getByText('20%')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Incident Title'), SECURITY_TITLE);
    await user.selectOptions(screen.getByLabelText('Campus'), '2');

    expect(screen.getByRole('progressbar')).toHaveAttribute(
      'aria-valuenow', '60'
    );
    expect(
      screen.getByText('Part 1 of 2 · 3 of 5 fields complete')
    ).toBeInTheDocument();
  });

  it('blocks the way on until every part 1 field is answered', async () => {
    const user = userEvent.setup();
    renderForm();

    await user.click(screen.getByRole('button', { name: 'Next part' }));

    expect(screen.getByLabelText('Incident Title')).toHaveAttribute(
      'aria-invalid',
      'true'
    );
    expect(screen.getByLabelText('Subcategory')).toHaveAttribute(
      'aria-invalid',
      'true'
    );
    expect(screen.getByLabelText('Campus')).toHaveAttribute(
      'aria-invalid',
      'true'
    );
    expect(screen.getByText('Incident title is required')).toBeInTheDocument();
    expect(
      screen.getByText('Please select a subcategory')
    ).toBeInTheDocument();
    expect(screen.getByText('Please select a campus')).toBeInTheDocument();
    // The title is the first field and is never disabled, so it takes the focus.
    expect(screen.getByLabelText('Incident Title')).toHaveFocus();
  });

  it('treats a blank title as not yet answered', async () => {
    const user = userEvent.setup();
    renderForm();

    await user.click(screen.getByRole('button', { name: 'Next part' }));

    expect(screen.getByText('Incident title is required')).toBeInTheDocument();
  });

  it('clears an error as soon as the field is answered', async () => {
    const user = userEvent.setup();
    renderForm();

    await user.click(screen.getByRole('button', { name: 'Next part' }));
    expect(screen.getByText('Please select a campus')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Campus'), '1');

    expect(screen.queryByText('Please select a campus')).toBeNull();
    expect(screen.getByLabelText('Campus')).not.toHaveAttribute(
      'aria-invalid'
    );
  });

  it('accepts a complete part 1 without reporting problems', async () => {
    const user = userEvent.setup();
    renderForm();

    await user.selectOptions(
      screen.getByLabelText('Subcategory'),
      SECOND_SECURITY_SUBCATEGORY
    );
    await user.selectOptions(
      screen.getByLabelText('Incident Title'),
      SECOND_SECURITY_TITLE
    );
    await user.selectOptions(screen.getByLabelText('Campus'), '1');
    await user.click(screen.getByRole('button', { name: 'Next part' }));

    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText('Please select a campus')).toBeNull();
    expect(
      screen.getByText('Part 2 of 2 \u00b7 3 of 5 fields complete')
    ).toBeInTheDocument();
  });
});

describe("ReportForm part moves", () => {
  /** Fills part 1 without the timers user-event would need. */
  function fillPartOne() {
    fireEvent.change(screen.getByLabelText("Subcategory"), {
      target: { value: SECURITY_SUBCATEGORY },
    });
    fireEvent.change(screen.getByLabelText("Incident Title"), {
      target: { value: SECURITY_TITLE },
    });
    fireEvent.change(screen.getByLabelText("Campus"), {
      target: { value: "1" },
    });
  }

  function tick(seconds: number) {
    for (let step = 0; step < seconds; step += 1) {
      act(() => {
        vi.advanceTimersByTime(1000);
      });
    }
  }

  const nextPart = () => screen.getByRole("button", { name: "Next part" });
  const prevPart = () => screen.getByRole("button", { name: "Previous part" });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("moves to part 2 by itself once part 1 is answered and left alone", () => {
    vi.useFakeTimers();
    renderForm();

    fillPartOne();
    expect(
      screen.getByText("Part 1 of 2 \u00b7 3 of 5 fields complete")
    ).toBeInTheDocument();

    tick(1);
    expect(
      screen.getByText("Part 2 of 2 \u00b7 3 of 5 fields complete")
    ).toBeInTheDocument();
    // Screen readers are told which part is on screen now.
    expect(screen.getByTestId("part-announcement")).toHaveTextContent(
      "Part 2 of 2"
    );
  });

  it("waits while part 1 is still unanswered", () => {
    vi.useFakeTimers();
    renderForm();

    fireEvent.change(screen.getByLabelText("Subcategory"), {
      target: { value: SECURITY_SUBCATEGORY },
    });
    tick(5);

    expect(
      screen.getByText("Part 1 of 2 \u00b7 1 of 5 fields complete")
    ).toBeInTheDocument();
    expect(screen.queryByLabelText("Location")).toBeNull();
  });

  it("moves on a moment after the last dropdown is answered", () => {
    vi.useFakeTimers();
    renderForm();

    fireEvent.change(screen.getByLabelText("Subcategory"), {
      target: { value: SECURITY_SUBCATEGORY },
    });
    fireEvent.change(screen.getByLabelText("Incident Title"), {
      target: { value: SECURITY_TITLE },
    });
    // The campus is the last answer and it comes from a dropdown.
    fireEvent.change(screen.getByLabelText("Campus"), {
      target: { value: "1" },
    });

    act(() => {
      vi.advanceTimersByTime(299);
    });
    expect(screen.queryByLabelText("Location")).toBeNull();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(screen.getByLabelText("Location")).toBeInTheDocument();
  });

  it("moves after the incident title dropdown is answered last", () => {
    vi.useFakeTimers();
    renderForm();

    fireEvent.change(screen.getByLabelText("Subcategory"), {
      target: { value: SECURITY_SUBCATEGORY },
    });
    fireEvent.change(screen.getByLabelText("Campus"), {
      target: { value: "1" },
    });
    tick(2);
    expect(screen.queryByLabelText("Location")).toBeNull();

    fireEvent.change(screen.getByLabelText("Incident Title"), {
      target: { value: SECURITY_TITLE },
    });

    act(() => {
      vi.advanceTimersByTime(299);
    });
    expect(screen.queryByLabelText("Location")).toBeNull();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(screen.getByLabelText("Location")).toBeInTheDocument();
  });

  it("moves by itself only once and leaves the arrows in charge", () => {
    vi.useFakeTimers();
    renderForm();

    fillPartOne();
    tick(1);
    expect(screen.getByLabelText("Location")).toBeInTheDocument();

    fireEvent.click(prevPart());
    fireEvent.change(screen.getByLabelText("Subcategory"), {
      target: { value: SECOND_SECURITY_SUBCATEGORY },
    });
    fireEvent.change(screen.getByLabelText("Incident Title"), {
      target: { value: SECOND_SECURITY_TITLE },
    });
    tick(5);

    expect(
      screen.getByText("Part 1 of 2 \u00b7 3 of 5 fields complete")
    ).toBeInTheDocument();

    fireEvent.click(nextPart());
    expect(screen.getByLabelText("Location")).toBeInTheDocument();
  });

  it("walks both parts with the arrows and keeps the ends closed", () => {
    renderForm();

    expect(prevPart()).toBeDisabled();

    fillPartOne();
    fireEvent.click(nextPart());
    expect(screen.getByLabelText("Location")).toBeInTheDocument();
    expect(nextPart()).toBeDisabled();

    fireEvent.click(prevPart());
    expect(
      screen.getByText("Part 1 of 2 \u00b7 3 of 5 fields complete")
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Incident Title")).toHaveValue(SECURITY_TITLE);
  });

  it("keeps part 1 open when the arrow finds a gap", async () => {
    const user = userEvent.setup();
    renderForm();

    await user.click(screen.getByRole("button", { name: "Next part" }));

    expect(
      screen.getByText("Part 1 of 2 \u00b7 0 of 5 fields complete")
    ).toBeInTheDocument();
    expect(screen.getByText("Incident title is required")).toBeInTheDocument();
  });
});

describe('ReportForm part 2', () => {
  /** Answers part 1, lets the form move on by itself and lands on part 2. */
  function tick(seconds: number) {
    for (let step = 0; step < seconds; step += 1) {
      act(() => {
        vi.advanceTimersByTime(1000);
      });
    }
  }

  function openPartTwo(department: Department = DEPARTMENT) {
    vi.useFakeTimers();
    renderForm(department);

    fireEvent.change(screen.getByLabelText('Subcategory'), {
      target: { value: SECURITY_SUBCATEGORY },
    });
    fireEvent.change(screen.getByLabelText('Incident Title'), {
      target: { value: SECURITY_TITLE },
    });
    fireEvent.change(screen.getByLabelText('Campus'), {
      target: { value: '1' },
    });

    tick(1);
  }

  function answerPartTwo() {
    fireEvent.change(screen.getByLabelText('Location'), {
      target: { value: 'Block B' },
    });
    fireEvent.change(screen.getByLabelText('Description'), {
      target: { value: 'The socket in Block B sparked twice.' },
    });
  }

  afterEach(() => {
    vi.useRealTimers();
  });

  it('recaps part 1 and asks the two remaining questions', () => {
    openPartTwo();

    expect(screen.getByTestId('part-one-summary')).toHaveTextContent(
      `Part 1: ${SECURITY_TITLE} · ${SECURITY_SUBCATEGORY} · GreenHill Main — Kasoa`
    );
    expect(screen.getByLabelText('Location')).toHaveAttribute('type', 'text');
    expect(screen.getByLabelText('Description').tagName).toBe('TEXTAREA');
    expect(screen.getByText('Add photos or files')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Submit/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^next$/i })).toBeNull();
    expect(
      screen.getByRole('button', { name: 'Previous part' })
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next part' })).toBeDisabled();
  });

  it('opens part 2 with the caret in its first field', () => {
    openPartTwo();

    expect(screen.getByLabelText('Location')).toHaveFocus();
  });

  it('goes back to part 1 with ‹ and the first field ready to type', () => {
    openPartTwo();

    fireEvent.click(screen.getByRole('button', { name: 'Previous part' }));

    expect(screen.getByLabelText('Incident Title')).toHaveFocus();
    expect(
      screen.getByText('Part 1 of 2 · 3 of 5 fields complete')
    ).toBeInTheDocument();
    expect(screen.queryByText('Add photos or files')).toBeNull();
  });

  it('carries on with the arrows after a step back, without waiting', () => {
    openPartTwo();
    fireEvent.click(screen.getByRole('button', { name: 'Previous part' }));

    tick(5);
    expect(
      screen.getByText('Part 1 of 2 · 3 of 5 fields complete')
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Next part' }));

    expect(
      screen.getByText('Part 2 of 2 · 3 of 5 fields complete')
    ).toBeInTheDocument();
  });

  it('counts the two answers on the bar until the pill takes over', () => {
    openPartTwo();

    fireEvent.change(screen.getByLabelText('Location'), {
      target: { value: 'Block B' },
    });

    expect(
      screen.getByText('Part 2 of 2 · 4 of 5 fields complete')
    ).toBeInTheDocument();
    expect(screen.getByText('80%')).toBeInTheDocument();
    expect(screen.queryByTestId('completed-pill')).toBeNull();

    answerPartTwo();

    expect(screen.getByTestId('completed-pill')).toHaveTextContent(
      /completed/i
    );
    expect(screen.queryByRole('progressbar')).toBeNull();
  });

  it('brings the bar back when a detail is taken away again', () => {
    openPartTwo();
    answerPartTwo();

    fireEvent.change(screen.getByLabelText('Description'), {
      target: { value: '' },
    });

    expect(screen.queryByTestId('completed-pill')).toBeNull();
    expect(
      screen.getByText('Part 2 of 2 · 4 of 5 fields complete')
    ).toBeInTheDocument();
  });

  it('does not count an empty incident title', () => {
    vi.useFakeTimers();
    renderForm();

    fireEvent.change(screen.getByLabelText('Incident Title'), {
      target: { value: '' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Next part' }));

    expect(
      screen.getByText('Part 1 of 2 · 0 of 5 fields complete')
    ).toBeInTheDocument();
    expect(screen.getByText('0%')).toBeInTheDocument();
    expect(screen.getByText('Incident title is required')).toBeInTheDocument();
  });

  it('counts the chosen incident subcategory', () => {
    vi.useFakeTimers();
    renderForm();

    fireEvent.change(screen.getByLabelText('Subcategory'), {
      target: { value: SECURITY_SUBCATEGORY },
    });

    expect(
      screen.getByText('Part 1 of 2 · 1 of 5 fields complete')
    ).toBeInTheDocument();
  });

  it('reaches 100% only once every required answer in both parts holds', () => {
    openPartTwo();

    // Part 1 is answered, but part 2 is still empty.
    expect(
      screen.getByText('Part 2 of 2 · 3 of 5 fields complete')
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Location'), {
      target: { value: 'Block B' },
    });
    expect(screen.getByText('80%')).toBeInTheDocument();
    expect(screen.queryByTestId('completed-pill')).toBeNull();

    // A description that is too short does not finish the form either.
    fireEvent.change(screen.getByLabelText('Description'), {
      target: { value: 'Sparks' },
    });
    expect(
      screen.getByText('Part 2 of 2 · 4 of 5 fields complete')
    ).toBeInTheDocument();
    expect(screen.getByText('At least 10 characters')).toBeInTheDocument();
    expect(screen.queryByTestId('completed-pill')).toBeNull();

    fireEvent.change(screen.getByLabelText('Description'), {
      target: { value: 'The socket in Block B sparked twice.' },
    });
    expect(screen.getByTestId('completed-pill')).toHaveTextContent(
      /completed/i
    );
    expect(screen.queryByRole('progressbar')).toBeNull();
  });

  it('blocks Submit until both part 2 answers hold', () => {
    openPartTwo();

    fireEvent.click(screen.getByRole('button', { name: /Submit/ }));

    expect(screen.getByText('Location is required')).toBeInTheDocument();
    expect(screen.getByText('Description is required')).toBeInTheDocument();
    expect(screen.getByLabelText('Location')).toHaveAttribute(
      'aria-invalid',
      'true'
    );
    expect(screen.getByLabelText('Location')).toHaveFocus();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('takes a blank description as still unanswered', () => {
    openPartTwo();

    fireEvent.change(screen.getByLabelText('Location'), {
      target: { value: 'Block B' },
    });
    fireEvent.change(screen.getByLabelText('Description'), {
      target: { value: '   ' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Submit/ }));

    expect(screen.getByText('Description is required')).toBeInTheDocument();
    expect(screen.getByLabelText('Description')).toHaveFocus();
  });

  it('opens the completed pop-up once both parts hold an answer', () => {
    openPartTwo();
    answerPartTwo();

    fireEvent.click(screen.getByRole('button', { name: /Submit/ }));

    expect(screen.queryByText('Location is required')).toBeNull();
    expect(screen.queryByText('Description is required')).toBeNull();

    const dialog = screen.getByRole('dialog', {
      name: 'Form completed successfully',
    });
    expect(
      within(dialog).getByText(
        'All the required details are filled in. You can submit your report now.'
      )
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole('button', { name: 'Review' })
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole('button', { name: 'Submit' })
    ).toBeInTheDocument();
  });

  it('keeps the answers where they were when Review closes it', () => {
    openPartTwo();
    answerPartTwo();
    fireEvent.click(screen.getByRole('button', { name: /Submit/ }));

    fireEvent.click(screen.getByRole('button', { name: 'Review' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByLabelText('Location')).toHaveValue('Block B');
    expect(screen.getByLabelText('Description')).toHaveValue(
      'The socket in Block B sparked twice.'
    );
    expect(screen.getByRole('button', { name: /Submit/ })).toBeInTheDocument();
  });

  it('asks for the contact details of a team that takes names only', () => {
    openPartTwo();
    answerPartTwo();
    fireEvent.click(screen.getByRole('button', { name: /Submit/ }));

    const done = screen.getByRole('dialog', {
      name: 'Form completed successfully',
    });
    fireEvent.click(within(done).getByRole('button', { name: 'Submit' }));

    expect(
      screen.getByRole('dialog', { name: 'Your contact details' })
    ).toBeInTheDocument();
  });

  it('offers the choice of staying anonymous where the team allows it', () => {
    openPartTwo({ ...DEPARTMENT, allowAnonymous: true });
    answerPartTwo();
    fireEvent.click(screen.getByRole('button', { name: /Submit/ }));

    const done = screen.getByRole('dialog', {
      name: 'Form completed successfully',
    });
    fireEvent.click(within(done).getByRole('button', { name: 'Submit' }));

    expect(
      screen.getByRole('dialog', { name: 'How would you like to report?' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('radio', { name: /Stay anonymous/ })
    ).toBeInTheDocument();
  });

  it('keeps what was typed when the contact pop-up is closed again', () => {
    openPartTwo({ ...DEPARTMENT, allowAnonymous: true });
    answerPartTwo();
    fireEvent.click(screen.getByRole('button', { name: /Submit/ }));

    const done = screen.getByRole('dialog', {
      name: 'Form completed successfully',
    });
    fireEvent.click(within(done).getByRole('button', { name: 'Submit' }));
    fireEvent.change(screen.getByLabelText('Full name'), {
      target: { value: 'Mary Nakimuli' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByLabelText('Description')).toHaveValue(
      'The socket in Block B sparked twice.'
    );
  });

  it('asks the browser for a location only when the button is pressed', () => {
    openPartTwo();

    expect(REQUEST_LOCATION).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Use my location' }));

    expect(REQUEST_LOCATION).toHaveBeenCalledTimes(1);
  });

  it('writes a GPS reading in front of whatever else was typed', () => {
    vi.mocked(useGeolocation).mockReturnValue({
      state: {
        status: 'success',
        latitude: 5.56789,
        longitude: -0.23456,
        accuracy: 12,
      } satisfies GeolocationState,
      request: REQUEST_LOCATION,
    });
    openPartTwo();
    tick(1);

    expect(screen.getByLabelText('Location')).toHaveValue(
      'GPS 5.56789, -0.23456 · '
    );
    expect(screen.getByText('Location added')).toBeInTheDocument();
    expect(screen.getByText(/Accurate to about 12 m/)).toBeInTheDocument();
  });

  it('shows a failed reading without losing the place field', () => {
    vi.mocked(useGeolocation).mockReturnValue({
      state: {
        status: 'error',
        message: 'Location access is blocked.',
      },
      request: REQUEST_LOCATION,
    });
    openPartTwo();

    fireEvent.change(screen.getByLabelText('Location'), {
      target: { value: 'Block B' },
    });

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Location access is blocked.'
    );
    expect(screen.getByLabelText('Location')).toHaveValue('Block B');
  });
});

describe('ReportForm sending', () => {
  const RECEIPT = {
    ticketNumber: 'INC-20261028-0016',
    trackingCode: null,
    departmentName: 'Security',
    anonymous: false,
  };

  function tick(seconds: number) {
    for (let step = 0; step < seconds; step += 1) {
      act(() => {
        vi.advanceTimersByTime(1000);
      });
    }
  }

  let onDone: () => void;

  /** Answers both parts and opens the contact pop-up. */
  function openContact(
    department: Department = DEPARTMENT,
    onTrack?: OnTrack
  ) {
    onDone = vi.fn();
    vi.useFakeTimers();
    renderForm(department, onDone, onTrack);

    fireEvent.change(screen.getByLabelText('Subcategory'), {
      target: { value: SECURITY_SUBCATEGORY },
    });
    fireEvent.change(screen.getByLabelText('Incident Title'), {
      target: { value: SECURITY_TITLE },
    });
    fireEvent.change(screen.getByLabelText('Campus'), {
      target: { value: '1' },
    });
    tick(1);

    fireEvent.change(screen.getByLabelText('Location'), {
      target: { value: 'Block B' },
    });
    fireEvent.change(screen.getByLabelText('Description'), {
      target: { value: 'The socket in Block B sparked twice.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Submit/ }));
    const done = screen.getByRole('dialog', {
      name: 'Form completed successfully',
    });
    fireEvent.click(within(done).getByRole('button', { name: 'Submit' }));
  }

  function fillContact() {
    fireEvent.change(screen.getByLabelText('Full name'), {
      target: { value: 'Mary Nakimuli' },
    });
    fireEvent.change(screen.getByLabelText('Phone number'), {
      target: { value: '0772 123 456' },
    });
    fireEvent.change(screen.getByLabelText('I am a…'), {
      target: { value: 'Parent/guardian' },
    });
    fireEvent.click(document.getElementById('pr-c-consent') as HTMLElement);
  }

  async function pressSend() {
    fireEvent.click(screen.getByRole('button', { name: /Send report/ }));
    await act(async () => {});
  }

  afterEach(() => {
    vi.useRealTimers();
  });

  it('sends the answers and the details of a named report', async () => {
    const submit = vi.mocked(submitPublicReport).mockResolvedValue(RECEIPT);
    openContact();
    fillContact();

    await pressSend();

    expect(submit).toHaveBeenCalledTimes(1);
    expect(submit.mock.calls[0][0]).toEqual({
      department: 7,
      category: 12,
      subcategory: 1,
      campus: 1,
      title: SECURITY_TITLE,
      location: 'Block B',
      description: 'The socket in Block B sparked twice.',
      name: 'Mary Nakimuli',
      phone: '+256772123456',
      email: '',
      role: 'Parent/guardian',
      anonymous: false,
      attachments: [],
    });
  });

  it('sends the category of the subcategory that was chosen', async () => {
    vi.mocked(useDepartmentSubcategories).mockReturnValue({
      subcategories: [
        {
          id: 1,
          name: 'Theft',
          category_name: SECURITY_SUBCATEGORY,
          category: 4,
          priority: 'P2',
          sla: '24 hours',
          description: '',
        },
      ],
      options: [{ value: '1', label: 'Theft' }],
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
      enabled: true,
    });
    const submit = vi.mocked(submitPublicReport).mockResolvedValue(RECEIPT);
    openContact();
    fillContact();

    await pressSend();

    expect(submit.mock.calls[0][0].category).toBe(4);
  });

  it('sends an anonymous report with no contact details at all', async () => {
    const submit = vi.mocked(submitPublicReport).mockResolvedValue({
      ...RECEIPT,
      anonymous: true,
    });
    openContact({ ...DEPARTMENT, allowAnonymous: true });

    fireEvent.click(screen.getByRole('radio', { name: /Stay anonymous/ }));
    await pressSend();

    const sent = submit.mock.calls[0][0];
    expect(sent.anonymous).toBe(true);
    expect(sent.name).toBeUndefined();
    expect(sent.phone).toBeUndefined();
    expect(sent.email).toBeUndefined();
    expect(sent.role).toBeUndefined();
  });

  it('sends nothing at all from a filled honeypot', async () => {
    const submit = vi.mocked(submitPublicReport).mockResolvedValue(RECEIPT);
    openContact();
    fillContact();
    fireEvent.change(
      document.querySelector('input[name="website"]') as HTMLInputElement,
      { target: { value: 'https://spam.example' } }
    );

    await pressSend();

    expect(submit).not.toHaveBeenCalled();
    expect(
      screen.getByRole('dialog', { name: 'Your contact details' })
    ).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: 'Report sent' })).toBeNull();
  });

  it('confirms the report and closes the details pop-up', async () => {
    vi.mocked(submitPublicReport).mockResolvedValue(RECEIPT);
    openContact();
    fillContact();

    await pressSend();

    expect(screen.queryByRole('dialog', { name: 'Your contact details' })).toBeNull();
    const sent = screen.getByRole('dialog', { name: 'Report sent' });
    expect(within(sent).getByText('INC-20261028-0016')).toBeInTheDocument();
    expect(onDone).not.toHaveBeenCalled();
  });

  it('keeps the pop-up and the typed details when the send fails', async () => {
    vi.mocked(submitPublicReport).mockRejectedValue(
      new Error('Could not reach the server.')
    );
    openContact();
    fillContact();

    await pressSend();

    expect(
      screen.getByRole('dialog', { name: 'Your contact details' })
    ).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: 'Report sent' })).toBeNull();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Could not reach the server.'
    );
    expect(screen.getByLabelText('Full name')).toHaveValue('Mary Nakimuli');
    expect(
      screen.getByRole('button', { name: /Send report/ })
    ).toBeEnabled();
  });

  it('sends again after a failure', async () => {
    const submit = vi
      .mocked(submitPublicReport)
      .mockRejectedValueOnce(new Error('Could not reach the server.'))
      .mockResolvedValue(RECEIPT);
    openContact();
    fillContact();

    await pressSend();
    await pressSend();

    expect(submit).toHaveBeenCalledTimes(2);
    expect(
      screen.getByRole('dialog', { name: 'Report sent' })
    ).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('clears everything and leaves the page on Done', async () => {
    vi.mocked(submitPublicReport).mockResolvedValue(RECEIPT);
    openContact();
    fillContact();
    await pressSend();

    fireEvent.click(
      within(screen.getByRole('dialog', { name: 'Report sent' })).getByRole(
        'button',
        { name: 'Done' }
      )
    );

    expect(onDone).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByLabelText('Incident Title')).toHaveValue('');
    expect(screen.getByLabelText('Subcategory')).toHaveValue('');
    expect(screen.queryByLabelText('Description')).toBeNull();
  });

  it('offers to follow the report only when the tracker is there', async () => {
    vi.mocked(submitPublicReport).mockResolvedValue(RECEIPT);
    openContact();
    fillContact();
    await pressSend();

    const sent = screen.getByRole('dialog', { name: 'Report sent' });
    expect(
      within(sent).queryByRole('button', { name: /Track this report/ })
    ).toBeNull();
  });

  it('follows the report with the details that were typed', async () => {
    vi.mocked(submitPublicReport).mockResolvedValue(RECEIPT);
    const track = vi.fn<OnTrack>();
    openContact(DEPARTMENT, track);
    fillContact();
    await pressSend();

    fireEvent.click(
      within(screen.getByRole('dialog', { name: 'Report sent' })).getByRole(
        'button',
        { name: /Track this report/ }
      )
    );

    expect(track).toHaveBeenCalledWith(
      { mode: 'named', name: 'Mary Nakimuli', phone: '+256772123456' },
      'INC-20261028-0016'
    );
    // The pop-up hands over a number the tracker accepts, so following the
    // report never stops at the format message.
    expect(looksLikeTicket('INC-20261028-0016')).toBe(true);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByLabelText('Incident Title')).toHaveValue('');
  });

  it('follows an anonymous report with nothing but its ticket number', async () => {
    vi.mocked(submitPublicReport).mockResolvedValue({
      ...RECEIPT,
      anonymous: true,
    });
    const track = vi.fn<OnTrack>();
    openContact({ ...DEPARTMENT, allowAnonymous: true }, track);

    fireEvent.click(screen.getByRole('radio', { name: /Stay anonymous/ }));
    await pressSend();
    fireEvent.click(
      within(screen.getByRole('dialog', { name: 'Report sent' })).getByRole(
        'button',
        { name: /Track this report/ }
      )
    );

    expect(track).toHaveBeenCalledWith(null, 'INC-20261028-0016');
  });

  it('follows an anonymous report with the code once the backend sends one', async () => {
    vi.mocked(submitPublicReport).mockResolvedValue({
      ...RECEIPT,
      trackingCode: 'K7M2QP',
      anonymous: true,
    });
    const track = vi.fn<OnTrack>();
    openContact({ ...DEPARTMENT, allowAnonymous: true }, track);

    fireEvent.click(screen.getByRole('radio', { name: /Stay anonymous/ }));
    await pressSend();

    const sent = screen.getByRole('dialog', { name: 'Report sent' });
    expect(within(sent).getByText('K7M2QP')).toBeInTheDocument();

    fireEvent.click(
      within(sent).getByRole('button', { name: /Track this report/ })
    );

    expect(track).toHaveBeenCalledWith(
      { mode: 'anon', code: 'K7M2QP' },
      'INC-20261028-0016'
    );
  });
});

describe('ReportForm category chip', () => {
  const chip = () => screen.getByRole('button', { name: /Category/ });
  const openList = () =>
    screen.getByRole('listbox', { name: 'Report a different category' });

  function pickDepartment(name: string) {
    fireEvent.click(chip());
    fireEvent.click(screen.getByRole('option', { name }));
  }

  afterEach(() => {
    vi.useRealTimers();
  });

  it('offers the departments of the backend catalogue, the current one marked', () => {
    renderForm();

    fireEvent.click(chip());

    expect(chip()).toHaveAttribute('aria-expanded', 'true');
    expect(useDepartments).toHaveBeenCalledWith({ allowFallback: false });

    const list = openList();
    expect(within(list).getAllByRole('option')).toHaveLength(3);
    expect(
      within(list).getByRole('option', { name: 'Security' })
    ).toHaveAttribute('aria-selected', 'true');
    expect(
      within(list).getByRole('option', { name: 'Transport' })
    ).toHaveAttribute('aria-selected', 'false');
  });

  it('reloads the subcategories and clears department-specific choices', () => {
    renderForm();

    fireEvent.change(screen.getByLabelText('Subcategory'), {
      target: { value: SECURITY_SUBCATEGORY },
    });
    fireEvent.change(screen.getByLabelText('Incident Title'), {
      target: { value: SECURITY_TITLE },
    });
    fireEvent.change(screen.getByLabelText('Campus'), {
      target: { value: '1' },
    });
    expect(
      screen.getByText('Part 1 of 2 · 3 of 5 fields complete')
    ).toBeInTheDocument();

    pickDepartment('Facilities Management');

    expect(useDepartmentSubcategories).toHaveBeenLastCalledWith('8', {
      allowFallback: false,
    });
    expect(screen.getByLabelText('Subcategory')).toHaveValue('');
    expect(screen.getByLabelText('Incident Title')).toHaveValue('');
    expect(screen.getByLabelText('Campus')).toHaveValue('1');
    expect(
      screen.getByText('Part 1 of 2 · 1 of 5 fields complete')
    ).toBeInTheDocument();
    expect(chip()).toHaveTextContent('Facilities Management');
  });

  it('walks the list with the keyboard and closes it with Escape', () => {
    renderForm();

    fireEvent.click(chip());
    expect(openList()).toHaveFocus();

    fireEvent.keyDown(openList(), { key: 'ArrowDown' });
    fireEvent.keyDown(openList(), { key: 'Enter' });

    expect(screen.queryByRole('listbox')).toBeNull();
    expect(useDepartmentSubcategories).toHaveBeenLastCalledWith('8', {
      allowFallback: false,
    });

    fireEvent.click(chip());
    fireEvent.keyDown(openList(), { key: 'Escape' });

    expect(screen.queryByRole('listbox')).toBeNull();
    expect(chip()).toHaveFocus();
  });

  it('draws the anonymous choice after the team that was picked', () => {
    vi.useFakeTimers();
    const transportSubcategories = [
      {
        id: 9,
        name: 'Bus breakdown',
        category: 14,
        category_name: 'Active Transit Breakdown',
        department: 9,
        department_name: 'Transport',
        priority: 'P1',
        sla: '1 hour',
        description: '',
      },
    ];
    vi.mocked(useDepartmentSubcategories).mockReturnValue({
      subcategories: transportSubcategories,
      options: [{ value: '9', label: 'Active Transit Breakdown' }],
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
      enabled: true,
    });

    renderForm(FACILITIES);
    pickDepartment('Transport');

    fireEvent.change(screen.getByLabelText('Subcategory'), {
      target: { value: 'Active Transit Breakdown' },
    });
    fireEvent.change(screen.getByLabelText('Incident Title'), {
      target: {
        value: 'School bus breakdown with students on route, active vehicle collision',
      },
    });
    fireEvent.change(screen.getByLabelText('Campus'), {
      target: { value: '1' },
    });
    act(() => {
      vi.advanceTimersByTime(1000);
    });

    fireEvent.change(screen.getByLabelText('Location'), {
      target: { value: 'Block B' },
    });
    fireEvent.change(screen.getByLabelText('Description'), {
      target: { value: 'The socket in Block B sparked twice.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Submit/ }));

    const done = screen.getByRole('dialog', {
      name: 'Form completed successfully',
    });
    fireEvent.click(within(done).getByRole('button', { name: 'Submit' }));

    expect(
      screen.getByRole('dialog', { name: 'Your contact details' })
    ).toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: /Stay anonymous/ })).toBeNull();
  });
});

describe('ReportForm dropdowns', () => {
  /** The shared select is the only frame a dropdown may sit in. */
  function expectSharedSelects(count: number) {
    const selects = screen.getAllByRole('combobox');
    expect(selects).toHaveLength(count);
    for (const select of selects) {
      expect(select).toHaveClass('select-field__input');
      const frame = select.closest('[data-testid="select-field"]');
      expect(frame).not.toBeNull();
      expect(frame?.querySelector('.select-field__chevron')).not.toBeNull();
    }
    return selects;
  }

  it('draws incident title, subcategory and campus with the shared select', () => {
    renderForm();

    const [title, subcategory, campus] = expectSharedSelects(3);
    expect(title).toBe(
      screen.getByRole('combobox', { name: 'Incident Title' })
    );
    expect(subcategory).toBe(
      screen.getByRole('combobox', { name: 'Subcategory' })
    );
    expect(campus).toBe(screen.getByRole('combobox', { name: 'Campus' }));
  });

  it('keeps the category chip out of the native dropdowns', () => {
    renderForm();

    const chip = screen.getByRole('button', { name: /Category/ });
    expect(chip).toHaveAttribute('aria-haspopup', 'listbox');
    expect(chip).not.toHaveClass('select-field__input');
    expect(chip.closest('[data-testid="select-field"]')).toBeNull();
    expect(chip.querySelector('.cat-pick__chevron')).not.toBeNull();
  });
});
