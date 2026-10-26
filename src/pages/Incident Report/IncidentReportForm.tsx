import "./IncidentReportForm.css";
import React, {
  ChangeEvent,
  FormEvent,
  KeyboardEvent,
  useMemo,
  useState,
} from "react";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Camera,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  FileText,
  Layers,
  MapPin,
  Send,
  Tags,
  X,
} from "lucide-react";
import type {
  IncidentFormData,
  IncidentFormErrors,
  IncidentFormStep,
} from "./types";
import type { Department, Option } from "../../data/departments";
import {
  useCampuses,
  useDepartmentSubcategories,
  useServices,
} from "../../hooks/useCatalogue";
import { useAttachmentRules } from "../../hooks/useAttachmentRules";
import {
  checkNewAttachments,
  describeAcceptedTypes,
  totalSizeMb,
} from "../../utils/attachmentRules";
import { toApiError } from "../../api/client";
import { getInitials } from "../../context/UserContext";
import { Modal } from "../../components/Modal";
import { StaffLogo } from "../../components/StaffLogo";

export type FormMode = "incident" | "service";

interface IncidentReportFormProps {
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

/**
 * Questions asked one at a time, in this order. Incident mode picks a
 * subcategory, service mode picks a service, and everything else is shared.
 */
const INCIDENT_STEPS: IncidentFormStep[] = [
  "title",
  "subcategory",
  "location",
  "description",
  "attachments",
];

const SERVICE_STEPS: IncidentFormStep[] = [
  "title",
  "category",
  "location",
  "description",
  "attachments",
];

/**
 * The error fields each question owns. The location question also carries the
 * campus and the optional required-by date, so it answers for all three.
 */
const STEP_ERROR_FIELDS: Record<
  IncidentFormStep,
  (keyof IncidentFormErrors)[]
> = {
  title: ["title"],
  category: ["category"],
  subcategory: ["subcategory"],
  location: ["campus", "location", "required_by"],
  description: ["description"],
  // Attachments are optional, so this question never blocks the user.
  attachments: [],
};

/** One line of the review screen. */
interface ReviewRow {
  step: IncidentFormStep;
  label: string;
  value: string;
}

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
  reviewHeading: string;
  reviewLabel: string;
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
    reviewHeading: "Review your incident",
    reviewLabel: "Review Incident",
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
    reviewHeading: "Review your request",
    reviewLabel: "Review Request",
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

/** Service examples offered for the selected category (service mode). */
const SERVICE_TITLE_PLACEHOLDERS: { pattern: RegExp; text: string }[] = [
  {
    pattern: /ict|information|technology/i,
    text: "e.g. New staff hardware provisioning, Software license / installation request, Shared folder / system access permission, Classroom A/V setup for an upcoming event",
  },
  {
    pattern: /facilit/i,
    text: "e.g. Event furniture arrangement (hall setup, extra chairs), Office or classroom painting / refurbishment, Room signage / notice board installation, Additional office furniture allocation",
  },
  {
    pattern: /security/i,
    text: "e.g. Access management: Visitor clearance pass, contractor badge provisioning, parking decal issuance; Event security detail reservation (date, location, amount of security); Extended campus access outside normal hours",
  },
  {
    pattern: /transport/i,
    text: "e.g. School bus booking for field trip or sport fixture, Special staff transit/transfer, Route adjustment for temporary student pickup",
  },
  {
    pattern: /student/i,
    text: "e.g. New student locker allocation, Student ID card replacement, Hostel / room swap request",
  },
  {
    pattern: /admin/i,
    text: "e.g. Business card / ID printing, Stationery and printer paper bulk order, Executive boardroom reservation & catering setup",
  },
  {
    pattern: /\bhr\b|human resources?/i,
    text: "e.g. Employment / salary confirmation letter, Leave application adjustments, Medical insurance dependant addition",
  },
  {
    pattern: /marketing|communication|strateg/i,
    text: "e.g. Graphic design for school events (posters, banners), Campus photographer / videographer booking",
  },
  {
    pattern: /pastoral|boarding/i,
    text: "e.g. Boarding room swap request, Boarder weekend leave / exeat pass authorisation, Special dietary notice to boarding kitchen",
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

export const IncidentReportForm: React.FC<IncidentReportFormProps> = ({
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

  /** The questions for this mode, in the order they are asked. */
  const steps = mode === "service" ? SERVICE_STEPS : INCIDENT_STEPS;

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
  /** Index of the question being asked; `steps.length` means the review screen. */
  const [stepIndex, setStepIndex] = useState(0);

  const isReview = stepIndex >= steps.length;
  const currentStep: IncidentFormStep | null = isReview
    ? null
    : steps[stepIndex];

  // Question 1 starts at 0% and the review screen at 100%.
  const progress = Math.round(
    ((isReview ? steps.length : stepIndex) / steps.length) * 100
  );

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

  const subcategoryOptions: Option[] = useMemo(
    () => subcategoryGroups.flatMap((group) => group.items),
    [subcategoryGroups]
  );

  // Both modes suggest examples that belong to the selected category; the
  // generic prompt is only a fallback for an unknown department.
  const departmentName = department?.shortName || department?.name || "";
  const categoryPlaceholders =
    mode === "incident"
      ? INCIDENT_TITLE_PLACEHOLDERS
      : SERVICE_TITLE_PLACEHOLDERS;
  const titlePlaceholder =
    categoryPlaceholders.find(({ pattern }) =>
      pattern.test(departmentName)
    )?.text ??
    (mode === "incident"
      ? "Please describe what happened, including relevant details..."
      : copy.titlePlaceholder);

  const campusOptions = campusesQuery.options;

  /* ---------------------------------------------------------- wizard answers */
  const selectedOptionLabel =
    (mode === "service"
      ? options.find((option) => option.value === formData.category)
      : subcategoryOptions.find((option) => option.value === formData.subcategory)
    )?.label ?? (mode === "service" ? formData.category : formData.subcategory);

  const campusLabel =
    campusOptions.find((option) => option.value === formData.campus)?.label ??
    formData.campus;

  const reviewRows: ReviewRow[] = [
    { step: "title", label: copy.titleLabel, value: formData.title },
    {
      step: mode === "service" ? "category" : "subcategory",
      label: mode === "service" ? copy.categoryLabel : copy.subcategoryLabel,
      value: selectedOptionLabel,
    },
    { step: "location", label: "Location", value: formData.location },
    { step: "location", label: "Campus", value: campusLabel },
  ];

  if (formData.required_by) {
    reviewRows.push({
      step: "location",
      label: "Required by",
      value: formData.required_by.replace("T", " "),
    });
  }

  reviewRows.push({
    step: "description",
    label: "Description",
    value: formData.description,
  });

  // Questions that cannot advance on their own (typing only, or a dropdown the
  // user came back to) offer a button so they also work on touch devices.
  const showContinueButton =
    currentStep === "location" ||
    currentStep === "description" ||
    currentStep === "attachments" ||
    (currentStep === "category" && Boolean(formData.category)) ||
    (currentStep === "subcategory" && Boolean(formData.subcategory));

  /* ----------------------------------------------------------- event handlers */
  /** The errors belonging to one question, ready to merge into `errors`. */
  const errorsForStep = (step: IncidentFormStep): IncidentFormErrors => {
    const next: IncidentFormErrors = {};

    switch (step) {
      case "title":
        if (!formData.title.trim()) next.title = copy.titleError;
        break;
      case "category":
        if (!formData.category) next.category = copy.categoryError;
        break;
      case "subcategory":
        if (!formData.subcategory) next.subcategory = copy.subcategoryError;
        break;
      case "location":
        if (!formData.campus) next.campus = "Please select a campus";
        if (!formData.location.trim()) next.location = "Location is required";
        if (
          mode === "service" &&
          formData.required_by &&
          new Date(formData.required_by).getTime() < Date.now()
        ) {
          next.required_by = "Required-by date and time cannot be in the past";
        }
        break;
      case "description":
        if (!formData.description.trim())
          next.description = "Description is required";
        break;
      default:
        break;
    }

    return next;
  };

  const clearStepErrors = (step: IncidentFormStep) => {
    setErrors((prev) => {
      const next = { ...prev };
      for (const field of STEP_ERROR_FIELDS[step]) delete next[field];
      return next;
    });
  };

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

    // A dropdown answer is complete the moment an option is chosen, so the
    // next question is shown straight away.
    if ((name === "subcategory" || name === "category") && value) {
      setStepIndex((prev) => Math.min(prev + 1, steps.length));
    }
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

  /** Shows the next question, but only when the current answer is valid. */
  const goToNextStep = () => {
    if (!currentStep) return;

    const stepErrors = errorsForStep(currentStep);
    if (Object.keys(stepErrors).length > 0) {
      setErrors((prev) => ({ ...prev, ...stepErrors }));
      return;
    }

    clearStepErrors(currentStep);
    setStepIndex((prev) => Math.min(prev + 1, steps.length));
  };

  const goToPreviousStep = () => {
    setStepIndex((prev) => Math.max(prev - 1, 0));
  };

  /** Enter completes the question being shown. */
  const handleEnterToContinue = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key !== "Enter") return;
    // The form must not be submitted from the middle of the questions.
    e.preventDefault();
    goToNextStep();
  };

  /** The description allows line breaks, so it is completed with Ctrl/Cmd+Enter. */
  const handleDescriptionKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      goToNextStep();
    }
  };

