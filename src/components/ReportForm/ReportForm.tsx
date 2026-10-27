
import "./ReportForm.css";
import "./parts/parts.css";
import React, {
  ChangeEvent,
  FormEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Camera,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileText,
  Layers,
  MapPin,
  Send,
  Tags,
  X,
} from "lucide-react";
import type { IncidentFormData, IncidentFormErrors } from "./types";
import type { Department, Option } from "../../data/departments";
import {
  useCampuses,
  useDepartmentSubcategories,
  useServices,
} from "../../hooks/useCatalogue";
import { useAttachmentRules } from "../../hooks/useAttachmentRules";
import { useMediaQuery } from "../../hooks/useMediaQuery";
import {
  checkNewAttachments,
  describeAcceptedTypes,
  totalSizeMb,
} from "../../utils/attachmentRules";
import { toApiError } from "../../api/client";
import { getInitials } from "../../context/UserContext";
import { Modal } from "../../components/Modal";
import { StaffLogo } from "../../components/StaffLogo";
import { ProgressBar } from "./parts/ProgressBar";

export type FormMode = "incident" | "service";

interface ReportFormProps {
  /** "incident" (default) or "service". */
  mode?: FormMode;
  /**
   * Backend department id whose categories/services populate the dropdowns.
   * Categories, subcategories and campuses are always fetched from the API.
   */
  departmentId?: string;
  /** Department resolved from the API (used for the header label). */
  department?: Department;
  /**
   * Sends the validated form data to the backend. Should return the created
   * ticket number so it can be shown in the "Request Received" popup.
   */
  onSubmit?: (data: IncidentFormData) => Promise<string | void> | string | void;
  /** Invoked when the user finishes after a successful submission. */
  onFinish?: () => void;
  /** Header back button handler. */
  onBack?: () => void;
  /**
   * Signed-in reporter shown in the form header. Omitted when nobody is signed
   * in, in which case no identity is rendered on the form.
   */
  reporter?: { name: string; avatar?: string };
  /** Opens the signed-in reporter's profile when their avatar is tapped. */
  onOpenProfile?: () => void;
}

/** How long the answers must sit still before part 1 moves on by itself. */
const PART_MOVE_DELAY_MS = 1000;

const INITIAL_DATA: IncidentFormData = {
  title: "",
  category: "",
  subcategory: "",
  campus: "",
  location: "",
  required_by: "",
  description: "",
  attachments: [],
};

interface FormCopy {
  heading: string;
  subtitle: string;
  titleLabel: string;
  titlePlaceholder: string;
  /** Service mode: the service dropdown. */
  categoryLabel: string;
  categoryPlaceholder: string;
  /** Incident mode: the single department-subcategory dropdown. */
  subcategoryLabel: string;
  subcategoryPlaceholder: string;
  submitLabel: string;
  successTitle: string;
  successBody: string;
  titleError: string;
  categoryError: string;
  subcategoryError: string;
}

const COPY: Record<FormMode, FormCopy> = {
  incident: {
    heading: "Report Incident",
    subtitle:
      "Let us know what happened. Please provide as much detail as possible.",
    titleLabel: "Incident Title",
    titlePlaceholder:
      "e.g. Classroom Technical Failure, Campus Outage, Individual Hardware Issue, etc.",
    categoryLabel: "Category",
    categoryPlaceholder: "Select a category",
    subcategoryLabel: "Subcategory",
    // The parent category is derived from the row the user picks, so the label
    // only needs to describe the category it belongs to.
    subcategoryPlaceholder: "Select the closest subcategory",
    submitLabel: "Submit Incident",
    successTitle: "Incident Submitted Successfully",
    successBody:
      "Your incident has been logged and routed to the right department.",
    titleError: "Incident title is required",
    categoryError: "Please select a category",
    subcategoryError: "Please select a subcategory",
  },
  service: {
    heading: "Request Service",
    subtitle:
      "Tell us what you need and we will schedule it with the department.",
    titleLabel: "Service Type or Title",
    titlePlaceholder: "e.g. Extra chairs for assembly, new ID badge...",
    categoryLabel: "Service",
    categoryPlaceholder: "Select a service",
    subcategoryLabel: "Details",
    subcategoryPlaceholder: "Select an option",
    submitLabel: "Submit Request",
    successTitle: "Request Received!",
    successBody: "Your request has been received and will be handled shortly.",
    titleError: "Request title is required",
    categoryError: "Please select a service",
    subcategoryError: "Please select an option",
  },
};

