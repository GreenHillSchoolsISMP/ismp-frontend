import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import '../../../../components/ReportForm/parts/parts.css';
import { ArrowLeft, ArrowRight, Shield } from 'lucide-react';
import type { Department } from '../../../../data/departments';
import {
  useCampuses,
  useDepartmentSubcategories,
} from '../../../../hooks/useCatalogue';
import {
  filledCount,
  isFieldFilled,
  PART_ONE_FIELDS,
  PART_TWO_FIELDS,
  PART1_GPS_NOTICE_DELAY_MS,
  PART1_NOTICE_DELAY_MS,
  PART2_BAR_FADE_DELAY_MS,
  REPORT_FIELD_COUNT,
  type ReportPart,
} from '../../constants';
import {
  EMPTY_REPORT_DRAFT,
  type ReportDraft,
  type ReportErrors,
  type ReportField,
} from '../../types';
import { useGeolocation } from '../../hooks/useGeolocation';
import {
  failureMessage,
  submitPublicReport,
  type PublicReportReceipt,
} from '../../../../api/publicReport';
import { identityFromReceipt, type TrackIdentity } from '../../tracking';
import {
  EMPTY_CONTACT,
  normalisePhone,
  type ContactDraft,
  type ContactErrors,
  type ContactField,
  type ContactTextField,
} from '../../contact';
import { Modal } from '../modals/Modal';
import { ContactModal } from '../modals/ContactModal';
import { FormCompleteModal } from '../modals/FormCompleteModal';
import { ReportSentModal } from '../modals/ReportSentModal';
import { PartTwoFields } from './PartTwoFields';
import { FieldError, invalidProps } from '../../../../components/ReportForm/parts/fieldState';
import { PartOneNotice } from '../../../../components/ReportForm/parts/PartOneNotice';
import { ProgressBar } from '../../../../components/ReportForm/parts/ProgressBar';
import { incidentTitlePlaceholder } from '../../../../components/ReportForm/ReportForm';

interface ReportFormProps {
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
  document.getElementById(`pr-f-${field}`)?.focus();
}

/**
 * The report itself, in two parts. Part 1 asks for the title, the kind of
 * problem and the campus; part 2 asks where it happened and what happened.
 */