  const validate = (): boolean => {
    const next = steps.reduce<IncidentFormErrors>(
      (acc, step) => ({ ...acc, ...errorsForStep(step) }),
      {}
    );

    setErrors(next);

    // Send the user back to the first question that still needs an answer.
    const firstInvalid = steps.findIndex((step) =>
      STEP_ERROR_FIELDS[step].some((field) => next[field])
    );
    if (firstInvalid >= 0) setStepIndex(firstInvalid);

    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    if (!validate()) return;

    setSubmitting(true);
    try {
      const result = await onSubmit?.(formData);
      setCreatedTicket(typeof result === "string" ? result : null);
      setSuccessOpen(true);
      setFormData(INITIAL_DATA);
      setCharCount(0);
      setErrors({});
      setAttachmentError(null);
      setStepIndex(0);
    } catch (error) {
      const apiError = toApiError(error);
      const attachmentMessages = apiError.fields?.attachments;

      if (Array.isArray(attachmentMessages) && attachmentMessages.length > 0) {
        // Show the server's reason beside the upload box, where the user can
        // act on it, and point to it from the top of the form.
        setAttachmentError(attachmentMessages.join(" "));
        setSubmitError(
          "Your attachments could not be accepted. See the message under Photos / Attachments."
        );
        // The message lives on the attachments question, so return the user to
        // it instead of leaving them on the review screen.
        setStepIndex(steps.indexOf("attachments"));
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

  /* ------------------------------------------------------------------ render */
  return (
    <div className="form-page">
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

        <form onSubmit={handleSubmit} className="incident-form" noValidate>
          {submitError && (
            <p className="error-message" role="alert">
              {submitError}
            </p>
          )}

          <div className="wizard-progress-block">
            <div
              className="wizard-progress"
              role="progressbar"
              aria-label="Form progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress}
            >
              <span
                className="wizard-progress__bar"
                style={{ width: `${progress}%` }}
              />
            </div>
            <p
              className="wizard-counter"
              data-testid="wizard-counter"
              aria-live="polite"
            >
              {isReview
                ? copy.reviewLabel
                : `Question ${stepIndex + 1} of ${steps.length}`}
            </p>
          </div>

          <div
            className={`wizard-step ${isReview ? "wizard-step--review" : ""}`}
            data-testid="wizard-step"
          >
            {currentStep === "title" && (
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
                    onKeyDown={handleEnterToContinue}
                    enterKeyHint="next"
                    autoFocus
                    placeholder={titlePlaceholder}
                    className={`form-input ${errors.title ? "has-error" : ""}`}
                  />
                </div>
                {errors.title && (
                  <p className="error-message">{errors.title}</p>
                )}
                <p className="wizard-hint">
                  Press Enter to continue once your title is ready.
                </p>
              </div>
            )}

            {/* Service mode: the service dropdown. */}
            {currentStep === "category" && (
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
                    onKeyDown={handleEnterToContinue}
                    autoFocus
                    className={`form-select ${
                      errors.category ? "has-error" : ""
                    }`}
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
                <p className="wizard-hint">
                  Choosing an option moves you to the next question.
                </p>
              </div>
            )}

            {/*
              Incident mode: the department's subcategories are grouped under
              the category they belong to, so the parent category is clear
              without a separate field.
            */}
            {currentStep === "subcategory" && (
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
                    onKeyDown={handleEnterToContinue}
                    autoFocus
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
                <p className="wizard-hint">
                  Choosing an option moves you to the next question.
                </p>
              </div>
            )}

            {currentStep === "location" && (
              <>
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
                      onKeyDown={handleEnterToContinue}
                      enterKeyHint="next"
                      autoFocus
                      placeholder="e.g. Classroom 2A, Playground, Main Office..."
                      className={`form-input ${
                        errors.location ? "has-error" : ""
                      }`}
                    />
                  </div>
                  {errors.location && (
                    <p className="error-message">{errors.location}</p>
                  )}
                  <p className="wizard-hint">
                    Press Enter to continue once the location is filled in.
                  </p>
                </div>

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
                      className={`form-select ${
                        errors.campus ? "has-error" : ""
                      }`}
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
                  {errors.campus && (
                    <p className="error-message">{errors.campus}</p>
                  )}
                </div>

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
              </>
            )}

            {currentStep === "description" && (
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
                    onKeyDown={handleDescriptionKeyDown}
                    maxLength={1000}
                    rows={4}
                    autoFocus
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
                <p className="wizard-hint">
                  Press Ctrl + Enter (or Continue) to move on when you are done.
                </p>
              </div>
            )}

            {currentStep === "attachments" && (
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
                  <div
                    className="file-upload-icon-wrapper"
                    data-testid="file-upload-icon"
                  >
                    <Camera size={22} />
                  </div>
                  <p className="file-upload-title">
                    Tap to add photos or attachments
                  </p>
                  <p className="file-upload-subtitle">
                    Accepted files: {describeAcceptedTypes(attachmentRules)}. Up
                    to {attachmentRules.max_attachments} files,{" "}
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
                {formData.attachments.length > 0 && (
                  <ul
                    className="file-upload-list"
                    data-testid="file-upload-list"
                  >
                    {formData.attachments.map((file, index) => (
                      <li
                        key={`${file.name}-${index}`}
                        className="file-upload-item"
                      >
                        <span
                          className="file-upload-item__name"
                          title={file.name}
                        >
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
                <p className="wizard-hint">
                  Attachments are optional. Continue when you are ready to
                  review.
                </p>
              </div>
            )}

            {isReview && (
              <div className="review-panel" data-testid="review-panel">
                <h2 className="review-title">{copy.reviewHeading}</h2>
                <p className="review-subtitle">
                  Check your answers, then submit. Use Edit to change anything.
                </p>

                <dl className="review-list">
                  {reviewRows.map((row) => (
                    <div
                      className="review-row"
                      key={`${row.step}-${row.label}`}
                    >
                      <dt className="review-row__label">{row.label}</dt>
                      <dd className="review-row__value">
                        <span className="review-row__text">{row.value}</span>
                        <button
                          type="button"
                          className="review-row__edit"
                          onClick={() => setStepIndex(steps.indexOf(row.step))}
                          aria-label={`Edit ${row.label.toLowerCase()}`}
                        >
                          Edit
                        </button>
                      </dd>
                    </div>
                  ))}

                  <div className="review-row">
                    <dt className="review-row__label">Attachments</dt>
                    <dd className="review-row__value">
                      {formData.attachments.length > 0 ? (
                        <ul className="review-attachments">
                          {formData.attachments.map((file, index) => (
                            <li key={`${file.name}-${index}`}>{file.name}</li>
                          ))}
                        </ul>
                      ) : (
                        <span className="review-row__text review-row__text--muted">
                          No files attached
                        </span>
                      )}
                      <button
                        type="button"
                        className="review-row__edit"
                        onClick={() => setStepIndex(steps.indexOf("attachments"))}
                        aria-label="Edit attachments"
                      >
                        Edit
                      </button>
                    </dd>
                  </div>
                </dl>
              </div>
            )}
          </div>

          <div className="wizard-nav">
            {stepIndex > 0 && (
              <button
                type="button"
                className="wizard-back"
                data-testid="wizard-back"
                onClick={goToPreviousStep}
              >
                <ArrowLeft size={16} aria-hidden="true" />
                Back
              </button>
            )}

            {showContinueButton && !isReview && (
              <button
                type="button"
                className="wizard-continue"
                onClick={goToNextStep}
              >
                {currentStep === "attachments" ? "Review" : "Continue"}
                <ArrowRight size={16} aria-hidden="true" />
              </button>
            )}
          </div>

          {isReview && (
            <div className="submit-container">
              <button
                type="submit"
                className="submit-button"
                disabled={submitting}
              >
                <Send size={18} />
                {submitting ? "Sending…" : copy.submitLabel}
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

export default IncidentReportForm;
