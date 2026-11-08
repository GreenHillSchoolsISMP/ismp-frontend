import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import './ReportForm.css';
import './parts/parts.css';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import type { Department } from '../../data/departments';
import {
  LOAD_ERROR_MESSAGE,
  useCampuses,
  useDepartmentSubcategories,
  useIncidentTitleOptions,
} from '../../hooks/useCatalogue';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import {
  PART_ONE_FIELDS,
  PART_TWO_FIELDS,
  type ReportPart,
} from '../../pages/PublicReport/constants';
import {
  EMPTY_REPORT_DRAFT,
  type ReportDraft,
  type ReportField,
} from '../../pages/PublicReport/types';
import type { IncidentFormErrors } from './types';
import { useGeolocation } from '../../pages/PublicReport/hooks/useGeolocation';
import {
  submitFailure,
  submitPublicReport,
  type PublicReportReceipt,
} from '../../api/publicReport';
import { identityFromReceipt, type TrackIdentity } from '../../pages/PublicReport/tracking';
import {
  EMPTY_CONTACT,
  normalisePhone,
  type ContactDraft,
  type ContactErrors,
  type ContactField,
  type ContactTextField,
} from '../../pages/PublicReport/contact';
import { ChoiceModal } from '../../pages/PublicReport/components/modals/ChoiceModal';
import { ContactModal } from '../../pages/PublicReport/components/modals/ContactModal';
import { ReportSentModal } from '../../pages/PublicReport/components/modals/ReportSentModal';
import {
  ReviewModal,
  type ReviewRow,
} from '../../pages/PublicReport/components/modals/ReviewModal';
import { PartTwoFields } from './parts/PartTwoFields';
import { CategoryMenu } from './parts/CategoryMenu';
import { SelectField } from './parts/SelectField';
import { FieldError, invalidProps } from './parts/fieldState';
import { ProgressBar } from './parts/ProgressBar';
import { moveDelay } from './partMove';
import { progressFor, type ProgressField } from './progress';
import { UNGROUPED_SUBCATEGORIES } from './subcategoryGroups';
import {
  OTHER_INCIDENT_TITLE,
  OTHER_INCIDENT_TITLE_LABEL,
} from './incidentTitles';
import { collectErrors, shortFieldMessage } from './validation';

export interface ReportFormPublicProps {
  /** Which platform is asking. */
  variant?: 'public';
  department: Department;
  /** Returns to the team picker. */
  onBack: () => void;
  /** Returns to the start of the page, with nothing kept. */
  onDone?: () => void;
  /**
   * Follows the report that was just sent: the details that were typed count
   * as confirmed, so the tracker opens on the ticket straight away. Null when
   * the report was anonymous, which leaves only the ticket number.
   */
  onTrack?: (identity: TrackIdentity | null, ticketNumber: string) => void;
}

/** Replaces any existing GPS reading so repeated taps stay idempotent. */
function withGpsReading(location: string, latitude: number, longitude: number) {
  const rest = location.replace(/^GPS -?[\d.]+, -?[\d.]+(?: · )?/, '').trim();
  return `GPS ${latitude.toFixed(5)}, ${longitude.toFixed(5)} · ${rest}`;
}

/** Focuses the field the person still has to answer. */
function focusField(field: ReportField) {
  const input = document.getElementById(`pr-f-${field}`);
  if (field === 'title' && input instanceof HTMLSelectElement && input.disabled) {
    document.getElementById('pr-f-subcategory')?.focus();
    return;
  }
  input?.focus();
}

/**
 * The report itself, in two parts. Part 1 asks for the title, the kind of
 * problem and the campus; part 2 asks where it happened and what happened.
 */