const INCIDENT_TITLE_PLACEHOLDERS: { pattern: RegExp; text: string }[] = [
  {
    pattern: /ict|information|technology/i,
    text: "e.g. Campus outage, Classroom failure, Individual hardware",
  },
  {
    pattern: /facilit/i,
    text: "e.g. Critical Utility breakdown, Health and structural Hazards, Routine and maintenance/Repair",
  },
  {
    pattern: /security/i,
    text: "e.g. Active Safety Breach, Electronic Access Failure (usually caused by loss of electricity), Parking Management, Crime Scene Management",
  },
  {
    pattern: /transport/i,
    text: "e.g. Active Transit Breakdown, Scheduled Run Unavailability, Fleet Maintenance/Repair, Route & Schedule Changes",
  },
  {
    pattern: /student/i,
    text: "e.g. Student Health / Crisis, Disciplinary & Behaviour Case, Welfare Inquiries & Requests",
  },
  {
    pattern: /admin/i,
    text: "e.g. Core Exam / Academic Blocker, Executive Meeting Logistics, Document Processing & Records, General Office Supplies",
  },
  {
    pattern: /\bhr\b|human resources?/i,
    text: "e.g. Payroll/ Contract Blocker, Physical altercation, Accidents (on/off campus), Onboarding/ Covering, Staff Disciplinary/ Grievance/ Lack of compliance, Routine Inquiries & Records",
  },
  {
    pattern: /marketing|strateg/i,
    text: "e.g. Severe Brand / PR Emergency, Escalated Parent Relations, Digital Platform Outage",
  },
  {
    pattern: /pastoral|boarding/i,
    text: "e.g. Residential Emergency, Living Condition Failure, Pastoral & Matron Care Issue",
  },
];

const SelectChevron: React.FC = () => (
  <span className="input-chevron" data-testid="subcategory-chevron">
    <ChevronDown size={18} />
  </span>
);

function toLocalDateTimeValue(date: Date): string {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return localDate.toISOString().slice(0, 16);
}

