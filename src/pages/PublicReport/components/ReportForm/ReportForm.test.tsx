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

function renderForm(department: Department = DEPARTMENT) {
  const onBack = vi.fn();
  const utils = render(
    <ReportForm department={department} onBack={onBack} />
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

describe("ReportForm part 1 notice", () => {
  async function completePartOne(user: ReturnType<typeof userEvent.setup>) {
    await user.selectOptions(
      screen.getByLabelText("What kind of problem?"),
      "1"
    );
    await user.selectOptions(screen.getByLabelText("Which campus?"), "1");
    await user.type(screen.getByLabelText("Where exactly?"), "Block B");
  }

  /** Fills part 1 without the timers user-event would need. */
  function fillPartOne() {
    fireEvent.change(screen.getByLabelText("What kind of problem?"), {
      target: { value: "1" },
    });
    fireEvent.change(screen.getByLabelText("Which campus?"), {
      target: { value: "1" },
    });
    fireEvent.change(screen.getByLabelText("Where exactly?"), {
      target: { value: "Block B" },
    });
  }

  function tick(seconds: number) {
    for (let step = 0; step < seconds; step += 1) {
      act(() => {
        vi.advanceTimersByTime(1000);
      });
    }
  }

  afterEach(() => {
    vi.useRealTimers();
  });

  it("opens the notice when Next is pressed", async () => {
    const user = userEvent.setup();
    renderForm();

    await completePartOne(user);
    await user.click(screen.getByRole("button", { name: /Next/ }));

    const dialog = screen.getByRole("dialog", { name: "Part 1 complete" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog).toHaveAttribute("aria-describedby", "pr-m-d");
    expect(within(dialog).queryByRole("button")).toBeNull();
    expect(within(dialog).getByText("5")).toBeInTheDocument();
  });

  it("cannot be dismissed with Escape or a click outside", async () => {
    const user = userEvent.setup();
    renderForm();

    await completePartOne(user);
    await user.click(screen.getByRole("button", { name: /Next/ }));
    await user.keyboard("{Escape}");
    await user.click(document.querySelector(".pr-modal-wrap") as HTMLElement);

    expect(
      screen.getByRole("dialog", { name: "Part 1 complete" })
    ).toBeInTheDocument();
  });

  it("opens the notice on its own once the answers settle", () => {
    vi.useFakeTimers();
    renderForm();

    fillPartOne();
    expect(screen.queryByRole("dialog")).toBeNull();

    tick(1);
    expect(screen.queryByRole("dialog")).toBeNull();

    tick(1);
    expect(
      screen.getByRole("dialog", { name: "Part 1 complete" })
    ).toBeInTheDocument();
  });

  it("waits while part 1 is still unanswered", () => {
    vi.useFakeTimers();
    renderForm();

    fireEvent.change(screen.getByLabelText("What kind of problem?"), {
      target: { value: "1" },
    });
    tick(5);

    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("opens part 2 when the countdown runs out", () => {
    vi.useFakeTimers();
    renderForm();

    fillPartOne();
    tick(2);
    expect(screen.queryByRole("dialog")).not.toBeNull();

    tick(5);

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(
      screen.getByText("Part 2 of 2 \u00b7 3 of 5 fields complete")
    ).toBeInTheDocument();
  });

  it("keeps part 1 open when Next finds a gap", async () => {
    const user = userEvent.setup();
    renderForm();

    await user.click(screen.getByRole("button", { name: /Next/ }));

    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe('ReportForm part 2', () => {
  /** Answers part 1, waits out the notice and lands on part 2. */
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

    fireEvent.change(screen.getByLabelText('What kind of problem?'), {
      target: { value: '1' },
    });
    fireEvent.change(screen.getByLabelText('Which campus?'), {
      target: { value: '1' },
    });
    fireEvent.change(screen.getByLabelText('Where exactly?'), {
      target: { value: 'Block B' },
    });

    tick(2);
    tick(5);
  }

  function answerPartTwo() {
    fireEvent.change(screen.getByLabelText('When did it happen?'), {
      target: { value: '2026-10-01T09:30' },
    });
    fireEvent.change(screen.getByLabelText('What happened?'), {
      target: { value: 'The socket in Block B sparked twice.' },
    });
  }

  afterEach(() => {
    vi.useRealTimers();
  });

  it('recaps part 1 and asks the two remaining questions', () => {
    openPartTwo();

    expect(
      screen.getByText('Theft · GreenHill Main — Kasoa · Block B')
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument();
    expect(screen.getByLabelText('When did it happen?')).toHaveAttribute(
      'type',
      'datetime-local'
    );
    expect(
      screen.getByLabelText('What happened?').tagName
    ).toBe('TEXTAREA');
    expect(screen.getByText('Photos or documents')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Submit/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Next/ })).toBeNull();
  });

  it('opens part 2 with the caret in its first field', () => {
    openPartTwo();

    expect(screen.getByLabelText('When did it happen?')).toHaveFocus();
  });

  it('goes back to part 1 from Edit with the first field ready to type', () => {
    openPartTwo();

    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));

    expect(screen.getByLabelText('What kind of problem?')).toHaveFocus();
    expect(
      screen.getByText('Part 1 of 2 · 3 of 5 fields complete')
    ).toBeInTheDocument();
    expect(screen.queryByText('Photos or documents')).toBeNull();
  });

  it('asks through the notice again when Next is pressed after an edit', () => {
    openPartTwo();
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));

    tick(5);
    expect(screen.queryByRole('dialog')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Next/ }));

    expect(
      screen.getByRole('dialog', { name: 'Part 1 complete' })
    ).toBeInTheDocument();
  });

  it('counts the two answers on the bar', () => {
    openPartTwo();

    answerPartTwo();

    expect(
      screen.getByText('Part 2 of 2 · 5 of 5 fields complete')
    ).toBeInTheDocument();
    expect(screen.getByText('100%')).toBeInTheDocument();
  });

  it('shows the green note and then fades the bar once nothing is missing', () => {
    openPartTwo();

    answerPartTwo();

    expect(screen.getByRole('status')).toHaveTextContent(
      'All the required details are filled in.'
    );
    expect(document.querySelector('.pr-pbar')).not.toHaveClass('pr-pbar-gone');

    act(() => {
      vi.advanceTimersByTime(1200);
    });

    expect(document.querySelector('.pr-pbar')).toHaveClass('pr-pbar-gone');
  });

  it('brings the bar back when a detail is taken away again', () => {
    openPartTwo();
    answerPartTwo();
    act(() => {
      vi.advanceTimersByTime(1200);
    });

    fireEvent.change(screen.getByLabelText('What happened?'), {
      target: { value: 'Too short' },
    });

    expect(document.querySelector('.pr-pbar')).not.toHaveClass('pr-pbar-gone');
    expect(
      screen.getByText('Part 2 of 2 · 4 of 5 fields complete')
    ).toBeInTheDocument();
  });

  it('blocks Submit until both part 2 answers hold', () => {
    openPartTwo();

    fireEvent.click(screen.getByRole('button', { name: /Submit/ }));

    expect(
      screen.getByText('Tell us when it happened.')
    ).toBeInTheDocument();
    expect(
      screen.getByText('Please describe what happened (at least 10 characters).')
    ).toBeInTheDocument();
    expect(screen.getByLabelText('When did it happen?')).toHaveAttribute(
      'aria-invalid',
      'true'
    );
    expect(screen.getByLabelText('When did it happen?')).toHaveFocus();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('takes a short description as still unanswered', () => {
    openPartTwo();

    fireEvent.change(screen.getByLabelText('When did it happen?'), {
      target: { value: '2026-10-01T09:30' },
    });
    fireEvent.change(screen.getByLabelText('What happened?'), {
      target: { value: 'Broken' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Submit/ }));

    expect(
      screen.getByText('Please describe what happened (at least 10 characters).')
    ).toBeInTheDocument();
    expect(screen.getByLabelText('What happened?')).toHaveFocus();
  });

  it('opens the completed pop-up once both parts hold an answer', () => {
    openPartTwo();
    answerPartTwo();

    fireEvent.click(screen.getByRole('button', { name: /Submit/ }));

    expect(screen.queryByText(/at least 10 characters/)).toBeNull();
    expect(screen.queryByText('Tell us when it happened.')).toBeNull();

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
    expect(screen.getByLabelText('When did it happen?')).toHaveValue(
      '2026-10-01T09:30'
    );
    expect(screen.getByLabelText('What happened?')).toHaveValue(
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
    expect(screen.getByLabelText('What happened?')).toHaveValue(
      'The socket in Block B sparked twice.'
    );
  });
});