export function ReportFormPublic({
  department,
  onBack,
  onDone,
  onTrack,
}: ReportFormPublicProps) {
  const calmMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const [draft, setDraft] = useState<ReportDraft>(EMPTY_REPORT_DRAFT);
  /** True while "Others" is chosen and the person types the title themselves. */
  const [otherTitleChosen, setOtherTitleChosen] = useState(false);
  /** A team picked from the chip; it wins over the one the page opened with. */
  const [pickedDepartment, setPickedDepartment] = useState<Department | null>(
    null
  );
  const [errors, setErrors] = useState<IncidentFormErrors>({});
  const [files, setFiles] = useState<File[]>([]);
  const [part, setPart] = useState<ReportPart>(1);
  /**
   * The details the person has answered themselves. Anything already filled in
   * when the form opened is not counted until it appears here.
   */
  const [confirmedFields, setConfirmedFields] = useState<
    ReadonlySet<ProgressField>
  >(() => new Set());
  /** What the live region reads out when the form changes part. */
  const [partNotice, setPartNotice] = useState('');
  const [choiceOpen, setChoiceOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  /** Which pop-up opened the review, so "Cancel" can go back to it. */
  const [reviewFrom, setReviewFrom] = useState<'choice' | 'contact'>('choice');
  const [contactOpen, setContactOpen] = useState(false);
  const [contact, setContact] = useState<ContactDraft>(EMPTY_CONTACT);
  const [contactErrors, setContactErrors] = useState<ContactErrors>({});
  const [sending, setSending] = useState(false);
  /** What the server said when the report could not be sent. */
  const [sendError, setSendError] = useState<string | null>(null);
  /** Set once the backend has the report, and the pop-up can show the refs. */
  const [receipt, setReceipt] = useState<PublicReportReceipt | null>(null);
  /** A field that should take the caret once the part it lives in is rendered. */
  const focusAfterRender = useRef<ReportField | null>(null);
  /** True once the form has walked to part 2 by itself; it only does it once. */
  const movedByItself = useRef(false);
  /** The answers as they stand, read from inside the move timer. */
  const latestDraft = useRef(draft);
  /** The pending move to part 2, so a new answer can restart the wait. */
  const moveTimer = useRef<number | null>(null);
  /** Set by "Edit", so the caret goes back to the form once the review is gone. */
  const backToFormAfterReview = useRef(false);

  const activeDepartment = pickedDepartment ?? department;

  const subcategories = useDepartmentSubcategories(activeDepartment.id, {
    allowFallback: false,
  });
  const campuses = useCampuses({ allowFallback: false });
  const { state: locationState, request: requestLocation } = useGeolocation();

  // An answer already there when the form opened (a campus the page handed
  // over, say) is not counted until the person touches it or the rest of its
  // part is in, so the bar starts at 0%. A detail only counts once it is valid,
  // by the same rules the form checks before it moves on.
  const { filled, total } = useMemo(
    () => progressFor(draft, 'incident', confirmedFields),
    [draft, confirmedFields]
  );
  const allFilled = filled === total;

  // Public incident titles and identifiers come only from the backend.
  const incidentTitles = useIncidentTitleOptions(draft.subcategory, {
    allowFallback: false,
  });
  const titleChoices = incidentTitles.titles;

  const label = (
    options: readonly { value: string; label: string }[],
    id: string
  ) => options.find((option) => option.value === id)?.label ?? '';

  /** The subcategory row behind the choice, when the list still holds it. */
  const chosenSubcategory = useMemo(
    () =>
      subcategories.subcategories.find(
        (row) => String(row.id) === draft.subcategory
      ),
    [subcategories.subcategories, draft.subcategory]
  );

  /** What the review pop-up reads back, read-only. */
  const reviewPartOne: ReviewRow[] = [
    { label: 'Department', value: activeDepartment.name },
    {
      label: 'Category',
      value: chosenSubcategory?.category_name?.trim() || UNGROUPED_SUBCATEGORIES,
    },
    {
      label: 'Subcategory',
      value: chosenSubcategory?.name || 'Not chosen',
    },
    {
      label: 'Campus',
      value: label(campuses.options, draft.campus) || 'Not chosen',
    },
  ];

  const reviewPartTwo: ReviewRow[] = [
    { label: 'Title', value: draft.title.trim() || 'Not given' },
    { label: 'Location', value: draft.location.trim() || 'Not given' },
    { label: 'Description', value: draft.description.trim() },
  ];

  /** The part 1 answers, read back on part 2 the way the staff form does. */
  const partOneRecap = [
    draft.title.trim(),
    chosenSubcategory?.name ?? '',
    label(campuses.options, draft.campus),
  ]
    .filter(Boolean)
    .join(' · ');

  const partOneReady = Object.keys(collectErrors(1, draft)).length === 0;

  const clearError = (field: ReportField) =>
    setErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });

  /**
   * A field that holds too little keeps the short-length hint under it, so the
   * message and the progress bar never disagree; a good answer clears it.
   */
  const syncFieldError = (field: ReportField, value: string) => {
    const hint = shortFieldMessage(field, value);
    if (!hint) {
      clearError(field);
      return;
    }
    setErrors((current) =>
      current[field] === hint ? current : { ...current, [field]: hint }
    );
  };

  useEffect(() => {
    latestDraft.current = draft;
  }, [draft]);

  // A team the page hands over today wins over a pick made earlier.
  useEffect(() => {
    setPickedDepartment(null);
  }, [department.id]);

  // Changing part drops a move the timer was still waiting to make.
  useEffect(() => {
    if (moveTimer.current === null) return;
    window.clearTimeout(moveTimer.current);
    moveTimer.current = null;
  }, [part]);

  useEffect(
    () => () => {
      if (moveTimer.current !== null) window.clearTimeout(moveTimer.current);
    },
    []
  );

  /**
   * Every answer restarts the wait, so part 1 only walks on to part 2 once the
   * person has stopped answering, and only the first time. A choice from a
   * dropdown is complete at once; typing has to pause first. The arrows work
   * straight away.
   */
  const scheduleMove = useCallback(
    (answered: 'dropdown' | 'typing') => {
      if (movedByItself.current) return;
      if (moveTimer.current !== null) window.clearTimeout(moveTimer.current);
      moveTimer.current = window.setTimeout(() => {
        moveTimer.current = null;
        if (Object.keys(collectErrors(1, latestDraft.current)).length > 0) return;
        movedByItself.current = true;
        setPart(2);
        setPartNotice('Part 2 of 2');
      }, moveDelay(answered));
    },
    []
  );

  /** Marks a detail as answered by the person, so the bar can count it. */
  const confirmField = (field: ProgressField) =>
    setConfirmedFields((current) =>
      current.has(field) ? current : new Set(current).add(field)
    );

  const chooseOption = useCallback(
    (field: 'campus', value: string) => {
      setDraft((current) => ({ ...current, campus: value }));
      confirmField(field);
      clearError(field);
      scheduleMove('dropdown');
    },
    [scheduleMove]
  );

  const chooseIncidentSubcategory = useCallback(
    (subcategoryId: string) => {
      setOtherTitleChosen(false);
      setDraft((current) => ({
        ...current,
        // The incident titles belong to the subcategory, so a new one clears it.
        title: subcategoryId === current.subcategory ? current.title : '',
        subcategory: subcategoryId,
      }));
      setConfirmedFields((current) => {
        if (!current.has('title')) return current;
        const next = new Set(current);
        next.delete('title');
        return next;
      });
      confirmField('subcategory');
      clearError('subcategory');
      clearError('title');
      scheduleMove('dropdown');
    },
    [scheduleMove]
  );

  const chooseIncidentTitle = useCallback(
    (value: string) => {
      if (value === OTHER_INCIDENT_TITLE) {
        setOtherTitleChosen(true);
        setDraft((current) => ({ ...current, title: '' }));
        setConfirmedFields((current) => {
          if (!current.has('title')) return current;
          const next = new Set(current);
          next.delete('title');
          return next;
        });
        clearError('title');
        return;
      }
      setOtherTitleChosen(false);
      setDraft((current) => ({ ...current, title: value }));
      confirmField('title');
      clearError('title');
      scheduleMove('dropdown');
    },
    [scheduleMove]
  );

  /** The title typed under "Others"; it is the title the form sends. */
  const updateOtherIncidentTitle = useCallback(
    (value: string) => {
      setDraft((current) => ({ ...current, title: value }));
      if (value.trim()) confirmField('title');
      clearError('title');
      scheduleMove('typing');
    },
    [scheduleMove]
  );

  /**
   * The chip picked another team: its subcategories are fetched again, only the
   * chosen subcategory is dropped, and every other answer stays.
   */
  const changeDepartment = (next: Department) => {
    setPickedDepartment(next);
    setOtherTitleChosen(false);
    setDraft((current) => ({
      ...current,
      title: '',
      subcategory: '',
    }));
    setConfirmedFields((current) => {
      if (!current.has('subcategory') && !current.has('title')) return current;
      const next = new Set(current);
      next.delete('subcategory');
      next.delete('title');
      return next;
    });
    clearError('subcategory');
    clearError('title');
    // A team that does not take anonymous reports cannot be left on that mode.
    if (!next.allowAnonymous) {
      setContact((current) => ({ ...current, anonymous: false }));
    }
  };

  const updateLocation = useCallback((value: string) => {
    setDraft((current) => ({ ...current, location: value }));
    confirmField('location');
    clearError('location');
  }, []);

  const updateDescription = useCallback((value: string) => {
    setDraft((current) => ({ ...current, description: value }));
    confirmField('description');
    syncFieldError('description', value);
  }, []);

  // Fold a fresh GPS reading into the free-text place, keeping anything the
  // person already typed after it, then put the caret back in that field.
  useEffect(() => {
    if (locationState.status !== 'success') return;
    setDraft((current) => ({
      ...current,
      location: withGpsReading(
        current.location,
        locationState.latitude,
        locationState.longitude
      ),
      latitude: locationState.latitude,
      longitude: locationState.longitude,
      accuracy: locationState.accuracy,
    }));
    const input = document.getElementById(
      'pr-f-location'
    ) as HTMLInputElement | null;
    input?.focus();
    input?.setSelectionRange(input.value.length, input.value.length);
  }, [locationState]);

  // Land the caret in the first field of the part on screen so keyboard users
  // can start immediately; a validation error from the other part wins.
  useEffect(() => {
    const target =
      focusAfterRender.current ?? (part === 1 ? 'subcategory' : 'location');
    focusAfterRender.current = null;
    document.getElementById(`pr-f-${target}`)?.focus();
  }, [part]);

  // "Edit" closes every pop-up at once; the caret then goes back to the button
  // that started the walk, once the dialog has handed focus back to the page.
  useEffect(() => {
    if (reviewOpen || !backToFormAfterReview.current) return;
    backToFormAfterReview.current = false;
    document.getElementById('pr-submit')?.focus();
  }, [reviewOpen]);

  /** Switches parts and reads the new one out. */
  const goToPart = (next: ReportPart) => {
    focusAfterRender.current = null;
    setPart(next);
    setPartNotice(next === 2 ? 'Part 2 of 2' : 'Part 1 of 2');
  };

  /** The "›" arrow: never leaves part 1 while something is still missing. */
  const handleNextPart = () => {
    if (part === 2) return;
    const found = collectErrors(1, draft);
    setErrors(found);
    const first = PART_ONE_FIELDS.find((field) => found[field]);
    if (first) {
      focusField(first);
      return;
    }
    goToPart(2);
  };

  const handleSubmit = () => {
    if (part === 1) {
      const found = collectErrors(1, draft);
      setErrors(found);
      const first = PART_ONE_FIELDS.find((field) => found[field]);
      if (first) {
        focusField(first);
        return;
      }
      goToPart(2);
      return;
    }

    // Editing part 1 can empty it again, so sending checks both parts.
    const partOne = collectErrors(1, draft);
    const found: IncidentFormErrors = { ...partOne, ...collectErrors(2, draft) };
    setErrors(found);

    const earlier = PART_ONE_FIELDS.find((field) => partOne[field]);
    if (earlier) {
      goToPart(1);
      return;
    }

    const first = PART_TWO_FIELDS.find((field) => found[field]);
    if (first) {
      focusField(first);
      return;
    }
    // Both parts hold an answer: ask the person how they would like to report.
    setSendError(null);
    setChoiceOpen(true);
  };

  /** Closing the choice pop-up leaves the form exactly as it was. */
  const closeChoice = () => {
    setChoiceOpen(false);
    setSendError(null);
  };

  /** Opens the read-only review, remembering which pop-up sent the person. */
  const openReview = (from: 'choice' | 'contact') => {
    setReviewFrom(from);
    setContactOpen(false);
    setChoiceOpen(false);
    setReviewOpen(true);
  };

  /**
   * "Continue" on the choice pop-up: sharing details asks for them first,
   * staying anonymous goes straight to the review.
   */
  const continueFromChoice = () => {
    setChoiceOpen(false);
    setSendError(null);
    if (contact.anonymous) {
      openReview('choice');
      return;
    }
    setContactErrors({});
    setContactOpen(true);
  };

  /** "Edit" on the review: every pop-up closes and the form keeps everything. */
  const editReport = () => {
    backToFormAfterReview.current = true;
    setReviewOpen(false);
    setContactOpen(false);
    setChoiceOpen(false);
  };

  /** "Cancel" on the review: back to the pop-up it was opened from. */
  const cancelReview = () => {
    // A report already on its way cannot be taken back, so Escape and the
    // backdrop leave the open review alone until the server answers.
    if (sending) return;
    setReviewOpen(false);
    setSendError(null);
    if (reviewFrom === 'contact') setContactOpen(true);
    else setChoiceOpen(true);
  };

  /**
   * "Back" on the contact pop-up: the choice comes back on top of the details
   * that were already typed, so nothing is lost either way.
   */
  const closeContact = () => {
    setContactOpen(false);
    setContactErrors({});
    setSendError(null);
    setChoiceOpen(true);
  };

  const clearContactError = (field: ContactField) =>
    setContactErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });

  const updateContact = (field: ContactTextField, value: string) => {
    setContact((current) => {
      const next = { ...current };
      next[field] = value;
      return next;
    });
    clearContactError(field);
  };

  const updateConsent = (consent: boolean) => {
    setContact((current) => ({ ...current, consent }));
    clearContactError('consent');
  };

  const changeMode = (anonymous: boolean) => {
    // A team that takes names only cannot be switched to anonymous.
    if (anonymous && !activeDepartment.allowAnonymous) return;
    setContact((current) => ({ ...current, anonymous }));
    setContactErrors({});
  };

  /** "Submit" on the review: the report leaves with the details as they stand. */
  const sendReport = async () => {
    const details = contact;
    setSendError(null);
    setSending(true);
    // The category is only sent when the chosen subcategory row carries one.
    const chosen = chosenSubcategory;
    try {
      const sent = await submitPublicReport({
        department: Number(activeDepartment.id),
        category: chosen?.category,
        subcategory: Number(draft.subcategory),
        campus: Number(draft.campus),
        title: draft.title.trim(),
        location: draft.location.trim(),
        description: draft.description.trim(),
        name: details.anonymous ? undefined : details.name.trim(),
        phone: details.anonymous
          ? undefined
          : normalisePhone(details.phone) ?? undefined,
        email: details.anonymous ? undefined : details.email.trim(),
        role: details.anonymous ? undefined : details.role,
        consent: details.anonymous ? undefined : details.consent,
        anonymous: details.anonymous,
        latitude: draft.latitude,
        longitude: draft.longitude,
        attachments: files,
      });
      setContactOpen(false);
      setReviewOpen(false);
      setChoiceOpen(false);
      setReceipt(sent);
    } catch (error) {
      // Nothing typed is lost: a refusal for the consent box comes back with
      // that pop-up and the reason under the box, and any other refusal stays
      // in the review, whose Submit button can be pressed again.
      const failure = submitFailure(error);
      if (failure.target === 'consent') {
        setReviewOpen(false);
        setContactErrors({ consent: failure.message });
        setContactOpen(true);
      } else {
        setSendError(failure.message);
      }
    } finally {
      setSending(false);
    }
  };

  const finishReport = () => {
    setReceipt(null);
    setDraft(EMPTY_REPORT_DRAFT);
    setOtherTitleChosen(false);
    setPickedDepartment(null);
    setErrors({});
    setFiles([]);
    setPart(1);
    setPartNotice('');
    setChoiceOpen(false);
    setReviewOpen(false);
    setContactOpen(false);
    setContact(EMPTY_CONTACT);
    setContactErrors({});
    setSendError(null);
    setConfirmedFields(new Set());
    movedByItself.current = false;
    if (moveTimer.current !== null) {
      window.clearTimeout(moveTimer.current);
      moveTimer.current = null;
    }
    (onDone ?? onBack)();
  };

  /** "Track this report": clears the form, then opens the tracker on the ticket. */
  const trackReport = (
    identity: TrackIdentity | null,
    ticketNumber: string
  ) => {
    const followUp = onTrack;
    finishReport();
    followUp?.(identity, ticketNumber);
  };

  return (
    <section
      className="pr-screen on pr-panelwrap"
      aria-labelledby="pr-form-heading"
    >
      <form
        className="pr-panel"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          handleSubmit();
        }}
      >
        <div className="pr-panel-head">
          <button
            type="button"
            className="pr-back pr-back-small"
            onClick={onBack}
            aria-label="Back to categories"
            title="Back to categories"
          >
            <ArrowLeft className="pr-ico" aria-hidden="true" />
          </button>
          <div className="pr-grow">
            <h1 id="pr-form-heading">Report Incident</h1>
            <p>
              Let us know what happened. Please provide as much detail as
              possible.
            </p>
            <CategoryMenu
              chipClassName="pr-dept"
              labelClassName="pr-dept-label"
              valueClassName="pr-dept-value"
              current={activeDepartment}
              onPick={changeDepartment}
              listLabel="Report a different category"
            />
          </div>
        </div>

        {allFilled ? (
          <div className="pr-pbar pr-pbar-done">
            <p
              className={
                calmMotion ? 'staff-complete is-still' : 'staff-complete'
              }
              role="status"
              data-testid="completed-pill"
            >
              <Check size={16} aria-hidden="true" />
              Completed
            </p>
          </div>
        ) : (
          <ProgressBar part={part} filled={filled} total={total} />
        )}

        {/* Read out when the form walks to the other part on its own. */}
        <p
          className="sr-only"
          aria-live="polite"
          data-testid="part-announcement"
        >
          {partNotice}
        </p>

        {part === 2 && partOneRecap && (
          <p className="part-one-summary" data-testid="part-one-summary">
            <strong>Part 1:</strong> {partOneRecap}
          </p>
        )}

        <div className="pr-panel-body">
          {part === 1 ? (
            <>
              <div className="pr-grid2">
                <div className="pr-field">
                  <label htmlFor="pr-f-subcategory">Subcategory</label>
                  <SelectField
                    id="pr-f-subcategory"
                    value={draft.subcategory}
                    onChange={(event) =>
                      chooseIncidentSubcategory(event.target.value)
                    }
                    {...invalidProps({ errors, field: 'subcategory' })}
                  >
                    <option value="">
                      {subcategories.isLoading
                        ? 'Loading…'
                        : subcategories.subcategories.length
                          ? 'Select the closest subcategory'
                          : 'No subcategories available'}
                    </option>
                    {subcategories.subcategories.map((row) => (
                      <option key={row.id} value={String(row.id)}>
                        {row.name}
                      </option>
                    ))}
                  </SelectField>
                  {subcategories.isError && (
                    <div className="form-load-error" role="alert">
                      <p>{LOAD_ERROR_MESSAGE}</p>
                      <button
                        type="button"
                        className="pr-back"
                        onClick={subcategories.refetch}
                      >
                        Try again
                      </button>
                    </div>
                  )}
                  {!subcategories.isLoading &&
                    !subcategories.isError &&
                    subcategories.subcategories.length === 0 && (
                      <p className="error-message" role="status">
                        No subcategories are available for this team right now.
                      </p>
                    )}
                  <FieldError errors={errors} field="subcategory" />
                </div>

                <div className="pr-field">
                  <label htmlFor="pr-f-campus">Campus</label>
                  <SelectField
                    id="pr-f-campus"
                    value={draft.campus}
                    onChange={(event) =>
                      chooseOption('campus', event.target.value)
                    }
                    {...invalidProps({ errors, field: 'campus' })}
                  >
                    <option value="">
                      {campuses.isLoading
                        ? 'Loading campuses…'
                        : 'Select a campus'}
                    </option>
                    {campuses.options.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </SelectField>
                  {campuses.isError && (
                    <div className="form-load-error" role="alert">
                      <p>{LOAD_ERROR_MESSAGE}</p>
                      <button
                        type="button"
                        className="pr-back"
                        onClick={() => campuses.refetch()}
                      >
                        Try again
                      </button>
                    </div>
                  )}
                  {!campuses.isLoading &&
                    !campuses.isError &&
                    campuses.options.length === 0 && (
                      <p className="error-message" role="status">
                        No campuses are available right now.
                      </p>
                    )}
                  <FieldError errors={errors} field="campus" />
                </div>

                <div className="pr-field pr-full">
                  <label htmlFor="pr-f-title">Incident Title</label>
                  <SelectField
                    id="pr-f-title"
                    value={
                      otherTitleChosen ? OTHER_INCIDENT_TITLE : draft.title
                    }
                    onChange={(event) => chooseIncidentTitle(event.target.value)}
                    {...invalidProps({ errors, field: 'title' })}
                  >
                    <option value="">
                      {subcategories.isLoading || incidentTitles.isLoading
                        ? 'Loading…'
                        : !draft.subcategory
                          ? 'Select a subcategory first'
                          : titleChoices.length
                            ? 'Select an incident title'
                            : 'No incident titles available'}
                    </option>
                    {titleChoices.map((text) => (
                      <option key={text} value={text}>
                        {text}
                      </option>
                    ))}
                    {draft.subcategory && (
                      <option value={OTHER_INCIDENT_TITLE}>
                        {OTHER_INCIDENT_TITLE_LABEL}
                      </option>
                    )}
                  </SelectField>
                  {incidentTitles.isError && (
                    <div className="form-load-error" role="alert">
                      <p>{LOAD_ERROR_MESSAGE}</p>
                      <button
                        type="button"
                        className="pr-back"
                        onClick={incidentTitles.refetch}
                      >
                        Try again
                      </button>
                    </div>
                  )}
                  {incidentTitles.enabled &&
                    !incidentTitles.isLoading &&
                    !incidentTitles.isError &&
                    titleChoices.length === 0 && (
                      <p className="error-message" role="status">
                        No incident titles are available for this subcategory right now.
                      </p>
                    )}
                  {otherTitleChosen && (
                    <input
                      className="pr-input"
                      id="pr-f-title-other"
                      type="text"
                      placeholder="Type the incident title"
                      value={draft.title}
                      onChange={(event) =>
                        updateOtherIncidentTitle(event.target.value)
                      }
                      aria-label="Your incident title"
                      {...invalidProps({ errors, field: 'title' })}
                    />
                  )}
                  <FieldError errors={errors} field="title" />
                </div>
              </div>
            </>
          ) : (
            <PartTwoFields
              draft={draft}
              errors={errors}
              files={files}
              locationState={locationState}
              onRequestLocation={requestLocation}
              onLocation={updateLocation}
              onDescription={updateDescription}
              onFiles={setFiles}
            />
          )}

          {/* One step either way, in the bottom-right corner of the panel. */}
          <div className="part-arrows">
            <button
              type="button"
              className="part-arrow"
              onClick={() => goToPart(1)}
              disabled={part === 1}
              aria-label="Previous part"
              title="Previous part"
            >
              <ChevronLeft size={20} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="part-arrow"
              onClick={handleNextPart}
              disabled={part === 2}
              aria-disabled={part === 1 && !partOneReady ? true : undefined}
              aria-label="Next part"
              title="Next part"
            >
              <ChevronRight size={20} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* The arrows lead the way through the parts, so only part 2 sends. */}
        {part === 2 && (
          <div className="pr-panel-foot">
            <button type="submit" className="pr-btn pr-btn-navy" id="pr-submit">
              Submit
              <span className="pr-arrow">
                <ArrowRight className="pr-ico" aria-hidden="true" />
              </span>
            </button>
          </div>
        )}
      </form>

      {choiceOpen && (
        <ChoiceModal
          departmentName={activeDepartment.name}
          allowAnonymous={activeDepartment.allowAnonymous}
          anonymous={contact.anonymous}
          onModeChange={changeMode}
          onClose={closeChoice}
          onContinue={continueFromChoice}
        />
      )}

      {reviewOpen && (
        <ReviewModal
          partOne={reviewPartOne}
          partTwo={reviewPartTwo}
          attachments={files.map((file) => file.name)}
          anonymous={contact.anonymous}
          contact={
            contact.anonymous
              ? null
              : {
                  name: contact.name,
                  phone: normalisePhone(contact.phone) ?? contact.phone,
                  email: contact.email,
                  role: contact.role,
                  consent: contact.consent,
                }
          }
          sending={sending}
          error={sendError}
          onSubmit={() => void sendReport()}
          onEdit={editReport}
          onCancel={cancelReview}
        />
      )}

      {contactOpen && (
        <ContactModal
          contact={contact}
          errors={contactErrors}
          onTextChange={updateContact}
          onConsentChange={updateConsent}
          onErrors={setContactErrors}
          onReview={() => openReview('contact')}
          onBack={closeContact}
        />
      )}

      {receipt && (
        <ReportSentModal
          receipt={receipt}
          departmentName={department.name}
          email={receipt.anonymous ? undefined : contact.email}
          onDone={finishReport}
          onTrack={
            onTrack
              ? () =>
                  trackReport(
                    identityFromReceipt(receipt, contact),
                    receipt.ticketNumber
                  )
              : undefined
          }
        />
      )}
    </section>
  );
}
