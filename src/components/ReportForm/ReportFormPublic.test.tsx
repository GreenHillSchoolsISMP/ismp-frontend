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
import { submitFailure, submitPublicReport } from '../../api/publicReport';
import {
  LOAD_ERROR_MESSAGE,
  useCampuses,
  useDepartmentSubcategories,
  useDepartments,
  useIncidentTitleOptions,
} from '../../hooks/useCatalogue';
import { useGeolocation } from '../../pages/PublicReport/hooks/useGeolocation';
import type { GeolocationState } from '../../pages/PublicReport/hooks/useGeolocation';
import type { TrackIdentity } from '../../pages/PublicReport/tracking';
import { looksLikeTicket } from '../../pages/PublicReport/tracking';
import { FALLBACK_ATTACHMENT_RULES } from '../../utils/attachmentRules';
import { ReportForm } from './ReportForm';
import { OTHER_INCIDENT_TITLE } from './incidentTitles';

vi.mock('../../hooks/useCatalogue', () => ({
  LOAD_ERROR_MESSAGE: "We couldn't load this right now. Please try again.",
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
  submitFailure: vi.fn((error: unknown) => ({
    message:
      error instanceof Error
        ? error.message
        : 'Your report could not be sent. Check your connection and try again.',
    target: 'review',
  })),
}));

vi.mock('../../hooks/useAttachmentRules', async () => {
  const { FALLBACK_ATTACHMENT_RULES } = await import(
    '../../utils/attachmentRules'
  );
  return {
    useAttachmentRules: () => ({
      rules: FALLBACK_ATTACHMENT_RULES,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    }),
  };
});

it('shows an explicit empty state when the backend has no subcategories', () => {
  vi.mocked(useDepartmentSubcategories).mockReturnValue({
    subcategories: [],
    options: [],
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
    enabled: true,
  });
  renderForm();

  expect(screen.getByText('No subcategories are available for this team right now.')).toBeInTheDocument();
  expect(
    within(screen.getByLabelText('Subcategory')).getAllByRole('option')
  ).toHaveLength(1);
});

it('offers retry when the backend subcategory request fails', () => {
  const refetch = vi.fn();
  vi.mocked(useDepartmentSubcategories).mockReturnValue({
    subcategories: [],
    options: [],
    isLoading: false,
    isError: true,
    refetch,
    enabled: true,
  });
  renderForm();

  expect(screen.getByRole('alert')).toHaveTextContent(LOAD_ERROR_MESSAGE);
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(refetch).toHaveBeenCalledTimes(1);
});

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

it('shows an explicit empty state when no titles exist for a subcategory', async () => {
  vi.mocked(useIncidentTitleOptions).mockReturnValue({
    options: [],
    titles: [],
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
    enabled: true,
  });
  renderForm();
  fireEvent.change(screen.getByLabelText('Subcategory'), {
    target: { value: '1' },
  });

  expect(
    screen.getByText('No incident titles are available for this subcategory right now.')
  ).toBeInTheDocument();
  expect(
    within(screen.getByLabelText('Incident Title')).getAllByRole('option')
  ).toHaveLength(2);
  expect(
    within(screen.getByLabelText('Incident Title')).getByRole('option', {
      name: 'Others',
    })
  ).toBeInTheDocument();
});

it('offers retry when the backend incident-title request fails', async () => {
  const refetch = vi.fn();
  vi.mocked(useIncidentTitleOptions).mockReturnValue({
    options: [],
    titles: [],
    isLoading: false,
    isError: true,
    refetch,
    enabled: true,
  });
  renderForm();
  fireEvent.change(screen.getByLabelText('Subcategory'), {
    target: { value: '1' },
  });

  expect(screen.getByRole('alert')).toHaveTextContent(LOAD_ERROR_MESSAGE);
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(refetch).toHaveBeenCalledTimes(1);
});

