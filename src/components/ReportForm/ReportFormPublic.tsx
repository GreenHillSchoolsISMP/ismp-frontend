import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import './ReportForm.css';
import './parts/parts.css';
import {
  ArrowLeft,
  Building2,
  ClipboardList,
  FileText,
  Layers,
  MapPin,
} from 'lucide-react';
import type { Department } from '../../data/departments';
import {
  LOAD_ERROR_MESSAGE,
  useCampuses,
  useDepartmentSubcategories,
  useIncidentTitleOptions,
  useSchools,
} from '../../hooks/useCatalogue';
import {
  EMPTY_REPORT_DRAFT,
  type ReportDraft,
  type ReportField,
} from '../../pages/PublicReport/types';
import type { IncidentFormErrors } from './types';
import { useGeolocation } from '../../pages/PublicReport/hooks/useGeolocation';
import { usePlaceName } from '../../pages/PublicReport/hooks/usePlaceName';
import {
  submitFailure,
  submitPublicReport,
  type PublicReportReceipt,
} from '../../api/publicReport';
import {
  EMPTY_CONTACT,
  contactRole,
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
import { PlaceFields, StoryFields } from './parts/PartTwoFields';
import { FormStepper, type StepInfo } from './parts/FormStepper';
import { StepNav } from './parts/StepNav';
import { CategoryMenu } from './parts/CategoryMenu';
import { SelectField } from './parts/SelectField';
import { FieldError, invalidProps } from './parts/fieldState';
import { UNGROUPED_SUBCATEGORIES } from './subcategoryGroups';
import {
  OTHER_INCIDENT_TITLE,
  OTHER_INCIDENT_TITLE_LABEL,
} from './incidentTitles';
import {
  collectStepErrors,
  firstErrorInStep,
  firstIncompleteStep,
  shortFieldMessage,
  type FormStep,
} from './validation';

export interface ReportFormPublicProps {
  /** Which platform is asking. */
  variant?: 'public';
  department: Department;
  /** Returns to the team picker. */
  onBack: () => void;
  /** Returns to the start of the page, with nothing kept. */
  onDone?: () => void;
  /** Follows the report that was just sent: the tracker opens on its ticket. */
  onTrack?: (ticketNumber: string) => void;
}

/**
 * Puts the place the GPS found in front of whatever else was typed. The text
 * it wrote last time (`previous`) is swapped out, so repeated taps stay
 * idempotent and nothing the person typed is lost.
 */
function withAutoPlace(location: string, previous: string, next: string) {
  let rest = location;
  if (previous && rest.startsWith(previous)) rest = rest.slice(previous.length);
  // An older reading written as bare coordinates is replaced the same way.
  rest = rest.replace(/^GPS -?[\d.]+, -?[\d.]+/, '');
  rest = rest.replace(/^\s*·\s*/, '').trim();
  return `${next} · ${rest}`;
}

/** Focuses the field the person still has to answer. */
function focusField(field: string) {
  const input = document.getElementById(`pr-f-${field}`);
  if (field === 'title' && input instanceof HTMLSelectElement && input.disabled) {
    document.getElementById('pr-f-subcategory')?.focus();
    return;
  }
  input?.focus();
}

const STEPS: readonly StepInfo[] = [
  { label: 'What happened', icon: ClipboardList },
  { label: 'Where', icon: MapPin },
  { label: 'Details', icon: FileText },
];

/** The field that takes the caret when a step opens. */
const FIRST_FIELD: Record<FormStep, string> = {
  1: 'subcategory',
  2: 'campus',
  3: 'description',
};

/**
 * The report itself, in three steps: what happened, where it happened, then
 * the story and any attachments. Sending asks how the person wants to report.
 */
export function ReportFormPublic({
  department,
  onBack,
  onDone,
  onTrack,
}: ReportFormPublicProps) {
  const [draft, setDraft] = useState<ReportDraft>(EMPTY_REPORT_DRAFT);
  /** True while "Others" is chosen and the person types the title themselves. */
  const [otherTitleChosen, setOtherTitleChosen] = useState(false);
  /** A team picked from the chip; it wins over the one the page opened with. */
  const [pickedDepartment, setPickedDepartment] = useState<Department | null>(
    null
  );
  const [errors, setErrors] = useState<IncidentFormErrors>({});
  const [files, setFiles] = useState<File[]>([]);
  const [step, setStep] = useState<FormStep>(1);
  /** What the live region reads out when the form changes step. */
  const [stepNotice, setStepNotice] = useState('');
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
  /** A field that should take the caret once the step it lives in is rendered. */
  const focusAfterRender = useRef<string | null>(null);
  /** Set by "Edit", so the caret goes back to the form once the review is gone. */
  const backToFormAfterReview = useRef(false);

  const activeDepartment = pickedDepartment ?? department;

  const subcategories = useDepartmentSubcategories(activeDepartment.id, {
    allowFallback: false,
  });
  const campuses = useCampuses({ allowFallback: false });
  const schoolsQuery = useSchools(draft.campus || undefined);
  const schoolOptions = schoolsQuery.options;
  useEffect(() => {
    if (
      !draft.campus ||
      schoolsQuery.isFetching ||
      schoolsQuery.isError ||
      schoolsQuery.schools.length !== 1
    ) {
      return;
    }
    const schoolId = String(schoolsQuery.schools[0].id);
    setDraft((current) =>
      current.campus === draft.campus && !current.school
        ? { ...current, school: schoolId }
        : current
    );
  }, [
    draft.campus,
    draft.school,
    schoolsQuery.isError,
    schoolsQuery.isFetching,
    schoolsQuery.schools,
  ]);
  const { state: locationState, request: requestLocation } = useGeolocation();
  // The reading is turned into the name of the place, so the report says where
  // it is rather than giving two numbers.
  const placeName = usePlaceName(
    locationState.status === 'success'
      ? {
          latitude: locationState.latitude,
          longitude: locationState.longitude,
          accuracy: locationState.accuracy,
        }
      : null
  );
  /** The text the GPS last wrote into the place field. */
  const autoPlaceText = useRef('');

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
    {
      label: 'School',
      value: label(schoolOptions, draft.school) || 'Not chosen',
    },
  ];

  const reviewPartTwo: ReviewRow[] = [
    { label: 'Title', value: draft.title.trim() || 'Not given' },
    { label: 'Location', value: draft.location.trim() || 'Not given' },
    { label: 'Description', value: draft.description.trim() },
  ];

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

  // A team the page hands over today wins over a pick made earlier.
  useEffect(() => {
    setPickedDepartment(null);
  }, [department.id]);

  const chooseCampus = useCallback((value: string) => {
    setDraft((current) => ({ ...current, campus: value, school: '' }));
    clearError('campus');
    clearError('school');
  }, []);

  const chooseSchool = useCallback((value: string) => {
    setDraft((current) => ({ ...current, school: value }));
    clearError('school');
  }, []);

  const chooseIncidentSubcategory = useCallback(
    (subcategoryId: string) => {
      setOtherTitleChosen(false);
      setDraft((current) => ({
        ...current,
        // The incident titles belong to the subcategory, so a new one clears it.
        title: subcategoryId === current.subcategory ? current.title : '',
        subcategory: subcategoryId,
      }));
      clearError('subcategory');
      clearError('title');
    },
    []
  );

  const chooseIncidentTitle = useCallback(
    (value: string) => {
      if (value === OTHER_INCIDENT_TITLE) {
        setOtherTitleChosen(true);
        setDraft((current) => ({ ...current, title: '' }));
        clearError('title');
        return;
      }
      setOtherTitleChosen(false);
      setDraft((current) => ({ ...current, title: value }));
      clearError('title');
    },
    []
  );

  /** The title typed under "Others"; it is the title the form sends. */
  const updateOtherIncidentTitle = useCallback(
    (value: string) => {
      setDraft((current) => ({ ...current, title: value }));
      clearError('title');
    },
    []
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
    clearError('subcategory');
    clearError('title');
    // A team that does not take anonymous reports cannot be left on that mode.
    if (!next.allowAnonymous) {
      setContact((current) => ({ ...current, anonymous: false }));
    }
  };

  const updateLocation = useCallback((value: string) => {
    setDraft((current) => ({ ...current, location: value }));
    clearError('location');
  }, []);

  const updateDescription = useCallback((value: string) => {
    setDraft((current) => ({ ...current, description: value }));
    syncFieldError('description', value);
  }, []);

  // The reading itself is kept as soon as it arrives, for the backend.
  useEffect(() => {
    if (locationState.status !== 'success') return;
    setDraft((current) => ({
      ...current,
      latitude: locationState.latitude,
      longitude: locationState.longitude,
      accuracy: locationState.accuracy,
    }));
  }, [locationState]);

  // Once the place has a name (or could not get one), fold it into the
  // free-text place, keeping anything the person already typed after it, then
  // put the caret back in that field.
  useEffect(() => {
    if (locationState.status !== 'success') return;
    if (placeName.status === 'loading' || placeName.status === 'idle') return;

    const text =
      placeName.place ??
      `GPS ${locationState.latitude.toFixed(5)}, ${locationState.longitude.toFixed(5)}`;
    const previous = autoPlaceText.current;
    autoPlaceText.current = text;
    setDraft((current) => ({
      ...current,
      location: withAutoPlace(current.location, previous, text),
    }));
    const input = document.getElementById(
      'pr-f-location'
    ) as HTMLInputElement | null;
    input?.focus();
    input?.setSelectionRange(input.value.length, input.value.length);
  }, [locationState, placeName.status, placeName.place]);

  // Land the caret in the first field of the step on screen so keyboard users
  // can start immediately; a validation error from another step wins.
  useEffect(() => {
    const target = focusAfterRender.current ?? FIRST_FIELD[step];
    focusAfterRender.current = null;
    document.getElementById(`pr-f-${target}`)?.focus();
  }, [step]);

  // "Edit" closes every pop-up at once; the caret then goes back to the button
  // that started the walk, once the dialog has handed focus back to the page.
  useEffect(() => {
    if (reviewOpen || !backToFormAfterReview.current) return;
    backToFormAfterReview.current = false;
    document.getElementById('pr-submit')?.focus();
  }, [reviewOpen]);

  /** Switches step and reads the new one out. */
  const goToStep = (next: FormStep) => {
    setStep(next);
    setStepNotice(`Step ${next} of ${STEPS.length}: ${STEPS[next - 1].label}`);
  };

  /** "Next": never leaves a step while something on it is still missing. */
  const handleNext = () => {
    if (step === 3) return;
    const found = collectStepErrors(step, draft);
    setErrors(found);
    const first = firstErrorInStep(found, step);
    if (first) {
      focusField(first);
      return;
    }
    goToStep((step + 1) as FormStep);
  };

  const handleSubmit = () => {
    if (step < 3) {
      handleNext();
      return;
    }

    // Going back can empty an earlier step, so sending checks all three.
    const early = firstIncompleteStep(draft);
    const found: IncidentFormErrors = {
      ...collectStepErrors(1, draft),
      ...collectStepErrors(2, draft),
      ...collectStepErrors(3, draft),
    };
    setErrors(found);

    if (early !== null) {
      if (early !== step) {
        focusAfterRender.current = firstErrorInStep(found, early) ?? null;
        goToStep(early);
      } else {
        const first = firstErrorInStep(found, early);
        if (first) focusField(first);
      }
      return;
    }
    // Every step holds an answer: ask the person how they would like to report.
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
        school: draft.school ? Number(draft.school) : undefined,
        title: draft.title.trim(),
        location: draft.location.trim(),
        description: draft.description.trim(),
        name: details.anonymous ? undefined : details.name.trim(),
        phone: details.anonymous
          ? undefined
          : normalisePhone(details.phone) ?? undefined,
        email: details.anonymous ? undefined : details.email.trim(),
        role: details.anonymous ? undefined : contactRole(details),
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
      const fields = (error as { fields?: Record<string, unknown> } | null)
        ?.fields;
      const schoolErrors = fields?.school;
      const schoolMessage =
        Array.isArray(schoolErrors) && typeof schoolErrors[0] === 'string'
          ? schoolErrors[0]
          : undefined;
      if (schoolMessage) {
        setReviewOpen(false);
        setErrors((current) => ({ ...current, school: schoolMessage }));
        setSendError(null);
        focusAfterRender.current = 'school';
        goToStep(2);
        return;
      }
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
    setStep(1);
    setStepNotice('');
    setChoiceOpen(false);
    setReviewOpen(false);
    setContactOpen(false);
    setContact(EMPTY_CONTACT);
    setContactErrors({});
    setSendError(null);
    (onDone ?? onBack)();
  };

  /** "Track this report": clears the form, then opens the tracker on the ticket. */
  const trackReport = (ticketNumber: string) => {
    const followUp = onTrack;
    finishReport();
    followUp?.(ticketNumber);
  };

  return (
    <section
      className="pr-screen on pr-panelwrap"
      aria-labelledby="pr-form-heading"
    >
      <form
        className="pr-panel pr-panel-form"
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
              flow="incident"
              onPick={changeDepartment}
              listLabel="Report a different category"
            />
          </div>
        </div>

        <FormStepper steps={STEPS} current={step} onSelect={goToStep} />

        {/* Read out when the form changes step. */}
        <p
          className="sr-only"
          aria-live="polite"
          data-testid="step-announcement"
        >
          {stepNotice}
        </p>

        <div className="pr-panel-body">
          <div className="pr-grid2 pr-step" key={step}>
            {step === 1 && (
              <>
                <div className="pr-field pr-full">
                  <label htmlFor="pr-f-subcategory" data-required="true">
                    Subcategory
                  </label>
                  <SelectField
                    id="pr-f-subcategory"
                    icon={<Layers size={16} />}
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

                <div className="pr-field pr-full">
                  <label htmlFor="pr-f-title" data-required="true">
                    Incident Title
                  </label>
                  <SelectField
                    id="pr-f-title"
                    icon={<Layers size={16} />}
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
                    <div className="pr-inp">
                      <FileText className="pr-ico" aria-hidden="true" />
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
                    </div>
                  )}
                  <FieldError errors={errors} field="title" />
                </div>
              </>
            )}

            {step === 2 && (
              <>
                <div className="pr-field pr-full">
                  <label htmlFor="pr-f-campus" data-required="true">
                    Campus
                  </label>
                  <SelectField
                    id="pr-f-campus"
                    icon={<Building2 size={16} />}
                    value={draft.campus}
                    onChange={(event) =>
                      chooseCampus(event.target.value)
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
                  <label htmlFor="pr-f-school">
                    School
                  </label>
                  <SelectField
                    id="pr-f-school"
                    icon={<Building2 size={16} />}
                    value={draft.school}
                    onChange={(event) => chooseSchool(event.target.value)}
                    disabled={
                      !draft.campus ||
                      schoolsQuery.isFetching ||
                      schoolsQuery.isError
                    }
                    {...invalidProps({ errors, field: 'school' })}
                  >
                    <option value="">
                      {!draft.campus
                        ? 'Select a campus first'
                        : schoolsQuery.isLoading || schoolsQuery.isFetching
                          ? 'Loading schools…'
                          : 'Select a school'}
                    </option>
                    {schoolOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </SelectField>
                  {schoolsQuery.isError && (
                    <div className="form-load-error" role="alert">
                      <p>{LOAD_ERROR_MESSAGE}</p>
                      <button
                        type="button"
                        className="pr-back"
                        onClick={() => schoolsQuery.refetch()}
                      >
                        Try again
                      </button>
                    </div>
                  )}
                  {draft.campus &&
                    !schoolsQuery.isLoading &&
                    !schoolsQuery.isFetching &&
                    !schoolsQuery.isError &&
                    !schoolOptions.length && (
                    <p className="error-message" role="status">
                      No schools are available for this campus.
                    </p>
                  )}
                  <FieldError errors={errors} field="school" />
                </div>

                <PlaceFields
                  draft={draft}
                  errors={errors}
                  locationState={locationState}
                  placeName={placeName}
                  onRequestLocation={requestLocation}
                  onLocation={updateLocation}
                />
              </>
            )}

            {step === 3 && (
              <StoryFields
                draft={draft}
                errors={errors}
                files={files}
                onDescription={updateDescription}
                onFiles={setFiles}
                photosOnly
              />
            )}
          </div>
        </div>

        <div className="pr-panel-foot">
          <StepNav
            step={step}
            last={3}
            onBack={() => goToStep((step - 1) as FormStep)}
            onNext={handleNext}
            submitLabel="Submit"
            submitId="pr-submit"
          />
        </div>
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
          attachmentFiles={files}
          anonymous={contact.anonymous}
          contact={
            contact.anonymous
              ? null
              : {
                  name: contact.name,
                  phone: normalisePhone(contact.phone) ?? contact.phone,
                  email: contact.email,
                  role: contactRole(contact),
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
            onTrack ? () => trackReport(receipt.ticketNumber) : undefined
          }
        />
      )}
    </section>
  );
}
