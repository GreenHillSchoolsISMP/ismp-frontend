import {
  render,
  screen,
  cleanup,
  within,
  act,
  fireEvent,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Shield } from 'lucide-react';
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import type { Department } from '../../data/departments';
import { submitFailure, submitPublicReport } from '../../api/publicReport';
import { reverseGeocode } from '../../api/reverseGeocode';
import {
  LOAD_ERROR_MESSAGE,
  useCampuses,
  useDepartmentSubcategories,
  useDepartments,
  useIncidentTitleOptions,
  useSchools,
} from '../../hooks/useCatalogue';
import { useGeolocation } from '../../pages/PublicReport/hooks/useGeolocation';
import type { GeolocationState } from '../../pages/PublicReport/hooks/useGeolocation';
import { looksLikeTicket } from '../../pages/PublicReport/tracking';
import { FALLBACK_ATTACHMENT_RULES } from '../../utils/attachmentRules';
import { hasUnsavedInput, trackUnsavedInput } from '../../utils/unsavedInput';
import { ReportForm } from './ReportForm';
import { OTHER_INCIDENT_TITLE } from './incidentTitles';

vi.mock('../../hooks/useCatalogue', () => ({
  LOAD_ERROR_MESSAGE: "We couldn't load this right now. Please try again.",
  useIncidentTitleOptions: vi.fn(),
  useDepartmentSubcategories: vi.fn(),
  useCampuses: vi.fn(),
  useDepartments: vi.fn(),
  useSchools: vi.fn(),
}));