beforeEach(() => {
  vi.mocked(useDepartments).mockReturnValue({
    departments: [DEPARTMENT, FACILITIES, TRANSPORT],
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
    faqIsLoading: false,
    faqIsError: false,
    refetchFaqs: vi.fn(),
  });
  vi.mocked(useIncidentTitleOptions).mockImplementation((subcategoryId) => {
    const titles =
      String(subcategoryId) === '1'
        ? [SECURITY_TITLE]
        : String(subcategoryId) === '2'
          ? [SECOND_SECURITY_TITLE]
          : String(subcategoryId) === '9'
            ? [
                'School bus breakdown with students on route, active vehicle collision',
              ]
          : [];
    return {
      options: [],
      titles,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
      enabled: subcategoryId !== undefined && subcategoryId !== '',
    };
  });
  vi.mocked(useDepartmentSubcategories).mockReturnValue({
    subcategories: [
      {
        id: 1,
        name: SECURITY_SUBCATEGORY,
        priority: 'P2',
        sla: '24 hours',
        description: '',
        category: 12,
        category_name: 'Security',
        department: 7,
        department_name: 'Security',
      },
      {
        id: 2,
        name: SECOND_SECURITY_SUBCATEGORY,
        priority: 'P3',
        sla: '48 hours',
        description: '',
        category: 12,
        category_name: 'Security',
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
      refetch: vi.fn(),
      enabled: true,
    });
    renderForm();

    fireEvent.change(screen.getByLabelText('Subcategory'), {
      target: { value: '1' },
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
      'Others',
    ]);
  });

  it('lets the person type their own title after choosing Others', async () => {
    const user = userEvent.setup();
    renderForm();

    await user.selectOptions(
      screen.getByLabelText('Subcategory'),
      SECURITY_SUBCATEGORY
    );
    await user.selectOptions(screen.getByLabelText('Campus'), '1');

    const title = screen.getByLabelText('Incident Title');
    expect(screen.queryByLabelText('Your incident title')).not.toBeInTheDocument();

    await user.selectOptions(
      title,
      within(title).getByRole('option', { name: 'Others' })
    );

    const typed = screen.getByLabelText('Your incident title');
    expect(typed).toHaveValue('');
    await user.type(typed, 'Flickering lights in the science lab');

    expect(title).toHaveValue(OTHER_INCIDENT_TITLE);
    expect(typed).toHaveValue('Flickering lights in the science lab');

    fireEvent.click(screen.getByRole('button', { name: 'Next part' }));

    expect(screen.getByTestId('part-one-summary')).toHaveTextContent(
      'Flickering lights in the science lab'
    );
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
    // The subcategory is the first field to answer, so it takes the focus.
    expect(screen.getByLabelText('Subcategory')).toHaveFocus();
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
      target: { value: '1' },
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
      target: { value: '1' },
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
      target: { value: '1' },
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
      target: { value: '1' },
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
      target: { value: '2' },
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
  /** The answers a part 1 dropdown actually offers on screen. */
  function choicesOf(label: string) {
    const select = screen.getByLabelText(label) as HTMLSelectElement;
    return Array.from(select.options)
      .map((option) => option.value)
      .filter((value) => value !== '');
  }

  function choose(label: string, value: string) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  }

  function firstChoice(label: string) {
    const [value] = choicesOf(label);
    if (value === undefined) {
      throw new Error(`"${label}" offers nothing to choose from`);
    }
    return value;
  }

  /**
   * Answers part 1 with whatever the dropdowns hold, so the answers register
   * whether the lists come from the API or from the built-in incident types.
   * The subcategory goes first because it decides which titles are on offer.
   */
  function answerPartOne() {
    for (const subcategory of choicesOf('Subcategory')) {
      choose('Subcategory', subcategory);
      if (choicesOf('Incident Title').length > 0) break;
    }
    choose('Incident Title', firstChoice('Incident Title'));
    choose('Campus', firstChoice('Campus'));
  }

  /** The "›" arrow, so part 2 is reached on purpose and never by a timer. */
  function pressNextPart() {
    fireEvent.click(screen.getByRole('button', { name: 'Next part' }));
  }

  /**
   * Waits for part 2 to be drawn instead of assuming the arrow has already
   * been through, so a slow runner cannot query a part that is not there yet.
   */
  async function waitForPartTwo() {
    expect(await screen.findByTestId('part-one-summary')).toBeInTheDocument();
    expect(await screen.findByLabelText('Location')).toBeInTheDocument();
    return screen.findByTestId('file-upload-input');
  }

  function tick(seconds: number) {
    for (let step = 0; step < seconds; step += 1) {
      act(() => {
        vi.advanceTimersByTime(1000);
      });
    }
  }

  /** Answers part 1 and takes the arrow, with no timer deciding the move. */
  function openPartTwo(department: Department = DEPARTMENT) {
    vi.useFakeTimers();
    renderForm(department);
    answerPartOne();
    pressNextPart();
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
    expect(screen.getByLabelText('Photos / Attachments')).toBeInTheDocument();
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

  it('checks public attachments against the rules the backend reports', async () => {
    // applyAccept: false mimics a user choosing "All files" in the picker.
    // Real timers are fine here: nothing waits on the automatic move.
    const user = userEvent.setup({ applyAccept: false });
    renderForm();

    answerPartOne();
    // The "›" arrow moves the form on at once, so this test never races the
    // move timer; waiting below covers a runner that draws part 2 late.
    pressNextPart();

    // useAttachmentRules is mocked at the top of this file with the rules the
    // backend reports, so no GET /attachments/rules/ leaves this test.
    const picker = await waitForPartTwo();
    expect(picker).toHaveAttribute('accept', FALLBACK_ATTACHMENT_RULES.accept);
    expect(screen.getByText(/accepted files:/i)).toHaveTextContent(
      `${FALLBACK_ATTACHMENT_RULES.max_attachments} files`
    );

    await user.upload(picker, [
      new File(['photo'], 'photo.png', { type: 'image/png' }),
      new File(['MZ'], 'setup.exe', { type: 'application/octet-stream' }),
    ]);

    expect(screen.getByRole('alert')).toHaveTextContent(
      /"setup\.exe" is not accepted\. Accepted files: JPG, JPEG, PNG, PDF/
    );
    expect(screen.getByText('photo.png')).toBeInTheDocument();
    expect(screen.queryByText('setup.exe')).toBeNull();

    await user.click(screen.getByRole('button', { name: /remove photo\.png/i }));

    expect(screen.queryByText('photo.png')).toBeNull();
    expect(screen.queryByTestId('file-upload-list')).toBeNull();
  });

  it('goes back to part 1 with ‹ and the first field ready to type', () => {
    openPartTwo();

    fireEvent.click(screen.getByRole('button', { name: 'Previous part' }));

    expect(screen.getByLabelText('Subcategory')).toHaveFocus();
    expect(
      screen.getByText('Part 1 of 2 · 3 of 5 fields complete')
    ).toBeInTheDocument();
    expect(screen.queryByLabelText('Photos / Attachments')).toBeNull();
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
      target: { value: '1' },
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

  /** The choice pop-up, opened by pressing Submit on a complete form. */
  function openChoice(department: Department = DEPARTMENT) {
    openPartTwo(department);
    answerPartTwo();
    fireEvent.click(screen.getByRole('button', { name: /Submit/ }));
    return screen.getByRole('dialog', {
      name: 'How would you like to report?',
    });
  }

  it('opens the choice pop-up once both parts hold an answer', () => {
    const dialog = openChoice();

    expect(screen.queryByText('Location is required')).toBeNull();
    expect(screen.queryByText('Description is required')).toBeNull();
    expect(screen.queryByText('Form completed successfully')).toBeNull();

    expect(
      within(dialog).getByRole('radio', { name: /Share my details/ })
    ).toBeChecked();
    expect(
      within(dialog).getByRole('radio', { name: /Stay anonymous/ })
    ).not.toBeChecked();
    expect(
      within(dialog).getByRole('button', { name: /Continue/ })
    ).toBeInTheDocument();
  });

  it('greys out staying anonymous for a team that takes names only', () => {
    const dialog = openChoice();

    expect(
      within(dialog).getByRole('radio', { name: /Stay anonymous/ })
    ).toBeDisabled();
    expect(
      within(dialog).getByText(/Anonymous reports aren.t available for Security\./)
    ).toBeInTheDocument();
  });

  it('offers the choice of staying anonymous where the team allows it', () => {
    const dialog = openChoice({ ...DEPARTMENT, allowAnonymous: true });

    expect(
      within(dialog).getByRole('radio', { name: /Stay anonymous/ })
    ).toBeEnabled();
    expect(
      within(dialog).queryByText(/Anonymous reports aren.t available/)
    ).toBeNull();
  });

  it('keeps the answers where they were when the choice pop-up is closed', () => {
    const dialog = openChoice();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Back' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByLabelText('Location')).toHaveValue('Block B');
    expect(screen.getByLabelText('Description')).toHaveValue(
      'The socket in Block B sparked twice.'
    );
    expect(screen.getByRole('button', { name: /Submit/ })).toBeInTheDocument();
  });

  it('closes the choice pop-up on Escape and keeps everything typed', () => {
    openChoice();

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByLabelText('Description')).toHaveValue(
      'The socket in Block B sparked twice.'
    );
  });

  it('asks for the contact details of a team that takes names only', () => {
    const dialog = openChoice();

    fireEvent.click(within(dialog).getByRole('button', { name: /Continue/ }));

    expect(
      screen.getByRole('dialog', { name: 'Your contact details' })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('radio', { name: /Stay anonymous/ })
    ).toBeNull();
  });

  it('keeps what was typed when the contact pop-up goes back to the choice', () => {
    const dialog = openChoice({ ...DEPARTMENT, allowAnonymous: true });

    fireEvent.click(within(dialog).getByRole('button', { name: /Continue/ }));
    fireEvent.change(screen.getByLabelText('Full name'), {
      target: { value: 'Mary Nakimuli' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));

    const choice = screen.getByRole('dialog', {
      name: 'How would you like to report?',
    });
    expect(
      within(choice).getByRole('radio', { name: /Share my details/ })
    ).toBeChecked();
    expect(
      screen.queryByRole('dialog', { name: 'Your contact details' })
    ).toBeNull();

    // Walking back in shows the same details, still typed in.
    fireEvent.click(within(choice).getByRole('button', { name: /Continue/ }));
    expect(screen.getByLabelText('Full name')).toHaveValue('Mary Nakimuli');
  });

  it('asks for consent as soon as a contact detail is given', () => {
    const dialog = openChoice();
    fireEvent.click(within(dialog).getByRole('button', { name: /Continue/ }));

    const contact = screen.getByRole('dialog', {
      name: 'Your contact details',
    });
    fireEvent.change(screen.getByLabelText('Full name'), {
      target: { value: 'Mary Nakimuli' },
    });
    fireEvent.change(screen.getByLabelText('Phone number'), {
      target: { value: '0772 123 456' },
    });
    fireEvent.change(screen.getByLabelText('I am a…'), {
      target: { value: 'Parent/guardian' },
    });
    fireEvent.click(within(contact).getByRole('button', { name: 'Review' }));

    expect(
      screen.getByText('Please agree so we can contact you.')
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('dialog', { name: 'Review your report' })
    ).toBeNull();

    fireEvent.click(document.getElementById('pr-c-consent') as HTMLElement);
    fireEvent.click(within(contact).getByRole('button', { name: 'Review' }));

    const review = screen.getByRole('dialog', { name: 'Review your report' });
    expect(within(review).getByText('Mary Nakimuli')).toBeInTheDocument();
    expect(within(review).getByText('+256772123456')).toBeInTheDocument();
    expect(within(review).getByText('Parent/guardian')).toBeInTheDocument();
    expect(
      within(review).getByText('Agreed to be contacted')
    ).toBeInTheDocument();
  });

  it('goes straight to the review when staying anonymous', () => {
    const dialog = openChoice({ ...DEPARTMENT, allowAnonymous: true });

    fireEvent.click(
      within(dialog).getByRole('radio', { name: /Stay anonymous/ })
    );
    expect(
      within(dialog).getByRole('radio', { name: /Stay anonymous/ })
    ).toBeChecked();
    fireEvent.click(within(dialog).getByRole('button', { name: /Continue/ }));

    const review = screen.getByRole('dialog', { name: 'Review your report' });
    expect(within(review).getByText(/Staying anonymous/)).toBeInTheDocument();
    expect(
      screen.queryByRole('dialog', { name: 'Your contact details' })
    ).toBeNull();
  });

  it('reads every answer back in the review, with nothing to type in', () => {
    const dialog = openChoice({ ...DEPARTMENT, allowAnonymous: true });
    fireEvent.click(
      within(dialog).getByRole('radio', { name: /Stay anonymous/ })
    );
    fireEvent.click(within(dialog).getByRole('button', { name: /Continue/ }));

    const review = screen.getByRole('dialog', { name: 'Review your report' });

    // The department and the category it files under both read "Security".
    expect(within(review).getAllByText('Security')).toHaveLength(2);
    expect(within(review).getByText(SECURITY_SUBCATEGORY)).toBeInTheDocument();
    expect(within(review).getByText('GreenHill Main — Kasoa')).toBeInTheDocument();
    expect(
      within(review).getByText('The socket in Block B sparked twice.')
    ).toBeInTheDocument();
    expect(within(review).getByText('Block B')).toBeInTheDocument();
    expect(within(review).getByText(SECURITY_TITLE)).toBeInTheDocument();
    expect(within(review).getByText('None')).toBeInTheDocument();

    expect(within(review).queryByRole('textbox')).toBeNull();
    expect(within(review).queryByRole('combobox')).toBeNull();
    expect(within(review).queryByRole('checkbox')).toBeNull();
    expect(
      within(review).getByRole('button', { name: 'Edit' })
    ).toBeInTheDocument();
    expect(
      within(review).getByRole('button', { name: 'Cancel' })
    ).toBeInTheDocument();
    expect(
      within(review).getByRole('button', { name: /^Submit/ })
    ).toBeInTheDocument();
  });

  it('keeps everything when Edit closes the review', () => {
    const dialog = openChoice({ ...DEPARTMENT, allowAnonymous: true });
    fireEvent.click(
      within(dialog).getByRole('radio', { name: /Stay anonymous/ })
    );
    fireEvent.click(within(dialog).getByRole('button', { name: /Continue/ }));

    fireEvent.click(
      within(screen.getByRole('dialog', { name: 'Review your report' })).getByRole(
        'button',
        { name: 'Edit' }
      )
    );

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByLabelText('Location')).toHaveValue('Block B');
    expect(screen.getByLabelText('Description')).toHaveValue(
      'The socket in Block B sparked twice.'
    );
  });

  it('goes back to the choice pop-up when Cancel closes the review', () => {
    const dialog = openChoice({ ...DEPARTMENT, allowAnonymous: true });
    fireEvent.click(
      within(dialog).getByRole('radio', { name: /Stay anonymous/ })
    );
    fireEvent.click(within(dialog).getByRole('button', { name: /Continue/ }));

    fireEvent.click(
      within(screen.getByRole('dialog', { name: 'Review your report' })).getByRole(
        'button',
        { name: 'Cancel' }
      )
    );

    const choice = screen.getByRole('dialog', {
      name: 'How would you like to report?',
    });
    expect(
      within(choice).getByRole('radio', { name: /Stay anonymous/ })
    ).toBeChecked();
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

  /**
   * Answers both parts and presses Submit on the form, so the choice pop-up is
   * on screen and nothing has been decided yet.
   */
  function openChoice(department: Department = DEPARTMENT, onTrack?: OnTrack) {
    onDone = vi.fn();
    vi.useFakeTimers();
    renderForm(department, onDone, onTrack);

    fireEvent.change(screen.getByLabelText('Subcategory'), {
      target: { value: '1' },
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

    return screen.getByRole('dialog', {
      name: 'How would you like to report?',
    });
  }

  /** Answers both parts and opens the contact pop-up. */
  function openContact(
    department: Department = DEPARTMENT,
    onTrack?: OnTrack
  ) {
    const choice = openChoice(department, onTrack);
    fireEvent.click(within(choice).getByRole('button', { name: /Continue/ }));
  }

  /** Answers both parts, stays anonymous and opens the review pop-up. */
  function openAnonymousReview(
    department: Department = DEPARTMENT,
    onTrack?: OnTrack
  ) {
    const choice = openChoice({ ...department, allowAnonymous: true }, onTrack);
    fireEvent.click(
      within(choice).getByRole('radio', { name: /Stay anonymous/ })
    );
    fireEvent.click(within(choice).getByRole('button', { name: /Continue/ }));
    return screen.getByRole('dialog', { name: 'Review your report' });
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

  /** Presses Review on the contact pop-up and lands on the read-only review. */
  function openReviewFromContact() {
    fireEvent.click(screen.getByRole('button', { name: 'Review' }));
    return screen.getByRole('dialog', { name: 'Review your report' });
  }

  /** Presses Submit (or Try again after a failure) on the review pop-up. */
  async function pressSubmit() {
    fireEvent.click(
      within(screen.getByRole('dialog', { name: 'Review your report' })).getByRole(
        'button',
        { name: /^(Submit|Try again)/ }
      )
    );
    await act(async () => {});
  }

  /** Walks a named report all the way to the review and sends it. */
  async function pressSend() {
    openReviewFromContact();
    await pressSubmit();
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
      consent: true,
      anonymous: false,
      attachments: [],
    });
  });

  it('sends the GPS reading the location button took, both numbers together', async () => {
    vi.mocked(useGeolocation).mockReturnValue({
      state: {
        status: 'success',
        latitude: 5.56789,
        longitude: -0.23456,
        accuracy: 12,
      } satisfies GeolocationState,
      request: REQUEST_LOCATION,
    });
    const submit = vi.mocked(submitPublicReport).mockResolvedValue(RECEIPT);
    openContact();
    fillContact();

    await pressSend();

    expect(submit.mock.calls[0][0].latitude).toBe(5.56789);
    expect(submit.mock.calls[0][0].longitude).toBe(-0.23456);
  });

  it('sends the category of the subcategory that was chosen', async () => {
    vi.mocked(useDepartmentSubcategories).mockReturnValue({
      subcategories: [
        {
          id: 1,
          name: SECURITY_SUBCATEGORY,
          category_name: 'Security',
          category: 4,
          priority: 'P2',
          sla: '24 hours',
          description: '',
        },
      ],
      options: [{ value: '1', label: SECURITY_SUBCATEGORY }],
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

  it('sends an anonymous report once from the review, with no contact details', async () => {
    const submit = vi.mocked(submitPublicReport).mockResolvedValue({
      ...RECEIPT,
      anonymous: true,
    });
    const review = openAnonymousReview();

    fireEvent.click(within(review).getByRole('button', { name: /^Submit/ }));
    await act(async () => {});

    expect(submit).toHaveBeenCalledTimes(1);
    const sent = submit.mock.calls[0][0];
    expect(sent.anonymous).toBe(true);
    expect(sent.name).toBeUndefined();
    expect(sent.phone).toBeUndefined();
    expect(sent.email).toBeUndefined();
    expect(sent.role).toBeUndefined();
    expect(
      screen.getByRole('dialog', { name: 'Report sent' })
    ).toBeInTheDocument();
  });

  it('keeps the review open with the message when the send fails', async () => {
    vi.mocked(submitPublicReport).mockRejectedValue(
      new Error('Could not reach the server.')
    );
    const review = openAnonymousReview();

    fireEvent.click(within(review).getByRole('button', { name: /^Submit/ }));
    await act(async () => {});

    expect(
      screen.getByRole('dialog', { name: 'Review your report' })
    ).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Could not reach the server.'
    );
    expect(
      screen.getByRole('button', { name: /Try again/ })
    ).toBeInTheDocument();
  });

  it('brings the contact pop-up back when the consent box was the problem', async () => {
    vi.mocked(submitPublicReport).mockRejectedValue(
      new Error(
        'Please agree to be contacted, or choose to report anonymously.'
      )
    );
    vi.mocked(submitFailure).mockReturnValueOnce({
      message:
        'Please agree to be contacted, or choose to report anonymously.',
      target: 'consent',
    });
    openContact();
    fillContact();

    await pressSend();

    expect(
      screen.queryByRole('dialog', { name: 'Review your report' })
    ).toBeNull();
    const contact = screen.getByRole('dialog', {
      name: 'Your contact details',
    });
    expect(
      within(contact).getByText(
        'Please agree to be contacted, or choose to report anonymously.'
      )
    ).toBeInTheDocument();
    // Nothing typed was lost on the way back.
    expect(screen.getByLabelText('Full name')).toHaveValue('Mary Nakimuli');
    expect(screen.getByLabelText('Phone number')).toHaveValue('0772 123 456');
    expect(submitFailure).toHaveBeenCalledTimes(1);
  });

  it('takes Escape on the review as Cancel and goes back to the details', () => {
    openContact();
    fillContact();
    openReviewFromContact();

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(
      screen.queryByRole('dialog', { name: 'Review your report' })
    ).toBeNull();
    expect(
      screen.getByRole('dialog', { name: 'Your contact details' })
    ).toBeInTheDocument();
    // Nothing typed is lost on the way back.
    expect(screen.getByLabelText('Full name')).toHaveValue('Mary Nakimuli');
    expect(screen.getByLabelText('Phone number')).toHaveValue('0772 123 456');
  });

  it('cannot be closed with Escape while the report is on its way', () => {
    vi.mocked(submitPublicReport).mockReturnValue(new Promise<never>(() => {}));
    openContact();
    fillContact();
    openReviewFromContact();

    fireEvent.click(
      within(
        screen.getByRole('dialog', { name: 'Review your report' })
      ).getByRole('button', { name: /^Submit/ })
    );
    expect(screen.getByRole('button', { name: /Sending/ })).toBeDisabled();

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(
      screen.getByRole('dialog', { name: 'Review your report' })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('dialog', { name: 'Your contact details' })
    ).toBeNull();
  });

  it('hands the caret back to the form when Edit closes the review', () => {
    const choice = openChoice({ ...DEPARTMENT, allowAnonymous: true });
    fireEvent.click(
      within(choice).getByRole('radio', { name: /Stay anonymous/ })
    );
    fireEvent.click(within(choice).getByRole('button', { name: /Continue/ }));

    fireEvent.click(
      within(
        screen.getByRole('dialog', { name: 'Review your report' })
      ).getByRole('button', { name: 'Edit' })
    );

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('button', { name: /^Submit/ })).toHaveFocus();
  });

  it('sends nothing at all from a filled honeypot', async () => {
    const submit = vi.mocked(submitPublicReport).mockResolvedValue(RECEIPT);
    openContact();
    fillContact();
    fireEvent.change(
      document.querySelector('input[name="website"]') as HTMLInputElement,
      { target: { value: 'https://spam.example' } }
    );

    fireEvent.click(screen.getByRole('button', { name: 'Review' }));
    await act(async () => {});

    expect(submit).not.toHaveBeenCalled();
    expect(
      screen.getByRole('dialog', { name: 'Your contact details' })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('dialog', { name: 'Review your report' })
    ).toBeNull();
    expect(screen.queryByRole('dialog', { name: 'Report sent' })).toBeNull();
  });

  it('confirms the report and closes the review pop-up', async () => {
    vi.mocked(submitPublicReport).mockResolvedValue(RECEIPT);
    openContact();
    fillContact();

    await pressSend();

    expect(
      screen.queryByRole('dialog', { name: 'Review your report' })
    ).toBeNull();
    expect(
      screen.queryByRole('dialog', { name: 'Your contact details' })
    ).toBeNull();
    const sent = screen.getByRole('dialog', { name: 'Report sent' });
    expect(within(sent).getByText('INC-20261028-0016')).toBeInTheDocument();
    expect(onDone).not.toHaveBeenCalled();
  });

  it('keeps the review and the typed details when the send fails', async () => {
    vi.mocked(submitPublicReport).mockRejectedValue(
      new Error('Could not reach the server.')
    );
    openContact();
    fillContact();

    await pressSend();

    expect(
      screen.getByRole('dialog', { name: 'Review your report' })
    ).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: 'Report sent' })).toBeNull();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Could not reach the server.'
    );
    expect(screen.getByRole('button', { name: /Try again/ })).toBeEnabled();

    // Cancel walks back to the details, still typed in.
    fireEvent.click(
      within(
        screen.getByRole('dialog', { name: 'Review your report' })
      ).getByRole('button', { name: 'Cancel' })
    );

    expect(
      screen.getByRole('dialog', { name: 'Your contact details' })
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Full name')).toHaveValue('Mary Nakimuli');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('sends again after a failure', async () => {
    const submit = vi
      .mocked(submitPublicReport)
      .mockRejectedValueOnce(new Error('Could not reach the server.'))
      .mockResolvedValue(RECEIPT);
    openContact();
    fillContact();
    openReviewFromContact();

    await pressSubmit();
    expect(screen.getByRole('alert')).toBeInTheDocument();

    await pressSubmit();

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
      { mode: 'named', name: 'Mary Nakimuli', proof: '+256772123456' },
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
    openAnonymousReview(DEPARTMENT, track);

    await pressSubmit();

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
      trackingCode: 'K7M2-9QXA',
      anonymous: true,
    });
    const track = vi.fn<OnTrack>();
    openAnonymousReview(DEPARTMENT, track);

    await pressSubmit();

    const sent = screen.getByRole('dialog', { name: 'Report sent' });
    expect(within(sent).getByText('K7M2-9QXA')).toBeInTheDocument();

    fireEvent.click(
      within(sent).getByRole('button', { name: /Track this report/ })
    );

    expect(track).toHaveBeenCalledWith(
      { mode: 'anon', code: 'K7M2-9QXA' },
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
      target: { value: '1' },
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

  it('asks about anonymity after the team that was picked', () => {
    vi.useFakeTimers();
    const transportSubcategories = [
      {
        id: 9,
        name: 'Active Transit Breakdown',
        category: 14,
        category_name: 'Transport',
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
      target: { value: '9' },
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

    const choice = screen.getByRole('dialog', {
      name: 'How would you like to report?',
    });
    expect(
      within(choice).getByRole('radio', { name: /Stay anonymous/ })
    ).toBeDisabled();
    expect(
      within(choice).getByText(/Anonymous reports aren.t available for Transport\./)
    ).toBeInTheDocument();

    fireEvent.click(within(choice).getByRole('button', { name: /Continue/ }));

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

  it('draws subcategory, campus and incident title with the shared select', () => {
    renderForm();

    const [subcategory, campus, title] = expectSharedSelects(3);
    expect(subcategory).toBe(
      screen.getByRole('combobox', { name: 'Subcategory' })
    );
    expect(campus).toBe(screen.getByRole('combobox', { name: 'Campus' }));
    expect(title).toBe(
      screen.getByRole('combobox', { name: 'Incident Title' })
    );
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
