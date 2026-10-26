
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
  CheckCircle2,
  ChevronDown,
  FileText,
  Layers,
  MapPin,
  Send,
  X,
} from "lucide-react";
import type {
  IncidentFormData,
  IncidentFormErrors,
  IncidentFormStep,
} from "./types";
import type { Department } from "../../data/departments";
import { DEPARTMENTS } from "../../data/departments";
import type { Ticket } from "../../context/AppDataContext";
import { getInitials } from "../../context/UserContext";
import { Modal } from "../../components/Modal";
import finalLogo from "../../assets/finalloggo.jpeg";

export type FormMode = "incident" | "service";

interface IncidentReportFormProps {
  /** "incident" (default) or "service". */
  mode?: FormMode;
  /** Department whose categories populate the dropdown. Defaults to ICT. */
  department?: Department;
  /** Called with the validated form data. Return the created ticket (optional). */
  onSubmit?: (data: IncidentFormData) => Ticket | void;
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

const DEFAULT_DEPARTMENT_ID = "ict";

const INITIAL_DATA: IncidentFormData = {
  title: "",
  subcategory: "",
  campus: "GreenHill Main Campus",
  location: "",
  description: "",
  attachments: [],
};

/** Questions asked one at a time, in this order. */
const STEPS: IncidentFormStep[] = [
  "title",
  "subcategory",
  "location",
  "description",
  "attachments",
];

/** Steps whose answer is required before the form can move on. */
type RequiredStep = Exclude<IncidentFormStep, "attachments">;

const REQUIRED_STEPS: RequiredStep[] = [
  "title",
  "subcategory",
  "location",
  "description",
];

interface FormCopy {
  heading: string;
  subtitle: string;
  titleLabel: string;
  titlePlaceholder: string;
  submitLabel: string;
  successTitle: string;
  successBody: string;
  titleError: string;
  reviewHeading: string;
  reviewLabel: string;
}

const COPY: Record<FormMode, FormCopy> = {
  incident: {
    heading: "Report Incident",
    subtitle:
      "Let us know what happened. Please provide as much detail as possible.",
    titleLabel: "Incident Type ",
    titlePlaceholder:
      "e.g. Classroom Technical Failure, Campus Outage, Individual Hardware Issue, etc.",
    submitLabel: "Submit Incident",
    successTitle: "Incident Submitted Successfully",
    successBody:
      "Your incident has been logged and routed to the right department.",
    titleError: "Incident title is required",
    reviewHeading: "Review your incident",
    reviewLabel: "Review Incident",
  },
  service: {
    heading: "Request Service",
    subtitle:
      "Tell us what you need and we will schedule it with the department.",
    titleLabel: "Service Type or Title",
    titlePlaceholder: "e.g. Extra chairs for assembly, new ID badge...",
    submitLabel: "Submit Request",
    successTitle: "Request Received!",
    successBody:
      "Your request has been received and will be handled shortly.",
    titleError: "Request title is required",
    reviewHeading: "Review your request",
    reviewLabel: "Review Request",
  },
};

export const IncidentReportForm: React.FC<IncidentReportFormProps> = ({
  mode = "incident",
  department,
  onSubmit,
  onFinish,
  onBack,
  reporter,
  onOpenProfile,
}) => {
  const copy = COPY[mode];
  const activeDepartment =
    department ??
    (DEPARTMENTS.find(
      (item) => item.id === DEFAULT_DEPARTMENT_ID
    ) as Department);

  const options = useMemo(
    () =>
      mode === "service"
        ? activeDepartment.serviceTypes
        : activeDepartment.incidentTypes,
    [mode, activeDepartment]
  );

  const [formData, setFormData] = useState<IncidentFormData>(INITIAL_DATA);
  const [errors, setErrors] = useState<IncidentFormErrors>({});
  const [createdTicket, setCreatedTicket] = useState<Ticket | null>(null);
  const [successOpen, setSuccessOpen] = useState(false);
  /** Index of the question being asked; `STEPS.length` means the review screen. */
  const [stepIndex, setStepIndex] = useState(0);

  const isReview = stepIndex >= STEPS.length;
  const currentStep: IncidentFormStep | null = isReview
    ? null
    : STEPS[stepIndex];

  // Question 1 starts at 0% and the review screen at 100%.
  const progress = Math.round(
    ((isReview ? STEPS.length : stepIndex) / STEPS.length) * 100
  );

  /** Validation message for one question, or undefined when it is answered. */
  const errorForStep = (step: RequiredStep): string | undefined => {
    switch (step) {
      case "title":
        return formData.title.trim() ? undefined : copy.titleError;
      case "subcategory":
        return formData.subcategory ? undefined : "Please select a subcategory";
      case "location":
        return formData.location.trim() ? undefined : "Location is required";
      case "description":
        return formData.description.trim()
          ? undefined
          : "Description is required";
      default:
        return undefined;
    }
  };

  const clearStepError = (step: RequiredStep) => {
    setErrors((prev) => {
      const next = { ...prev };
      delete next[step];
      return next;
    });
  };

  const showStepError = (step: RequiredStep, message: string) => {
    setErrors((prev) => ({ ...prev, [step]: message }));
  };

  const handleChange = (
    e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));

    if (name !== "attachments" && errors[name as RequiredStep]) {
      clearStepError(name as RequiredStep);
    }

