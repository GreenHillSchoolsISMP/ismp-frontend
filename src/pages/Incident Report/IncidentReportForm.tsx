
import "./IncidentReportForm.css";
import React, { ChangeEvent, FormEvent, useMemo, useState } from "react";
import {
  ArrowLeft,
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
import type { IncidentFormData, IncidentFormErrors } from "./types";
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

interface FormCopy {
  heading: string;
  subtitle: string;
  titleLabel: string;
  titlePlaceholder: string;
  submitLabel: string;
  successTitle: string;
  successBody: string;
  titleError: string;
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
  const [charCount, setCharCount] = useState(0);
  const [createdTicket, setCreatedTicket] = useState<Ticket | null>(null);
  const [successOpen, setSuccessOpen] = useState(false);

  const handleChange = (
    e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));

    if (errors[name as keyof IncidentFormErrors]) {
      setErrors((prev) => ({ ...prev, [name]: undefined }));
    }

    if (name === "description") {
      setCharCount(value.length);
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

  const validate = (): boolean => {
    const next: IncidentFormErrors = {};
    if (!formData.title.trim()) next.title = copy.titleError;
    if (!formData.subcategory) next.subcategory = "Please select a subcategory";
    if (!formData.location.trim()) next.location = "Location is required";
    if (!formData.description.trim())
      next.description = "Description is required";

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    const result = onSubmit?.(formData);
    setCreatedTicket(result ?? null);
    setSuccessOpen(true);
  };

  const closeSuccess = () => {
    setSuccessOpen(false);
    setCreatedTicket(null);
    setFormData(INITIAL_DATA);
    setCharCount(0);
    setErrors({});
  };

  const finishAndClose = () => {
    closeSuccess();
    onFinish?.();
  };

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
          {/* Incident Type */}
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
                placeholder={copy.titlePlaceholder}
                className={`form-input ${errors.title ? "has-error" : ""}`}
              />
            </div>
            {errors.title && <p className="error-message">{errors.title}</p>}
          </div>

          {/* Subcategory */}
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
          </div>

          {/* Campus */}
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
              <ul className="file-upload-list" data-testid="file-upload-list">
                {formData.attachments.map((file, index) => (
                  <li
                    key={`${file.name}-${index}`}
                    className="file-upload-item"
                  >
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

          {/* Submit */}
          <div className="submit-container">
            <button type="submit" className="submit-button">
              <Send size={18} />
              {copy.submitLabel}
            </button>
          </div>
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