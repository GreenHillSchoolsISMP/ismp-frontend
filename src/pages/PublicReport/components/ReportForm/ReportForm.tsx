import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, MapPin, Shield } from 'lucide-react';
import type { Department } from '../../../../data/departments';
import {
  useCampuses,
  useDepartmentSubcategories,
} from '../../../../hooks/useCatalogue';
import {
  filledCount,
  isFieldFilled,
  PART_ONE_FIELDS,
  PART1_GPS_NOTICE_DELAY_MS,
  PART1_NOTICE_DELAY_MS,
  type ReportPart,
} from '../../constants';
import {
  EMPTY_REPORT_DRAFT,
  type ReportDraft,
  type ReportErrors,
  type ReportField,
} from '../../types';
import { useGeolocation } from '../../hooks/useGeolocation';
import { Modal } from '../modals/Modal';
import { LocationCard } from './LocationCard';
import { PartOneNotice } from './PartOneNotice';
import { ProgressBar } from './ProgressBar';

interface ReportFormProps {
  department: Department;
  /** Returns to the team picker. */
  onBack: () => void;
}

/** Replaces any existing GPS reading so repeated taps stay idempotent. */
function withGpsReading(where: string, latitude: number, longitude: number) {
  const rest = where.replace(/^GPS -?[\d.]+, -?[\d.]+(?: · )?/, '').trim();
  return `GPS ${latitude.toFixed(5)}, ${longitude.toFixed(5)} · ${rest}`;
}

/**
 * The report itself, in two parts. Part 1 asks which kind of problem it is,
 * where on campus, and exactly where; part 2 asks what happened.
 */
export function ReportForm({ department, onBack }: ReportFormProps) {
  const [draft, setDraft] = useState<ReportDraft>(EMPTY_REPORT_DRAFT);
  const [errors, setErrors] = useState<ReportErrors>({});
  const [part, setPart] = useState<ReportPart>(1);
  const [noticeOpen, setNoticeOpen] = useState(false);
  /** Guards against the notice opening twice for the same department. */
  const noticeShownRef = useRef(false);
  /** Set for the idle delay only when a location reading just landed. */
  const idleDelayRef = useRef(PART1_NOTICE_DELAY_MS);

  const subcategories = useDepartmentSubcategories(department.id, {
    allowFallback: false,
  });
  const campuses = useCampuses({ allowFallback: false });
  const { state: locationState, request: requestLocation } = useGeolocation();

  const filled = useMemo(() => filledCount(draft), [draft]);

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

  const updateWhere = useCallback((value: string) => {
    setDraft((current) => ({ ...current, where: value }));
    clearError('where');
  }, []);

  // Fold a fresh GPS reading into the free-text place, keeping anything the
  // person already typed after it, then put the caret back in that field.
  useEffect(() => {
    if (locationState.status !== 'success') return;
    idleDelayRef.current = PART1_GPS_NOTICE_DELAY_MS;
    setDraft((current) => ({
      ...current,
      where: withGpsReading(
        current.where,
        locationState.latitude,
        locationState.longitude
      ),
      latitude: locationState.latitude,
      longitude: locationState.longitude,
      accuracy: locationState.accuracy,
    }));
    const input = document.getElementById(
      'pr-f-where'
    ) as HTMLInputElement | null;
    input?.focus();
    input?.setSelectionRange(input.value.length, input.value.length);
  }, [locationState]);

  const openNotice = useCallback(() => {
    if (noticeShownRef.current) return;
    noticeShownRef.current = true;
    setErrors({});
    setNoticeOpen(true);
  }, []);

  // The notice also opens by itself once the last answer has settled, so
  // nobody is left wondering what to do next.
  useEffect(() => {
    if (part !== 1 || noticeOpen || noticeShownRef.current) return;
    const ready = PART_ONE_FIELDS.every((field) => isFieldFilled(field, draft));
    if (!ready) return;

    const delay = idleDelayRef.current;
    idleDelayRef.current = PART1_NOTICE_DELAY_MS;
    const timer = window.setTimeout(openNotice, delay);
    return () => window.clearTimeout(timer);
  }, [draft, part, noticeOpen, openNotice]);

  const finishNotice = useCallback(() => {
    setNoticeOpen(false);
    setPart(2);
    document.getElementById('pr-f-when')?.focus();
  }, []);

  const validatePartOne = (): ReportErrors => {
    const found: ReportErrors = {};
    if (!draft.subcategoryId) found.subcategory = 'Choose the kind of problem.';
    if (!draft.campusId) found.campus = 'Choose a campus.';
    if (draft.where.trim().length < 2) {
      found.where = 'Tell us where it happened.';
    }
    return found;
  };

  const handleNext = () => {
    const found = validatePartOne();
    setErrors(found);
    const first = PART_ONE_FIELDS.find((field) => found[field]);
    if (first) {
      document.getElementById(`pr-f-${first}`)?.focus();
      return;
    }
    openNotice();
  };

  const invalid = (field: ReportField) =>
    errors[field]
      ? {
          'aria-invalid': true,
          'aria-describedby': `pr-e-${field}`,
        }
      : {};

  const fieldError = (field: ReportField) =>
    errors[field] ? (
      <span className="pr-err" id={`pr-e-${field}`}>
        {errors[field]}
      </span>
    ) : null;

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
          handleNext();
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

        <ProgressBar part={part} filled={filled} />

        <div className="pr-panel-body">
          <LocationCard state={locationState} onRequest={requestLocation} />

          <div className="pr-grid2">
            <div className="pr-field">
              <label htmlFor="pr-f-subcategory">What kind of problem?</label>
              <select
                className="pr-input"
                id="pr-f-subcategory"
                value={draft.subcategoryId}
                onChange={(event) =>
                  chooseOption('subcategory', event.target.value)
                }
                {...invalid('subcategory')}
              >
                <option value="">Choose one</option>
                {subcategories.options.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              {fieldError('subcategory')}
            </div>

            <div className="pr-field">
              <label htmlFor="pr-f-campus">Which campus?</label>
              <select
                className="pr-input"
                id="pr-f-campus"
                value={draft.campusId}
                onChange={(event) => chooseOption('campus', event.target.value)}
                {...invalid('campus')}
              >
                <option value="">Choose a campus</option>
                {campuses.options.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              {fieldError('campus')}
            </div>

            <div className="pr-field pr-full">
              <label htmlFor="pr-f-where">Where exactly?</label>
              <div className="pr-inp">
                <MapPin className="pr-ico" aria-hidden="true" />
                <input
                  className="pr-input"
                  id="pr-f-where"
                  type="text"
                  placeholder="e.g. Block B, Room 201"
                  value={draft.where}
                  onChange={(event) => updateWhere(event.target.value)}
                  {...invalid('where')}
                />
              </div>
              {fieldError('where')}
            </div>
          </div>
        </div>

        <div className="pr-panel-foot">
          <span className="pr-reassure">
            <Shield className="pr-ico" aria-hidden="true" />
            Only the team handling your report sees it.
          </span>
          <button type="submit" className="pr-btn pr-btn-navy">
            Next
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
    </section>
  );
}