    // A dropdown answer is complete the moment an option is chosen, so the
    // next question is shown straight away.
    if (name === "subcategory" && value) {
      setStepIndex((prev) => Math.min(prev + 1, STEPS.length));
    }
  };

  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files ?? []);
    if (selected.length > 0) {
      setFormData((prev) => ({
        ...prev,
        attachments: [...prev.attachments, ...selected],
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
  };

  /** Shows the next question, but only when the current answer is valid. */
  const goToNextStep = () => {
    if (!currentStep) return;

    if (currentStep !== "attachments") {
      const message = errorForStep(currentStep);
      if (message) {
        showStepError(currentStep, message);
        return;
      }
      clearStepError(currentStep);
    }

    setStepIndex((prev) => Math.min(prev + 1, STEPS.length));
  };

  const goToPreviousStep = () => {
    setStepIndex((prev) => Math.max(prev - 1, 0));
  };

  /** Enter completes a single-line question. */
  const handleEnterToContinue = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key !== "Enter") return;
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
    const next: IncidentFormErrors = {};
    if (!formData.title.trim()) next.title = copy.titleError;
    if (!formData.subcategory) next.subcategory = "Please select a subcategory";
    if (!formData.location.trim()) next.location = "Location is required";
    if (!formData.description.trim())
      next.description = "Description is required";

    setErrors(next);

    // Send the user back to the first unanswered question.
    const firstInvalid = REQUIRED_STEPS.findIndex((step) => next[step]);
    if (firstInvalid >= 0) {
      setStepIndex(STEPS.indexOf(REQUIRED_STEPS[firstInvalid]));
    }

    return Object.keys(next).length === 0;
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    const result = onSubmit?.(formData);
    setCreatedTicket(result ?? null);
    setSuccessOpen(true);
  };

  const resetForm = () => {
    setFormData(INITIAL_DATA);
    setErrors({});
    setStepIndex(0);
  };

  const closeSuccess = () => {
    setSuccessOpen(false);
    setCreatedTicket(null);
    resetForm();
  };

  const finishAndClose = () => {
    closeSuccess();
    onFinish?.();
  };

  const selectedOptionLabel =
    options.find((option) => option.value === formData.subcategory)?.label ??
    formData.subcategory;

  const reviewRows: {
    step: IncidentFormStep;
    label: string;
    value: string;
  }[] = [
    { step: "title", label: copy.titleLabel.trim(), value: formData.title },
    { step: "subcategory", label: "Subcategory", value: selectedOptionLabel },
    { step: "location", label: "Location", value: formData.location },
    { step: "description", label: "Description", value: formData.description },
  ];

  // Questions that cannot advance on their own (typing only) offer a button so
  // they also work on touch devices.
  const showContinueButton =
    currentStep === "description" ||
    currentStep === "attachments" ||
    (currentStep === "subcategory" && Boolean(formData.subcategory));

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
            <img
              src={finalLogo}
              alt="GreenHill Schools logo"
              className="header-logo"
            />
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
            <span className="form-department__label">Department</span>
            <span className="form-department__value">
              {activeDepartment.name}
            </span>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="incident-form" noValidate>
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
                : `Question ${stepIndex + 1} of ${STEPS.length}`}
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
                    placeholder={copy.titlePlaceholder}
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

            {currentStep === "subcategory" && (
              <div className="form-group">
                <label htmlFor="subcategory" className="form-label">
                  Subcategory <span className="required-asterisk">*</span>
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
                    onKeyDown={handleEnterToContinue}
                    autoFocus
                    className={`form-select ${
                      errors.subcategory ? "has-error" : ""
                    }`}
                  >
                    <option value="">
                      Select a {mode === "service" ? "service type" : "subcategory"}
                    </option>
                    {options.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <span
                    className="input-chevron"
                    data-testid="subcategory-chevron"
                  >
                    <ChevronDown size={18} />
                  </span>
                </div>
                {errors.subcategory && (
                  <p className="error-message">{errors.subcategory}</p>
                )}
                <p className="wizard-hint">
                  Choosing a subcategory moves you to the next question.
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
                    Campus
                  </label>
                  <div className="input-wrapper">
                    <span className="input-icon">
                      <Building2 size={18} />
                    </span>
                    <input
                      id="campus"
                      name="campus"
                      type="text"
                      value={formData.campus}
                      disabled
                      className="form-input campus-input"
                    />
                    <span className="campus-badge">Auto-selected</span>
                  </div>
                </div>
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
                  <span className="char-counter">
                    {formData.description.length}/1000
                  </span>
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
                    You can add multiple files (photos, documents, etc.)
                  </p>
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
                    <div className="review-row" key={row.step}>
                      <dt className="review-row__label">{row.label}</dt>
                      <dd className="review-row__value">
                        <span className="review-row__text">{row.value}</span>
                        <button
                          type="button"
                          className="review-row__edit"
                          onClick={() => setStepIndex(STEPS.indexOf(row.step))}
                          aria-label={`Edit ${row.label.toLowerCase()}`}
                        >
                          Edit
                        </button>
                      </dd>
                    </div>
                  ))}

                  <div className="review-row">
                    <dt className="review-row__label">Campus</dt>
                    <dd className="review-row__value">
                      <span className="review-row__text">{formData.campus}</span>
                    </dd>
                  </div>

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
              <button type="submit" className="submit-button">
                <Send size={18} />
                {copy.submitLabel}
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
              Ticket number <strong>{createdTicket.id}</strong>
            </p>
          )}
          <p className="form-success__text">{copy.successBody}</p>
          <p className="form-success__note">
            A notification has been added to your Notifications page. You can
            track this ticket any time from the home page.
          </p>
          <div className="form-success__actions">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={closeSuccess}
            >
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