vi.mock('../../api/reverseGeocode', () => ({
  reverseGeocode: vi.fn(),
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
      { value: '1', label: 'Greenhill Kibuli' },
      { value: '2', label: 'Greenhill International' },
    ],
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  });
  vi.mocked(useSchools).mockImplementation((campusId) => {
    const schools =
      campusId === '1'
        ? [
            { id: 1, name: 'Greenhill Academy Nursery - Kibuli', campus: 1 },
            { id: 2, name: 'Greenhill Academy Primary - Kibuli', campus: 1 },
            { id: 3, name: 'Greenhill Academy Secondary - Kibuli', campus: 1 },
          ]
        : campusId === '2'
          ? [{ id: 4, name: 'Greenhill International - Kansanga', campus: 2 }]
          : [];
    return {
      schools,
      options: schools.map((school) => ({
        value: String(school.id),
        label: school.name,
      })),
      isLoading: false,
      isFetching: false,
      isError: false,
      refetch: vi.fn(),
    };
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

type OnTrack = (ticketNumber: string) => void;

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

const next = () => screen.getByRole('button', { name: 'Next' });
const back = () => screen.getByRole('button', { name: 'Back' });

function answerStepOne(subcategory = '1', title = SECURITY_TITLE) {
  fireEvent.change(screen.getByLabelText('Subcategory'), {
    target: { value: subcategory },
  });
  fireEvent.change(screen.getByLabelText('Incident Title'), {
    target: { value: title },
  });
}

function answerStepTwo(campus = '1', location = 'Block B') {
  fireEvent.change(screen.getByLabelText('Campus'), {
    target: { value: campus },
  });
  fireEvent.change(screen.getByLabelText('School'), {
    target: { value: campus === '1' ? '2' : '4' },
  });
  fireEvent.change(screen.getByLabelText('Location'), {
    target: { value: location },
  });
}

function answerStory(
  description = 'The socket in Block B sparked twice.'
) {
  fireEvent.change(screen.getByLabelText('Description'), {
    target: { value: description },
  });
}

/** Answers step 1 and presses Next, so step 2 is on screen. */
function reachStepTwo() {
  answerStepOne();
  fireEvent.click(next());
}

/** Answers steps 1 and 2 and presses Next twice, so step 3 is on screen. */
function reachStepThree() {
  reachStepTwo();
  answerStepTwo();
  fireEvent.click(next());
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

  it('opens on step 1 of 3 with Back out of the way', () => {
    renderForm();

    expect(
      screen.getByRole('navigation', { name: 'Form steps' })
    ).toBeInTheDocument();
    expect(screen.getByText('Step 1 of 3')).toBeInTheDocument();
    expect(
      screen.getByRole('listitem', { current: 'step' })
    ).toHaveTextContent('What happened');
    expect(back()).toBeDisabled();
    expect(next()).toBeEnabled();
    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('asks only for the subcategory and title on step 1', () => {
    renderForm();

    expect(screen.getByLabelText('Subcategory')).toBeInTheDocument();
    expect(screen.getByLabelText('Incident Title')).toBeInTheDocument();
    expect(screen.queryByLabelText('Campus')).toBeNull();
    expect(screen.queryByLabelText('Location')).toBeNull();
    expect(screen.queryByLabelText('Description')).toBeNull();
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

    answerStepOne();
    fireEvent.click(next());
    expect(
      screen.getByRole('option', { name: 'Greenhill International' })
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

    fireEvent.click(next());

    // Step 2 opens, so the typed title was accepted.
    expect(screen.getByLabelText('Campus')).toBeInTheDocument();
    expect(screen.getByText('Step 2 of 3')).toBeInTheDocument();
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
});

describe('ReportForm steps', () => {
  it('blocks Next until the subcategory and title are answered', async () => {
    const user = userEvent.setup();
    renderForm();

    await user.click(next());

    expect(screen.getByLabelText('Incident Title')).toHaveAttribute(
      'aria-invalid',
      'true'
    );
    expect(screen.getByLabelText('Subcategory')).toHaveAttribute(
      'aria-invalid',
      'true'
    );
    expect(screen.getByText('Incident title is required')).toBeInTheDocument();
    expect(screen.getByText('Please select a subcategory')).toBeInTheDocument();
    // The campus belongs to step 2, so it is not asked about yet.
    expect(screen.queryByText('Please select a campus')).toBeNull();
    expect(screen.getByText('Step 1 of 3')).toBeInTheDocument();
    // The subcategory is the first field to answer, so it takes the focus.
    expect(screen.getByLabelText('Subcategory')).toHaveFocus();
  });

  it('clears an error as soon as the field is answered', async () => {
    const user = userEvent.setup();
    renderForm();

    await user.click(next());
    expect(screen.getByText('Please select a subcategory')).toBeInTheDocument();

    await user.selectOptions(
      screen.getByLabelText('Subcategory'),
      SECOND_SECURITY_SUBCATEGORY
    );

    expect(screen.queryByText('Please select a subcategory')).toBeNull();
    expect(screen.getByLabelText('Subcategory')).not.toHaveAttribute(
      'aria-invalid'
    );
  });

  it('moves to step 2 and reads it out, with the caret in the campus', async () => {
    const user = userEvent.setup();
    renderForm();

    answerStepOne();
    await user.click(next());

    expect(screen.getByText('Step 2 of 3')).toBeInTheDocument();
    expect(screen.getByTestId('step-announcement')).toHaveTextContent(
      'Step 2 of 3: Where'
    );
    expect(screen.getByLabelText('Campus')).toHaveFocus();
    expect(screen.getByLabelText('Location')).toBeInTheDocument();
    expect(screen.queryByLabelText('Subcategory')).toBeNull();
    expect(back()).toBeEnabled();
  });

  it('lets an incident continue without selecting an optional school', async () => {
    const user = userEvent.setup();
    renderForm();
    answerStepOne();
    await user.click(next());

    fireEvent.change(screen.getByLabelText('Campus'), {
      target: { value: '1' },
    });
    fireEvent.change(screen.getByLabelText('Location'), {
      target: { value: 'Block B' },
    });
    await user.click(next());

    expect(screen.getByLabelText('Description')).toBeInTheDocument();
  });

  it('blocks Next on step 2 until the campus and location are answered', () => {
    renderForm();
    reachStepTwo();

    fireEvent.click(next());

    expect(screen.getByText('Please select a campus')).toBeInTheDocument();
    expect(screen.getByText('Location is required')).toBeInTheDocument();
    expect(screen.getByLabelText('Campus')).toHaveFocus();
    expect(screen.getByText('Step 2 of 3')).toBeInTheDocument();
  });

  it('shows step 3 with the story and the attachments, and a Submit button', () => {
    renderForm();
    reachStepThree();

    expect(screen.getByText('Step 3 of 3')).toBeInTheDocument();
    expect(screen.getByLabelText('Description').tagName).toBe('TEXTAREA');
    expect(screen.getByLabelText('Photos')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Submit/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Next' })).toBeNull();
    expect(screen.getByLabelText('Description')).toHaveFocus();
  });

  it('goes back a step with Back and keeps the answers', () => {
    renderForm();
    reachStepThree();

    fireEvent.click(back());
    expect(screen.getByText('Step 2 of 3')).toBeInTheDocument();
    expect(screen.getByLabelText('Location')).toHaveValue('Block B');

    fireEvent.click(back());
    expect(screen.getByText('Step 1 of 3')).toBeInTheDocument();
    expect(screen.getByLabelText('Incident Title')).toHaveValue(SECURITY_TITLE);
    expect(screen.getByLabelText('Subcategory')).toHaveFocus();
  });

  it('jumps back to a finished step from the trail', () => {
    renderForm();
    reachStepThree();

    fireEvent.click(
      screen.getByRole('button', { name: /Step 1: What happened, done/ })
    );

    expect(screen.getByText('Step 1 of 3')).toBeInTheDocument();
    expect(screen.getByLabelText('Subcategory')).toHaveValue('1');
    // Steps still ahead are not buttons.
    expect(screen.queryByRole('button', { name: /Step 3/ })).toBeNull();
  });

  it('marks finished steps as done in the trail', () => {
    renderForm();
    reachStepThree();

    const items = screen.getAllByRole('listitem');
    expect(items[0]).toHaveClass('fs-done');
    expect(items[1]).toHaveClass('fs-done');
    expect(items[2]).toHaveClass('fs-current');
  });

  it('takes only photos, checked against the rules the backend reports', async () => {
    // applyAccept: false mimics a user choosing "All files" in the picker.
    const user = userEvent.setup({ applyAccept: false });
    renderForm();

    reachStepThree();

    // useAttachmentRules is mocked at the top of this file with the rules the
    // backend reports, so no GET /attachments/rules/ leaves this test.
    const picker = await screen.findByTestId('file-upload-input');
    expect(picker).toHaveAttribute('accept', '.jpg,.jpeg,.png');
    expect(screen.getByText(/accepted photos:/i)).toHaveTextContent(
      `${FALLBACK_ATTACHMENT_RULES.max_attachments} files`
    );

    await user.upload(picker, [
      new File(['photo'], 'photo.png', { type: 'image/png' }),
      new File(['%PDF-'], 'notes.pdf', { type: 'application/pdf' }),
      new File(['MZ'], 'setup.exe', { type: 'application/octet-stream' }),
    ]);

    expect(screen.getByRole('alert')).toHaveTextContent(
      /"notes\.pdf", "setup\.exe" are not accepted\. Accepted files: JPG, JPEG, PNG\./
    );
    expect(screen.getByText('photo.png')).toBeInTheDocument();
    expect(screen.queryByText('notes.pdf')).toBeNull();
    expect(screen.queryByText('setup.exe')).toBeNull();

    await user.click(screen.getByRole('button', { name: /remove photo\.png/i }));

    expect(screen.queryByText('photo.png')).toBeNull();
    expect(screen.queryByTestId('file-upload-list')).toBeNull();
  });

  it('shows a thumbnail of each attached photo', async () => {
    const created = vi.fn(() => 'blob:preview-1');
    const revoked = vi.fn();
    Object.assign(URL, { createObjectURL: created, revokeObjectURL: revoked });
    const user = userEvent.setup({ applyAccept: false });
    renderForm();
    reachStepThree();

    await user.upload(await screen.findByTestId('file-upload-input'), [
      new File(['photo'], 'photo.png', { type: 'image/png' }),
    ]);

    const thumb = await screen.findByRole('button', { name: 'View photo photo.png' });
    expect(thumb.querySelector('img')).toHaveAttribute('src', 'blob:preview-1');

    await user.click(screen.getByRole('button', { name: /remove photo\.png/i }));
    expect(revoked).toHaveBeenCalledWith('blob:preview-1');
  });

  it('holds Submit back until the description is long enough', () => {
    renderForm();
    reachStepThree();

    fireEvent.click(screen.getByRole('button', { name: /Submit/ }));
    expect(screen.getByText('Description is required')).toBeInTheDocument();
    expect(screen.getByLabelText('Description')).toHaveAttribute(
      'aria-invalid',
      'true'
    );
    expect(screen.getByLabelText('Description')).toHaveFocus();
    expect(screen.queryByRole('dialog')).toBeNull();

    // A description that is too short does not pass either.
    fireEvent.change(screen.getByLabelText('Description'), {
      target: { value: 'Sparks' },
    });
    expect(screen.getByText('At least 10 characters')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Submit/ }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('takes a blank description as still unanswered', () => {
    renderForm();
    reachStepThree();

    fireEvent.change(screen.getByLabelText('Description'), {
      target: { value: '   ' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Submit/ }));

    expect(screen.getByText('Description is required')).toBeInTheDocument();
    expect(screen.getByLabelText('Description')).toHaveFocus();
  });

  it('sends the person back to an earlier step that was emptied', () => {
    renderForm();
    reachStepThree();
    answerStory();

    // Going back and clearing the location leaves step 2 incomplete.
    fireEvent.click(back());
    fireEvent.change(screen.getByLabelText('Location'), {
      target: { value: '' },
    });
    fireEvent.click(next());

    expect(screen.getByText('Location is required')).toBeInTheDocument();
    expect(screen.getByText('Step 2 of 3')).toBeInTheDocument();
  });

  it('moves on with Enter inside a field, like the Next button', () => {
    renderForm();
    answerStepOne();

    fireEvent.submit(screen.getByLabelText('Incident Title').closest('form')!);

    expect(screen.getByText('Step 2 of 3')).toBeInTheDocument();
  });

  /** The choice pop-up, opened by pressing Submit on a complete form. */
  function openChoice(department: Department = DEPARTMENT) {
    renderForm(department);
    reachStepThree();
    answerStory();
    fireEvent.click(screen.getByRole('button', { name: /Submit/ }));
    return screen.getByRole('dialog', {
      name: 'How would you like to report?',
    });
  }

  it('opens the choice pop-up once every step holds an answer', () => {
    const dialog = openChoice();

    expect(screen.queryByText('Location is required')).toBeNull();
    expect(screen.queryByText('Description is required')).toBeNull();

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
    expect(screen.getByLabelText('Description')).toHaveValue(
      'The socket in Block B sparked twice.'
    );
    expect(screen.getByRole('button', { name: /Submit/ })).toBeInTheDocument();
    fireEvent.click(back());
    expect(screen.getByLabelText('Location')).toHaveValue('Block B');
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
    fireEvent.click(
      within(
        screen.getByRole('dialog', { name: 'Your contact details' })
      ).getByRole('button', { name: 'Back' })
    );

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

    // The department is kept out of sight; only the category is read back.
    expect(within(review).getAllByText('Security')).toHaveLength(1);
    expect(within(review).queryByText('Department')).toBeNull();
    expect(within(review).getByText(SECURITY_SUBCATEGORY)).toBeInTheDocument();
    expect(within(review).getByText('Greenhill Kibuli')).toBeInTheDocument();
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
    expect(screen.getByLabelText('Description')).toHaveValue(
      'The socket in Block B sparked twice.'
    );
    fireEvent.click(back());
    expect(screen.getByLabelText('Location')).toHaveValue('Block B');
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
    renderForm();
    reachStepTwo();

    expect(REQUEST_LOCATION).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Use my location' }));

    expect(REQUEST_LOCATION).toHaveBeenCalledTimes(1);
  });

  const GPS_SUCCESS: GeolocationState = {
    status: 'success',
    latitude: 5.56789,
    longitude: -0.23456,
    accuracy: 12,
  };

  it('writes the name of the place the GPS found in front of whatever else was typed', async () => {
    vi.mocked(reverseGeocode).mockResolvedValue('Kisaasi Road, Kampala');
    vi.mocked(useGeolocation).mockReturnValue({
      state: GPS_SUCCESS,
      request: REQUEST_LOCATION,
    });
    renderForm();
    reachStepTwo();

    await waitFor(() =>
      expect(screen.getByLabelText('Location')).toHaveValue('Kisaasi Road, Kampala · ')
    );
    expect(reverseGeocode).toHaveBeenCalledWith(
      5.56789,
      -0.23456,
      expect.anything(),
      12
    );
    expect(screen.getByText('Location added')).toBeInTheDocument();
    expect(screen.getByText(/Kisaasi Road, Kampala\./)).toBeInTheDocument();
    expect(screen.getByText(/Accurate to about 12 m/)).toBeInTheDocument();
  });

  it('falls back to the coordinates when the place has no name', async () => {
    vi.mocked(reverseGeocode).mockResolvedValue(null);
    vi.mocked(useGeolocation).mockReturnValue({
      state: GPS_SUCCESS,
      request: REQUEST_LOCATION,
    });
    renderForm();
    reachStepTwo();

    await waitFor(() =>
      expect(screen.getByLabelText('Location')).toHaveValue('GPS 5.56789, -0.23456 · ')
    );
  });

  it('shows a failed reading without losing the place field', () => {
    vi.mocked(useGeolocation).mockReturnValue({
      state: {
        status: 'error',
        message: 'Location access is blocked.',
      },
      request: REQUEST_LOCATION,
    });
    renderForm();
    reachStepTwo();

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
    departmentName: 'Security',
    anonymous: false,
  };

  let onDone: () => void;

  /**
   * Answers both parts and presses Submit on the form, so the choice pop-up is
   * on screen and nothing has been decided yet.
   */
  function openChoice(department: Department = DEPARTMENT, onTrack?: OnTrack) {
    onDone = vi.fn();
    vi.useFakeTimers();
    renderForm(department, onDone, onTrack);

    reachStepThree();
    answerStory();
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
      school: 2,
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

  it('follows the report by its ticket number', async () => {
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

    expect(track).toHaveBeenCalledWith('INC-20261028-0016');
    // The pop-up hands over a number the tracker accepts, so following the
    // report never stops at the format message.
    expect(looksLikeTicket('INC-20261028-0016')).toBe(true);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByLabelText('Incident Title')).toHaveValue('');
  });

  it('follows an anonymous report the same way', async () => {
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

    expect(track).toHaveBeenCalledWith('INC-20261028-0016');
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

    answerStepOne();
    expect(screen.getByLabelText('Subcategory')).toHaveValue('1');

    pickDepartment('Facilities Management');

    expect(useDepartmentSubcategories).toHaveBeenLastCalledWith('8', {
      allowFallback: false,
    });
    expect(screen.getByLabelText('Subcategory')).toHaveValue('');
    expect(screen.getByLabelText('Incident Title')).toHaveValue('');
    expect(chip()).toHaveTextContent('Facilities Management');
  });

  it('keeps the campus and location when another team is picked', () => {
    renderForm();
    reachStepTwo();
    answerStepTwo('2', 'Gate 3');

    pickDepartment('Facilities Management');

    expect(screen.getByLabelText('Campus')).toHaveValue('2');
    expect(screen.getByLabelText('Location')).toHaveValue('Gate 3');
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

    answerStepOne(
      '9',
      'School bus breakdown with students on route, active vehicle collision'
    );
    fireEvent.click(next());
    answerStepTwo();
    fireEvent.click(next());
    answerStory();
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

  it('draws subcategory, incident title, campus and school with shared selects', () => {
    renderForm();

    const [subcategory, title] = expectSharedSelects(2);
    expect(subcategory).toBe(
      screen.getByRole('combobox', { name: 'Subcategory' })
    );
    expect(title).toBe(
      screen.getByRole('combobox', { name: 'Incident Title' })
    );

    reachStepTwo();
    const [campus, school] = expectSharedSelects(2);
    expect(campus).toBe(screen.getByRole('combobox', { name: 'Campus' }));
    expect(school).toBe(screen.getByRole('combobox', { name: 'School' }));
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

describe('a report being written', () => {
  let stopTracking: () => void = () => undefined;

  beforeEach(() => {
    stopTracking = trackUnsavedInput();
  });

  afterEach(() => {
    stopTracking();
    stopTracking = () => undefined;
  });

  it('counts as unsaved input as soon as the user types into it', async () => {
    const user = userEvent.setup();
    renderForm();
    reachStepTwo();

    // A controlled field: React writes the state back into it as the user types,
    // so only the recorded edit can tell that the page is now dirty.
    await user.type(screen.getByLabelText('Location'), 'Block B');

    expect(hasUnsavedInput()).toBe(true);
  });
});