export const ReportForm: React.FC<ReportFormProps> = ({
  mode = "incident",
  departmentId,
  department,
  onSubmit,
  onFinish,
  onBack,
  reporter,
  onOpenProfile,
}) => {
  const copy = COPY[mode];
  const attachmentRules = useAttachmentRules();
  /** Blinking is the one decoration the form skips when motion is unwelcome. */
  const calmMotion = useMediaQuery("(prefers-reduced-motion: reduce)");

  /* ---------------------------------------------------------------- API data */
  const campusesQuery = useCampuses();
  // The service and subcategory ids are carried into the submission, so they
  // are read from the API only. The bundled fallback catalogue is a display-only
  // safety net whose ids do not exist on the server, and posting one is rejected
  // with `Invalid pk "<id>" - object does not exist`.
  const servicesQuery = useServices(
    mode === "service" ? departmentId : undefined,
    { allowFallback: false }
  );
  // Incident mode offers one dropdown of every subcategory in the department.
  // The parent category travels on each row and is sent with the submission.
  const subcategoriesQuery = useDepartmentSubcategories(
    mode === "incident" ? departmentId : undefined,
    { allowFallback: false }
  );

  const [formData, setFormData] = useState<IncidentFormData>(INITIAL_DATA);
  const [errors, setErrors] = useState<IncidentFormErrors>({});
  const [charCount, setCharCount] = useState(0);
  const [createdTicket, setCreatedTicket] = useState<string | null>(null);
  const [successOpen, setSuccessOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  /** The form is asked in two parts; part 1 opens first. */
  const [part, setPart] = useState<1 | 2>(1);
  /** Field to focus once the next part renders; null lands on its first field. */
  const focusAfterRender = useRef<string | null>(null);
  /** What the live region reads out after a part change. */
  const [partNotice, setPartNotice] = useState("");
  /** Answers as of the latest render, read from inside the move timer. */
  const latestData = useRef(formData);
  const moveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** The form walks to part 2 by itself only once; the arrows still work. */
  const movedByItself = useRef(false);
  // Incident mode is the staff flow with the ‹ › arrows; the service flow keeps
  // its own buttons until it is brought over too.
  const usesArrows = mode === "incident";

  /* ------------------------------------------------------- derived dropdowns */
  // Service mode still needs a "category" select (the list of services);
  // incident mode has no such field any more.
  const options: Option[] = useMemo(
    () => (mode === "service" ? servicesQuery.options : []),
    [mode, servicesQuery.options]
  );

  const optionsLoading =
    mode === "service" ? servicesQuery.isLoading : subcategoriesQuery.isLoading;

  /** Subcategories grouped under their parent category, for the single select. */
  const subcategoryGroups = useMemo(() => {
    const groups = new Map<string, Option[]>();
    for (const row of subcategoriesQuery.subcategories) {
      const key = row.category_name?.trim() || "All subcategories";
      const bucket = groups.get(key);
      const option = { value: String(row.id), label: row.name };
      if (bucket) bucket.push(option);
      else groups.set(key, [option]);
    }
    return [...groups.entries()].map(([label, items]) => ({ label, items }));
  }, [subcategoriesQuery.subcategories]);

  const departmentName = department?.shortName || department?.name || "";
  const titlePlaceholder =
    mode === "incident"
      ? INCIDENT_TITLE_PLACEHOLDERS.find(({ pattern }) =>
          pattern.test(departmentName)
        )?.text ?? "Please describe what happened, including relevant details..."
      : copy.titlePlaceholder;

  const campusOptions = campusesQuery.options;

  // Preselect the first campus returned by the backend.
  useEffect(() => {
    const [first] = campusOptions;
    if (!first) return;
    setFormData((prev) =>
      prev.campus ? prev : { ...prev, campus: first.value }
    );
  }, [campusOptions]);

  // Land the caret in the first field of the part on screen so keyboard users
  // can start immediately; a validation error from the other part wins.
  useEffect(() => {
    const target =
      focusAfterRender.current ?? (part === 1 ? "title" : "location");
    focusAfterRender.current = null;
    document.getElementById(target)?.focus({ preventScroll: true });
  }, [part]);

  useEffect(() => {
    latestData.current = formData;
  }, [formData]);

  // Changing part drops a move the timer was still waiting to make.
  useEffect(() => {
    if (!moveTimer.current) return;
    clearTimeout(moveTimer.current);
    moveTimer.current = null;
  }, [part]);

  useEffect(
    () => () => {
      if (moveTimer.current) clearTimeout(moveTimer.current);
    },
    []
  );

  /* ----------------------------------------------------------- event handlers */
  const handleChange = (
    e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;

    setFormData((prev) => {
      // Choosing a subcategory also records the category it belongs to, which
      // is what the API needs alongside the subcategory id.
      if (name === "subcategory") {
        const chosen = subcategoriesQuery.subcategories.find(
          (row) => String(row.id) === value
        );
        return {
          ...prev,
          subcategory: value,
          category: chosen?.category ? String(chosen.category) : "",
        };
      }
      return { ...prev, [name]: value };
    });

    if (errors[name as keyof IncidentFormErrors]) {
      setErrors((prev) => ({ ...prev, [name]: undefined }));
    }

    if (name === "description") {
      setCharCount(value.length);
    }

    // Every keystroke restarts the wait, so part 1 only moves on once the
    // person has stopped answering, and only the first time.
    if (!usesArrows || part !== 1 || movedByItself.current) return;
    if (moveTimer.current) clearTimeout(moveTimer.current);
    moveTimer.current = setTimeout(() => {
      moveTimer.current = null;
      if (Object.keys(collectErrors(1, latestData.current)).length > 0) return;
      movedByItself.current = true;
      setPart(2);
      setPartNotice("Part 2 of 2");
    }, PART_MOVE_DELAY_MS);
  };

 const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files ?? []);
    const { files, error } = checkNewAttachments(
      formData.attachments,
      selected,
      attachmentRules
    );

    setAttachmentError(error);
    if (files.length > 0) {
      setFormData((prev) => ({
        ...prev,
        attachments: [...prev.attachments, ...files],
      }));
    }
    // Clear the native input so the same file can be re-selected after removal.
    e.target.value = "";
  };

  const handleRemoveAttachment = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      attachments: prev.attachments.filter((_, i) => i !== index),
    }));
    setAttachmentError(null);
  };

  /** The answers still missing on one part, keyed by field name. */
  const collectErrors = (
    which: 1 | 2,
    data: IncidentFormData = formData
  ): IncidentFormErrors => {
    const found: IncidentFormErrors = {};

    if (which === 1) {
      if (!data.title.trim()) found.title = copy.titleError;
      // Incident mode has no separate category field: picking a subcategory is
      // what establishes both the subcategory and its parent category.
      if (mode === "service" && !data.category)
        found.category = copy.categoryError;
      if (mode === "incident" && !data.subcategory)
        found.subcategory = copy.subcategoryError;
      if (!data.campus) found.campus = "Please select a campus";
      return found;
    }

    if (!data.location.trim()) found.location = "Location is required";
    if (!data.description.trim())
      found.description = "Description is required";
    if (
      mode === "service" &&
      data.required_by &&
      new Date(data.required_by).getTime() < Date.now()
    ) {
      found.required_by = "Required-by date and time cannot be in the past";
    }
    return found;
  };

  /** The first bad field on a part, in the order the fields are read. */
  const firstErrorOn = (found: IncidentFormErrors, which: 1 | 2) => {
    const order: (keyof IncidentFormErrors)[] =
      which === 1
        ? ["title", "category", "subcategory", "campus"]
        : ["required_by", "location", "description"];
    return order.find((field) => found[field]);
  };

  /** Switches parts and reads the new one out; the caret lands on its first field. */
  const goToPart = (next: 1 | 2) => {
    setPart(next);
    setPartNotice(next === 2 ? "Part 2 of 2" : "Part 1 of 2");
  };

  /** The "›" arrow: never leaves part 1 while something is still missing. */
  const handleNextPart = () => {
    if (part === 2) return;
    const found = collectErrors(1);
    setErrors(found);
    const first = firstErrorOn(found, 1);
    if (first) {
      document.getElementById(first)?.focus({ preventScroll: true });
      return;
    }
    goToPart(2);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (part === 1) {
      const found = collectErrors(1);
      setErrors(found);
      const first = firstErrorOn(found, 1);
      if (first) {
        document.getElementById(first)?.focus({ preventScroll: true });
        return;
      }
      goToPart(2);
      return;
    }

    // Editing part 1 can empty it again, so sending checks both parts.
    const partOne = collectErrors(1);
    const found = { ...partOne, ...collectErrors(2) };
    setErrors(found);

    const earlierPart = firstErrorOn(partOne, 1);
    if (earlierPart) {
      focusAfterRender.current = earlierPart;
      goToPart(1);
      return;
    }

    const first = firstErrorOn(found, 2);
    if (first) {
      document.getElementById(first)?.focus({ preventScroll: true });
      return;
    }

    setSubmitting(true);
    try {
      const result = await onSubmit?.(formData);
      setCreatedTicket(typeof result === "string" ? result : null);
      setSuccessOpen(true);
      setFormData(INITIAL_DATA);
      setCharCount(0);
      setErrors({});
      setAttachmentError(null);
      movedByItself.current = false;
      setPart(1);
    }  catch (error) {
      const apiError = toApiError(error);
      const attachmentMessages = apiError.fields?.attachments;

      if (Array.isArray(attachmentMessages) && attachmentMessages.length > 0) {
        // Show the server's reason beside the upload box, where the user can
        // act on it, and point to it from the top of the form.
        setAttachmentError(attachmentMessages.join(" "));
        setSubmitError(
          "Your attachments could not be accepted. See the message under Photos / Attachments."
        );
      } else {
        setSubmitError(
          apiError.message || "Something went wrong. Please try again."
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const closeSuccess = () => {
    setSuccessOpen(false);
    setCreatedTicket(null);
  };

  const finishAndClose = () => {
    closeSuccess();
    onFinish?.();
  };

  // Mirrors the checks in collectErrors() so the progress bar only counts a
  // detail once it would actually pass.
  const filledCount = [
    formData.title.trim().length > 0,
    mode === "service" ? formData.category !== "" : formData.subcategory !== "",
    formData.campus !== "",
    formData.location.trim().length > 0,
    formData.description.trim().length > 0,
  ].filter(Boolean).length;

  const partOneReady = Object.keys(collectErrors(1)).length === 0;
  // Nothing is left to ask: the progress line gives way to the green pill.
  const allFilled = partOneReady && Object.keys(collectErrors(2)).length === 0;

  const campusName =
    campusOptions.find((option) => option.value === formData.campus)?.label ?? "";
  const partOneAnswer =
    mode === "service"
      ? options.find((option) => option.value === formData.category)?.label ?? ""
      : subcategoryGroups
          .flatMap((group) => group.items)
          .find((option) => option.value === formData.subcategory)?.label ?? "";
  /** The one-line recap of part 1, read from the answers themselves. */
  const partOneRecap = [formData.title.trim(), partOneAnswer, campusName]
    .filter(Boolean)
    .join(" · ");

  /* ------------------------------------------------------------------ render */
  return (
    <div className="form-page gh-brand">
      {/* Artwork band behind the top of the card. */}
      <div className="form-art" aria-hidden="true">
        <svg
          className="form-art-curves"
          viewBox="0 0 1200 220"
          preserveAspectRatio="xMidYMid slice"
          focusable="false"
        >
          <path
            d="M1210 6C1044 46 962 130 782 158S470 190 300 150"
            fill="none"
            stroke="rgba(245,197,24,.5)"
            strokeWidth="2"
          />
          <path
            d="M1220 214C1062 170 940 96 830 14"
            fill="none"
            stroke="rgba(183,140,240,.45)"
            strokeWidth="2"
          />
          <path
            d="M-20 188C160 150 300 198 452 178S700 120 860 132"
            fill="none"
            stroke="rgba(255,255,255,.14)"
            strokeWidth="2"
          />
          <circle cx="1044" cy="46" r="6" fill="#F5C518" />
          <circle cx="782" cy="158" r="7" fill="#F5C518" />
          <circle cx="900" cy="84" r="5" fill="#8EC5FF" />
          <circle cx="470" cy="178" r="4" fill="#8EC5FF" />
          <circle cx="300" cy="150" r="4" fill="#F5C518" />
        </svg>
      </div>

      <div className="form-card">
        <header className="form-header">
          <button
            type="button"
            className="header-back-button"
            aria-label="Go back"
            onClick={onBack}
          >
            <ArrowLeft size={20} />
          </button>

          <div className="header-logo-wrap">
            <StaffLogo alt="GreenHill Schools logo" className="header-logo" />
            <div className="header-logo-tag">ISMP</div>
          </div>

          {reporter && (
            <button
              type="button"
              className="header-avatar"
              onClick={onOpenProfile}
              title={reporter.name}
              aria-label={`Open ${reporter.name}'s profile`}
            >
              {reporter.avatar ? (
                <img
                  src={reporter.avatar}
                  alt=""
                  className="header-avatar__img"
                />
              ) : (
                <span className="header-avatar__initials" aria-hidden="true">
                  {getInitials(reporter.name)}
                </span>
              )}
              <span className="header-avatar-status" aria-hidden="true" />
            </button>
          )}
        </header>

        <div className="form-intro">
          <h1 className="form-title">{copy.heading}</h1>
          <p className="form-subtitle">{copy.subtitle}</p>
          <div className="form-department">
            <span className="form-department__label">Category</span>
            <span className="form-department__value">
              {department?.name ?? "Loading…"}
            </span>
          </div>
        </div>

        {allFilled ? (
          <div className="pr-pbar pr-pbar-done">
            <p
              className={
                calmMotion ? "staff-complete is-still" : "staff-complete"
              }
              role="status"
              data-testid="completed-pill"
            >
              <Check size={16} aria-hidden="true" />
              Completed
            </p>
          </div>
        ) : (
          <ProgressBar part={part} filled={filledCount} />
        )}

        {/* Read out when the form walks to the other part on its own. */}
        <p className="sr-only" aria-live="polite" data-testid="part-announcement">
          {partNotice}
        </p>

        {part === 2 && partOneRecap && (
          <p className="part-one-summary" data-testid="part-one-summary">
            <strong>Part 1:</strong> {partOneRecap}
          </p>
        )}

        <form onSubmit={handleSubmit} className="incident-form" noValidate>
          {submitError && (
            <p className="error-message" role="alert">
              {submitError}
            </p>
          )}

          {part === 1 && (
            <>
              {/* Title */}
              <div className="form-group">
                <label htmlFor="title" className="form-label">
                  {copy.titleLabel} <span className="required-asterisk">*</span>
                </label>
                <div className="input-wrapper">
                  <span className="input-icon">
                    <FileText size={18} />
                  </span>
                  <input
                    id="title"
                    name="title"
                    type="text"
                    value={formData.title}
                    onChange={handleChange}
                    placeholder={titlePlaceholder}
                    className={`form-input ${errors.title ? "has-error" : ""}`}
                  />
                </div>
                {errors.title && <p className="error-message">{errors.title}</p>}
              </div>

              {/* Service (service mode only) */}
              {mode === "service" && (
                <div className="form-group">
                  <label htmlFor="category" className="form-label">
                    {copy.categoryLabel}{" "}
                    <span className="required-asterisk">*</span>
                  </label>
                  <div className="input-wrapper">
                    <span className="input-icon">
                      <Tags size={18} />
                    </span>
                    <select
                      id="category"
                      name="category"
                      value={formData.category}
                      onChange={handleChange}
                      disabled={optionsLoading}
                      className={`form-select ${errors.category ? "has-error" : ""}`}
                    >
                      <option value="">
                        {optionsLoading ? "Loading…" : copy.categoryPlaceholder}
                      </option>
                      {options.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <SelectChevron />
                  </div>
                  {errors.category && (
                    <p className="error-message">{errors.category}</p>
                  )}
                </div>
              )}

              {/*
                Subcategory (incident mode only). The department's subcategories are
                grouped under the category they belong to, so the parent category is
                clear without a separate field.
              */}
              {mode === "incident" && (
                <div className="form-group">
                  <label htmlFor="subcategory" className="form-label">
                    {copy.subcategoryLabel}{" "}
                    <span className="required-asterisk">*</span>
                  </label>
                  <div className="input-wrapper">
                    <span className="input-icon">
                      <Layers size={18} />
                    </span>
                    <select
                      id="subcategory"
                      name="subcategory"
                      value={formData.subcategory}
                      onChange={handleChange}
                      disabled={subcategoriesQuery.isLoading}
                      className={`form-select ${
                        errors.subcategory ? "has-error" : ""
                      }`}
                    >
                      <option value="">
                        {subcategoriesQuery.isLoading
                          ? "Loading…"
                          : copy.subcategoryPlaceholder}
                      </option>
                      {subcategoryGroups.map((group) => (
                        <optgroup key={group.label} label={group.label}>
                          {group.items.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                    <SelectChevron />
                  </div>
                  {errors.subcategory && (
                    <p className="error-message">{errors.subcategory}</p>
                  )}
                </div>
              )}

              {/* Campus */}
              <div className="form-group">
                <label htmlFor="campus" className="form-label">
                  Campus <span className="required-asterisk">*</span>
                </label>
                <div className="input-wrapper">
                  <span className="input-icon">
                    <Building2 size={18} />
                  </span>
                  <select
                    id="campus"
                    name="campus"
                    value={formData.campus}
                    onChange={handleChange}
                    disabled={campusesQuery.isLoading}
                    className={`form-select ${errors.campus ? "has-error" : ""}`}
                  >
                    <option value="">
                      {campusesQuery.isLoading
                        ? "Loading campuses…"
                        : "Select a campus"}
                    </option>
                    {campusOptions.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <SelectChevron />
                </div>
                {errors.campus && <p className="error-message">{errors.campus}</p>}
              </div>
            </>
          )}

          {part === 2 && (
            <>
              {mode === "service" && (
                <div className="form-group">
                  <label htmlFor="required_by" className="form-label">
                    Required by (optional)
                  </label>
                  <div className="input-wrapper">
                    <span className="input-icon">
                      <CalendarClock size={18} />
                    </span>
                    <input
                      id="required_by"
                      name="required_by"
                      type="datetime-local"
                      value={formData.required_by}
                      min={toLocalDateTimeValue(new Date())}
                      onChange={handleChange}
                      className={`form-input ${
                        errors.required_by ? "has-error" : ""
                      }`}
                    />
                  </div>
                  {errors.required_by && (
                    <p className="error-message">{errors.required_by}</p>
                  )}
                </div>
              )}

              {/* Location */}
              <div className="form-group">
                <label htmlFor="location" className="form-label">
                  Location <span className="required-asterisk">*</span>
                </label>
                <div className="input-wrapper">
                  <span className="input-icon">
                    <MapPin size={18} />
                  </span>
                  <input
                    id="location"
                    name="location"
                    type="text"
                    value={formData.location}
                    onChange={handleChange}
                    placeholder="e.g. Classroom 2A, Playground, Main Office..."
                    className={`form-input ${errors.location ? "has-error" : ""}`}
                  />
                </div>
                {errors.location && (
                  <p className="error-message">{errors.location}</p>
                )}
              </div>

              {/* Description */}
              <div className="form-group">
                <label htmlFor="description" className="form-label">
                  Description <span className="required-asterisk">*</span>
                </label>
                <div className="input-wrapper input-wrapper-textarea">
                  <span className="input-icon input-icon-top">
                    <FileText size={18} />
                  </span>
                  <textarea
                    id="description"
                    name="description"
                    value={formData.description}
                    onChange={handleChange}
                    maxLength={1000}
                    rows={4}
                    placeholder="Please describe what happened, including relevant details..."
                    className={`form-textarea ${
                      errors.description ? "has-error" : ""
                    }`}
                  />
                  <span className="char-counter">{charCount}/1000</span>
                </div>
                {errors.description && (
                  <p className="error-message">{errors.description}</p>
                )}
              </div>

              {/* File Upload */}
              <div className="form-group">
                <label className="form-label">Photos / Attachments</label>
                <div className="file-upload-box">
                  <input
                    type="file"
                    multiple
                    accept={attachmentRules.accept}
                    onChange={handleFileUpload}
                    className="file-upload-input"
                    data-testid="file-upload-input"
                  />
                  <div className="file-upload-icon-wrapper" data-testid="file-upload-icon">
                    <Camera size={24} aria-hidden="true" />
                  </div>
                  <div className="file-upload-copy">
                    <p className="file-upload-title">
                      Tap to add photos or attachments
                    </p>
                    <p className="file-upload-subtitle">
                      Accepted files: {describeAcceptedTypes(attachmentRules)}. Up to{" "}
                      {attachmentRules.max_attachments} files,{" "}
                      {totalSizeMb(attachmentRules)} MB combined.
                    </p>
                    {attachmentError && (
                      <p className="error-message" role="alert">
                        {attachmentError}
                      </p>
                    )}
                    {formData.attachments.length > 0 && (
                      <p className="file-upload-success">
                        {formData.attachments.length} file(s) selected
                      </p>
                    )}
                  </div>
                </div>
                {formData.attachments.length > 0 && (
                  <ul className="file-upload-list" data-testid="file-upload-list">
                    {formData.attachments.map((file, index) => (
                      <li key={`${file.name}-${index}`} className="file-upload-item">
                        <span className="file-upload-item__name" title={file.name}>
                          {file.name}
                        </span>
                        <button
                          type="button"
                          className="file-upload-remove"
                          onClick={() => handleRemoveAttachment(index)}
                          aria-label={`Remove ${file.name}`}
                          title={`Remove ${file.name}`}
                        >
                          <X size={15} aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          )}

          {/* Submit: the staff arrows lead the way, so only part 2 sends. */}
          {(!usesArrows || part === 2) && (
            <div className="submit-container">
              <button
                type="submit"
                className="submit-button"
                disabled={submitting}
              >
                <span className="submit-label">
                  {part === 1
                    ? "Next"
                    : submitting
                      ? "Sending…"
                      : copy.submitLabel}
                </span>
                <span className="submit-icon" aria-hidden="true">
                  {part === 1 ? <ArrowRight size={18} /> : <Send size={18} />}
                </span>
              </button>
              {part === 2 && !usesArrows && (
                <button
                  type="button"
                  className="submit-back"
                  onClick={() => goToPart(1)}
                >
                  <ArrowLeft size={16} aria-hidden="true" />
                  Back
                </button>
              )}
            </div>
          )}

          {/* One step either way, in the bottom-right corner of the card. */}
          {usesArrows && (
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
          )}
        </form>
      </div>

      <Modal open={successOpen} onClose={closeSuccess} variant="center">
        <div className="form-success">
          <span className="form-success__icon" aria-hidden="true">
            <CheckCircle2 size={30} />
          </span>
          <h2 className="form-success__title">{copy.successTitle}</h2>
          {createdTicket && (
            <p className="form-success__ticket">
              Ticket number <strong>{createdTicket}</strong>
            </p>
          )}
          <p className="form-success__text">{copy.successBody}</p>
          <p className="form-success__note">
            Keep your ticket number safe — you can track this ticket any time
            from the home page.
          </p>
          <div className="form-success__actions">
            <button type="button" className="btn btn-ghost" onClick={closeSuccess}>
              Close
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={finishAndClose}
            >
              Done
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default ReportForm;