export function ReportForm({ department, onBack, onDone, onTrack }: ReportFormProps) {
  const [draft, setDraft] = useState<ReportDraft>(EMPTY_REPORT_DRAFT);
  const [errors, setErrors] = useState<ReportErrors>({});
  const [files, setFiles] = useState<File[]>([]);
  const [part, setPart] = useState<ReportPart>(1);
  const [noticeOpen, setNoticeOpen] = useState(false);
  const [barGone, setBarGone] = useState(false);
  const [completeOpen, setCompleteOpen] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [contact, setContact] = useState<ContactDraft>(EMPTY_CONTACT);
  const [contactErrors, setContactErrors] = useState<ContactErrors>({});
  const [sending, setSending] = useState(false);
  /** What the server said when the report could not be sent. */
  const [sendError, setSendError] = useState<string | null>(null);
  /** Set once the backend has the report, and the pop-up can show the refs. */
  const [receipt, setReceipt] = useState<PublicReportReceipt | null>(null);
  /** Guards against the notice opening by itself twice for one department. */
  const autoNoticeRef = useRef(false);
  /** Set for the idle delay only when a location reading just landed. */
  const idleDelayRef = useRef(PART1_NOTICE_DELAY_MS);
  /** True when the next part to render should take the caret with it. */
  const focusPartRef = useRef(false);

  const subcategories = useDepartmentSubcategories(department.id, {
    allowFallback: false,
  });
  const campuses = useCampuses({ allowFallback: false });
  const { state: locationState, request: requestLocation } = useGeolocation();

  const filled = useMemo(() => filledCount(draft), [draft]);
  const allFilled = filled === REPORT_FIELD_COUNT;

  const label = (
    options: readonly { value: string; label: string }[],
    id: string
  ) => options.find((option) => option.value === id)?.label ?? '';

  const clearError = (field: ReportField) =>
    setErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });

  const chooseOption = useCallback(
    (field: 'subcategory' | 'campus', value: string) => {
      setDraft((current) =>
        field === 'subcategory'
          ? { ...current, subcategoryId: value }
          : { ...current, campusId: value }
      );
      clearError(field);
    },
    []
  );

  const updateTitle = useCallback((value: string) => {
    setDraft((current) => ({ ...current, title: value }));
    clearError('title');
  }, []);

  const updateLocation = useCallback((value: string) => {
    setDraft((current) => ({ ...current, location: value }));
    clearError('location');
  }, []);

  const updateDescription = useCallback((value: string) => {
    setDraft((current) => ({ ...current, description: value }));
    clearError('description');
  }, []);

  // Fold a fresh GPS reading into the free-text place, keeping anything the
  // person already typed after it, then put the caret back in that field.
  useEffect(() => {
    if (locationState.status !== 'success') return;
    idleDelayRef.current = PART1_GPS_NOTICE_DELAY_MS;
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

  const openNotice = useCallback(() => {
    autoNoticeRef.current = true;
    setErrors({});
    setNoticeOpen(true);
  }, []);

  // The notice also opens by itself once the last answer has settled, so
  // nobody is left wondering what to do next. Coming back to edit part 1 does
  // not bring it back on its own; Next still asks for it.
  useEffect(() => {
    if (part !== 1 || noticeOpen || autoNoticeRef.current) return;
    const ready = PART_ONE_FIELDS.every((field) => isFieldFilled(field, draft));
    if (!ready) return;

    const delay = idleDelayRef.current;
    idleDelayRef.current = PART1_NOTICE_DELAY_MS;
    const timer = window.setTimeout(openNotice, delay);
    return () => window.clearTimeout(timer);
  }, [draft, part, noticeOpen, openNotice]);

  const finishNotice = useCallback(() => {
    setNoticeOpen(false);
    focusPartRef.current = true;
    setPart(2);
  }, []);

  // Each part opens with the caret on its first field, once it is on screen.
  useEffect(() => {
    if (!focusPartRef.current) return;
    focusPartRef.current = false;
    focusField(part === 1 ? 'title' : 'location');
  }, [part]);

  // The bar has done its job once nothing is missing, so it fades away and the
  // green note takes over. Removing a detail brings it straight back.
  useEffect(() => {
    if (part !== 2 || !allFilled) {
      setBarGone(false);
      return;
    }
    const timer = window.setTimeout(
      () => setBarGone(true),
      PART2_BAR_FADE_DELAY_MS
    );
    return () => window.clearTimeout(timer);
  }, [part, allFilled]);

  const validatePartOne = (): ReportErrors => {
    const found: ReportErrors = {};
    if (!draft.title.trim()) found.title = 'Incident title is required';
    if (!draft.subcategoryId) found.subcategory = 'Please select a subcategory';
    if (!draft.campusId) found.campus = 'Please select a campus';
    return found;
  };

  const validatePartTwo = (): ReportErrors => {
    const found: ReportErrors = {};
    if (!draft.location.trim()) found.location = 'Location is required';
    if (!draft.description.trim()) found.description = 'Description is required';
    return found;
  };

  const handleSubmit = () => {
    if (part === 1) {
      const found = validatePartOne();
      setErrors(found);
      const first = PART_ONE_FIELDS.find((field) => found[field]);
      if (first) {
        focusField(first);
        return;
      }
      openNotice();
      return;
    }

    const found = validatePartTwo();
    setErrors(found);
    const first = PART_TWO_FIELDS.find((field) => found[field]);
    if (first) {
      focusField(first);
      return;
    }
    setBarGone(true);
    setCompleteOpen(true);
  };

  const editPartOne = () => {
    focusPartRef.current = true;
    setPart(1);
    setErrors({});
  };

  const reviewReport = () => setCompleteOpen(false);

  const openContact = () => {
    setCompleteOpen(false);
    setContactErrors({});
    setContactOpen(true);
  };

  const backToReport = () => {
    setContactOpen(false);
    setContactErrors({});
    setSendError(null);
    // Leaving the pop-up cancels whatever was on its way.
    setSending(false);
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
    setContact((current) => ({ ...current, anonymous }));
    setContactErrors({});
  };

  const sendReport = async (details: ContactDraft) => {
    setContact(details);
    setSendError(null);
    setSending(true);
    // The category is only sent when the chosen subcategory row carries one.
    const chosen = subcategories.subcategories.find(
      (row) => String(row.id) === draft.subcategoryId
    );
    try {
      const sent = await submitPublicReport({
        department: Number(department.id),
        category: chosen?.category,
        subcategory: Number(draft.subcategoryId),
        campus: Number(draft.campusId),
        title: draft.title.trim(),
        location: draft.location.trim(),
        description: draft.description.trim(),
        name: details.anonymous ? undefined : details.name.trim(),
        phone: details.anonymous
          ? undefined
          : normalisePhone(details.phone) ?? undefined,
        email: details.anonymous ? undefined : details.email.trim(),
        role: details.anonymous ? undefined : details.role,
        anonymous: details.anonymous,
        attachments: files,
      });
      setContactOpen(false);
      setReceipt(sent);
    } catch (error) {
      // The pop-up stays open with everything still typed in it, so the same
      // Send button can be pressed again.
      setSendError(failureMessage(error));
    } finally {
      setSending(false);
    }
  };

  const finishReport = () => {
    setReceipt(null);
    setDraft(EMPTY_REPORT_DRAFT);
    setErrors({});
    setFiles([]);
    setPart(1);
    setBarGone(false);
    setNoticeOpen(false);
    setCompleteOpen(false);
    setContactOpen(false);
    setContact(EMPTY_CONTACT);
    setContactErrors({});
    setSendError(null);
    autoNoticeRef.current = false;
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
          <button type="button" className="pr-back" onClick={onBack}>
            <ArrowLeft className="pr-ico" aria-hidden="true" />
            Categories
          </button>
          <div className="pr-grow">
            <h2 id="pr-form-heading">
              {department.name}: tell us what happened
            </h2>
          </div>
        </div>

        <ProgressBar part={part} filled={filled} gone={barGone} />

        <div className="pr-panel-body">
          {part === 1 ? (
            <>
              <div className="pr-grid2">
                <div className="pr-field pr-full">
                  <label htmlFor="pr-f-title">Incident Title</label>
                  <input
                    className="pr-input"
                    id="pr-f-title"
                    type="text"
                    placeholder={incidentTitlePlaceholder(department.name)}
                    value={draft.title}
                    onChange={(event) => updateTitle(event.target.value)}
                    {...invalidProps({ errors, field: 'title' })}
                  />
                  <FieldError errors={errors} field="title" />
                </div>

                <div className="pr-field">
                  <label htmlFor="pr-f-subcategory">Subcategory</label>
                  <select
                    className="pr-input"
                    id="pr-f-subcategory"
                    value={draft.subcategoryId}
                    onChange={(event) =>
                      chooseOption('subcategory', event.target.value)
                    }
                    {...invalidProps({ errors, field: 'subcategory' })}
                  >
                    <option value="">
                      {subcategories.isLoading
                        ? 'Loading…'
                        : 'Select the closest subcategory'}
                    </option>
                    {subcategories.options.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  <FieldError errors={errors} field="subcategory" />
                </div>

                <div className="pr-field">
                  <label htmlFor="pr-f-campus">Campus</label>
                  <select
                    className="pr-input"
                    id="pr-f-campus"
                    value={draft.campusId}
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
                  </select>
                  <FieldError errors={errors} field="campus" />
                </div>
              </div>
            </>
          ) : (
            <PartTwoFields
              draft={draft}
              errors={errors}
              title={draft.title.trim()}
              subcategory={label(subcategories.options, draft.subcategoryId)}
              campus={label(campuses.options, draft.campusId)}
              files={files}
              allFilled={allFilled}
              locationState={locationState}
              onRequestLocation={requestLocation}
              onLocation={updateLocation}
              onDescription={updateDescription}
              onFiles={setFiles}
              onEditPartOne={editPartOne}
            />
          )}
        </div>

        <div className="pr-panel-foot">
          <span className="pr-reassure">
            <Shield className="pr-ico" aria-hidden="true" />
            Only the team handling your report sees it.
          </span>
          <button type="submit" className="pr-btn pr-btn-navy">
            {part === 1 ? 'Next' : 'Submit'}
            <span className="pr-arrow">
              <ArrowRight className="pr-ico" aria-hidden="true" />
            </span>
          </button>
        </div>
      </form>

      {noticeOpen && (
        <Modal labelledBy="pr-m-t" describedBy="pr-m-d" small>
          <PartOneNotice onDone={finishNotice} />
        </Modal>
      )}

      {completeOpen && (
        <FormCompleteModal onReview={reviewReport} onSubmit={openContact} />
      )}

      {contactOpen && (
        <ContactModal
          contact={contact}
          errors={contactErrors}
          sending={sending}
          error={sendError}
          allowAnonymous={department.allowAnonymous}
          onTextChange={updateContact}
          onConsentChange={updateConsent}
          onModeChange={changeMode}
          onErrors={setContactErrors}
          onSend={sendReport}
          onBack={backToReport}
        />
      )}

      {receipt && (
        <ReportSentModal
          receipt={receipt}
          departmentName={department.name}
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
