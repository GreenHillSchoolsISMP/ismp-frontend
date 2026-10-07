
import "./IncidentReportForm.css";
import React, { useState, ChangeEvent, FormEvent } from "react";
import {
  FileText,
  Layers,
  Building2,
  MapPin,
  Camera,
  Send,
  ChevronDown,
  ArrowLeft,
  UserRound,
} from "lucide-react";
import type { IncidentFormData, IncidentFormErrors } from "./types";
import finalLogo from "../../assets/finalloggo.jpeg";

interface IncidentReportFormProps {
  onSubmit?: (data: IncidentFormData) => void;
}

const INITIAL_DATA: IncidentFormData = {
  title: "",
  subcategory: "",
  campus: "GreenHill Main Campus",
  location: "",
  description: "",
  attachments: [],
};

const SUBCATEGORY_OPTIONS = [
  { value: "hardware", label: "Hardware" },
  { value: "software", label: "Software" },
  { value: "network", label: "Network" },
  { value: "power", label: "Power" },
  { value: "classroom-tech", label: "Classroom Tech / A/V" },
  { value: "email-account", label: "Email / Account Access" },
  { value: "printer-copier", label: "Printer / Copier" },
  { value: "internet", label: "Internet Connectivity" },
  { value: "wifi", label: "Wi-Fi" },
  { value: "phone-comms", label: "Phone / Communication" },
  { value: "other-ict", label: "Other (ICT)" },
] as const;

export const IncidentReportForm: React.FC<IncidentReportFormProps> = ({
  onSubmit,
}) => {
  const [formData, setFormData] = useState<IncidentFormData>(INITIAL_DATA);
  const [errors, setErrors] = useState<IncidentFormErrors>({});
  const [charCount, setCharCount] = useState(0);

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
    if (e.target.files) {
      setFormData((prev) => ({
        ...prev,
        attachments: [...prev.attachments, ...Array.from(e.target.files!)],
      }));
    }
  };

  const validate = (): boolean => {
    const next: IncidentFormErrors = {};
    if (!formData.title.trim()) next.title = "Incident title is required";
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
    onSubmit?.(formData);
  };

  return (
    <div className="form-page">
      <div className="form-card">
        <header className="form-header">
          <button
            type="button"
            className="header-back-button"
            aria-label="Go back"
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

          <div className="header-avatar">
            <UserRound size={22} aria-hidden="true" />
            <span className="header-avatar-status" aria-hidden="true" />
          </div>
        </header>

        <div className="form-intro">
          <h1 className="form-title">Report Incident</h1>
          <p className="form-subtitle">
            Let us know what happened. Please provide as much detail as
            possible.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="incident-form" noValidate>
          {/* Incident Type */}
          <div className="form-group">
            <label htmlFor="title" className="form-label">
              Incident Type or Title{" "}
              <span className="required-asterisk">*</span>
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
                placeholder="e.g. Bullying incident, Facility issue, Medical concern..."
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
                <option value="">Select a subcategory</option>
                {SUBCATEGORY_OPTIONS.map((opt) => (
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
          </div>

          {/* Submit */}
          <div className="submit-container">
            <button type="submit" className="submit-button">
              <Send size={18} />
              Submit Incident
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};