import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Edit3,
  FileCheck2,
  FileText,
  Hash,
  Info,
  Key,
  Layers,
  MapPin,
  Paperclip,
  Send,
  ShieldCheck,
  Trash2,
  UploadCloud,
  Wrench,
} from 'lucide-react';
import type {
  AttachedFile,
  ServiceFormData,
  ServiceFormErrors,
  ServiceRequestFormProps,
  ServiceUrgency,
} from './types';
import { getServiceRequirements } from './serviceRequirements';
import { submitServiceRequest } from '../../api/client';
import { useTickets } from '../../context/AppDataContext';
import { useUser, CAMPUS_OPTIONS } from '../../context/UserContext';
import './ServiceRequestForm.css';

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_EXTENSIONS = ['pdf', 'png', 'jpg', 'jpeg', 'docx', 'xlsx', 'csv'];

const URGENCY_OPTIONS: Array<{
  value: ServiceUrgency;
  title: string;
  desc: string;
  sla: string;
  dotClass: string;
}> = [
  {
    value: 'Low',
    title: 'Routine',
    desc: 'Standard non-urgent task or planned advance request.',
    sla: '3–5 working days',
    dotClass: 'dot-low',
  },
  {
    value: 'Medium',
    title: 'Standard',
    desc: 'Normal workflow need required in standard schedule.',
    sla: '2–3 working days',
    dotClass: 'dot-medium',
  },
  {
    value: 'High',
    title: 'Urgent',
    desc: 'Time-sensitive educational or operational activity.',
    sla: 'Within 24 hours',
    dotClass: 'dot-high',
  },
  {
    value: 'Critical',
    title: 'Critical',
    desc: 'High impact stoppage, major event blocker or safety risk.',
    sla: 'Immediate / Same day',
    dotClass: 'dot-critical',
  },
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getTodayIso(): string {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export const ServiceRequestForm: React.FC<ServiceRequestFormProps> = ({
  department,
  preselectedService,
  onSubmit,
  onBack,
  onFinish,
}) => {
  const navigate = useNavigate();
  const { profile } = useUser();
  const { createTicket } = useTickets();

  // Multi-step flow: 'fill' -> 'review' -> 'submitted'
  const [currentStep, setCurrentStep] = useState<'fill' | 'review' | 'submitted'>('fill');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [apiErrorMessage, setApiErrorMessage] = useState<string | null>(null);
  const [submittedTicketNumber, setSubmittedTicketNumber] = useState<string>('');

  // Initial service type from options
  const defaultServiceType = useMemo(() => {
    if (preselectedService) return preselectedService;
    if (department?.serviceTypes && department.serviceTypes.length > 0) {
      return department.serviceTypes[0].value;
    }
    return 'device-loan';
  }, [department, preselectedService]);

  // Form State
  const [formData, setFormData] = useState<ServiceFormData>({
    departmentId: department?.id || 'ict',
    serviceType: defaultServiceType,
    title: '',
    description: '',
    urgency: 'Medium',
    justification: '',
    campus: profile.campus || CAMPUS_OPTIONS[0],
    location: '',
    quantity: 1,
    requestedDate: getTodayIso(),
    accessRequirements: '',
    specifications: '',
    attachments: [],
  });

  const [errors, setErrors] = useState<ServiceFormErrors>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [isDragOver, setIsDragOver] = useState(false);

  // Requirements for selected service
  const serviceDetail = useMemo(
    () => getServiceRequirements(formData.serviceType, department?.name),
    [formData.serviceType, department?.name]
  );

  const selectedServiceOption = useMemo(() => {
    return department?.serviceTypes?.find((s) => s.value === formData.serviceType);
  }, [department, formData.serviceType]);

  // Validation logic
  const validateField = (field: keyof ServiceFormData, value: any): string | undefined => {
    switch (field) {
      case 'title':
        if (!value || typeof value !== 'string' || value.trim().length === 0) {
          return 'Request title is required.';
        }
        if (value.trim().length < 5) {
          return 'Title must be at least 5 characters.';
        }
        if (value.trim().length > 120) {
          return 'Title cannot exceed 120 characters.';
        }
        return undefined;

      case 'serviceType':
        if (!value || typeof value !== 'string' || value.trim().length === 0) {
          return 'Please select a specific service.';
        }
        return undefined;

      case 'description':
        if (!value || typeof value !== 'string' || value.trim().length === 0) {
          return 'Detailed description is required.';
        }
        if (value.trim().length < 15) {
          return 'Please provide more details (minimum 15 characters).';
        }
        return undefined;

      case 'urgency':
        if (!value) return 'Please select an urgency level.';
        return undefined;

      case 'justification':
        if (!value || typeof value !== 'string' || value.trim().length === 0) {
          return 'Business justification is required for scheduling and approvals.';
        }
        if (value.trim().length < 10) {
          return 'Justification must be at least 10 characters.';
        }
        return undefined;

      case 'campus':
        if (!value) return 'Please choose a campus location.';
        return undefined;

      case 'location':
        if (!value || typeof value !== 'string' || value.trim().length === 0) {
          return 'Please specify room number, hall, or precise location.';
        }
        return undefined;

      case 'quantity':
        if (typeof value !== 'number' || isNaN(value) || value < 1) {
          return 'Quantity must be at least 1.';
        }
        return undefined;

      case 'requestedDate':
        if (!value) return 'Please select the date this service is needed by.';
        return undefined;

      default:
        return undefined;
    }
  };

  const validateAll = (): boolean => {
    const nextErrors: ServiceFormErrors = {};

    const titleErr = validateField('title', formData.title);
    if (titleErr) nextErrors.title = titleErr;

    const serviceErr = validateField('serviceType', formData.serviceType);
    if (serviceErr) nextErrors.serviceType = serviceErr;

    const descErr = validateField('description', formData.description);
    if (descErr) nextErrors.description = descErr;

    const urgencyErr = validateField('urgency', formData.urgency);
    if (urgencyErr) nextErrors.urgency = urgencyErr;

    const justErr = validateField('justification', formData.justification);
    if (justErr) nextErrors.justification = justErr;

    const campusErr = validateField('campus', formData.campus);
    if (campusErr) nextErrors.campus = campusErr;

    const locErr = validateField('location', formData.location);
    if (locErr) nextErrors.location = locErr;

    const qtyErr = validateField('quantity', formData.quantity);
    if (qtyErr) nextErrors.quantity = qtyErr;

    const dateErr = validateField('requestedDate', formData.requestedDate);
    if (dateErr) nextErrors.requestedDate = dateErr;

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleBlur = (field: keyof ServiceFormData) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    const err = validateField(field, formData[field]);
    setErrors((prev) => ({ ...prev, [field]: err }));
  };

  const handleChange = (field: keyof ServiceFormData, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (touched[field]) {
      const err = validateField(field, value);
      setErrors((prev) => ({ ...prev, [field]: err }));
    }
  };

  // File Upload Handlers
  const handleFilesAdded = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;

    const newFiles: AttachedFile[] = [];
    const rejectedErrors: string[] = [];

    Array.from(fileList).forEach((file) => {
      const ext = file.name.split('.').pop()?.toLowerCase() || '';

      if (!ALLOWED_EXTENSIONS.includes(ext)) {
        rejectedErrors.push(`"${file.name}": Unsupported format. Allowed: ${ALLOWED_EXTENSIONS.join(', ')}`);
        return;
      }

      if (file.size > MAX_FILE_SIZE_BYTES) {
        rejectedErrors.push(`"${file.name}": Exceeds maximum 5 MB limit.`);
        return;
      }

      newFiles.push({
        id: `file-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        name: file.name,
        size: file.size,
        sizeFormatted: formatBytes(file.size),
        type: file.type || ext,
      });
    });

    if (rejectedErrors.length > 0) {
      setErrors((prev) => ({ ...prev, general: rejectedErrors.join(' | ') }));
    } else {
      setErrors((prev) => ({ ...prev, general: undefined }));
    }

    if (newFiles.length > 0) {
      setFormData((prev) => ({
        ...prev,
        attachments: [...prev.attachments, ...newFiles],
      }));
    }
  };

  const handleRemoveFile = (fileId: string) => {
    setFormData((prev) => ({
      ...prev,
      attachments: prev.attachments.filter((f) => f.id !== fileId),
    }));
  };

  // Step 1 -> Step 2 (Review)
  const handleProceedToReview = (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({
      title: true,
      serviceType: true,
      description: true,
      urgency: true,
      justification: true,
      campus: true,
      location: true,
      quantity: true,
      requestedDate: true,
    });

    if (validateAll()) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      setCurrentStep('review');
    }
  };

  // Step 2 (Review) -> Submission
  const handleConfirmSubmit = async () => {
    setIsSubmitting(true);
    setApiErrorMessage(null);

    const serviceLabel = selectedServiceOption?.label || serviceDetail.serviceName;
    const categoryName = department?.name || 'Service Management';

    // Formatted detailed description payload
    const formattedPayloadDescription = [
      `[SERVICE REQUEST DETAILS]`,
      `Service: ${serviceLabel}`,
      `Urgency: ${formData.urgency}`,
      `Campus: ${formData.campus} | Room/Location: ${formData.location}`,
      `Quantity Needed: ${formData.quantity}`,
      `Target Date: ${formData.requestedDate}`,
      formData.accessRequirements ? `Access Requirements: ${formData.accessRequirements}` : null,
      formData.specifications ? `Specifications: ${formData.specifications}` : null,
      `Business Justification: ${formData.justification}`,
      formData.attachments.length > 0
        ? `Attached Documents (${formData.attachments.length}): ${formData.attachments.map((a) => a.name).join(', ')}`
        : null,
      `---------------------------------`,
      `Description:`,
      formData.description,
    ]
      .filter(Boolean)
      .join('\n');

    let ticketNum = '';

    try {
      // 1. Submit to Backend API
      const apiResponse = await submitServiceRequest({
        category: categoryName,
        description: formattedPayloadDescription,
        reportedBy: profile.fullName || 'GreenHill User',
        title: formData.title,
        urgency: formData.urgency,
        justification: formData.justification,
        quantity: formData.quantity,
        requestedDate: formData.requestedDate,
        accessRequirements: formData.accessRequirements,
        specifications: formData.specifications,
        campus: formData.campus,
        location: formData.location,
      });

      if (apiResponse && apiResponse.ticketNumber) {
        ticketNum = apiResponse.ticketNumber;
      }
    } catch (err: any) {
      console.warn('Backend API submission warning (running locally or network issue):', err);
      // Graceful fallback to client ticket generation so user is never stranded
    }

    // 2. Persist in local AppDataContext (Tickets list, Tracker, Notifications)
    const localTicket = createTicket({
      kind: 'service',
      categoryId: department?.id || 'services',
      categoryName: categoryName,
      title: formData.title,
      subcategory: serviceLabel,
      location: formData.location,
      description: formData.description,
      campus: formData.campus,
      urgency: formData.urgency,
      justification: formData.justification,
      quantity: formData.quantity,
      requestedDate: formData.requestedDate,
      accessRequirements: formData.accessRequirements,
      specifications: formData.specifications,
      customId: ticketNum || undefined,
    });

    const finalTicketId = ticketNum || localTicket.id;
    setSubmittedTicketNumber(finalTicketId);

    // Call optional custom onSubmit prop
    if (onSubmit) {
      try {
        await onSubmit(formData);
      } catch (submitPropErr) {
        console.warn('Optional onSubmit handler completed with notice:', submitPropErr);
      }
    }

    setIsSubmitting(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setCurrentStep('submitted');
  };

  /* ========================================================================
     STEP 3: SUBMISSION FEEDBACK SCREEN
     ======================================================================== */
  if (currentStep === 'submitted') {
    return (
      <div className="service-form-shell">
        <div className="service-form-card">
          <div className="feedback-screen-wrapper">
            <div className="feedback-success-icon">
              <CheckCircle2 size={40} />
            </div>

            <h2 className="feedback-title">Service Request Submitted!</h2>
            <p className="feedback-subtitle">
              Your request has been officially recorded and routed to the{' '}
              <strong>{department?.name || 'Department'}</strong> team for scheduling and action.
            </p>

            <div className="ticket-number-box">
              <span className="ticket-number-label">Reference Ticket Number</span>
              <span className="ticket-number-code">{submittedTicketNumber}</span>
            </div>

            <div className="feedback-next-steps">
              <h4>
                <Clock size={16} /> What happens next?
              </h4>
              <ul>
                <li>
                  <strong>Estimated SLA Turnaround:</strong> {serviceDetail.turnaroundTime}.
                </li>
                <li>
                  A confirmation has been saved to your active requests list and notifications.
                </li>
                <li>
                  The department coordinator will review your specifications and contact you if
                  additional clarification or physical handover is needed.
                </li>
              </ul>
            </div>

            <div className="feedback-actions">
              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  if (onFinish) onFinish(submittedTicketNumber);
                  else navigate('/requests');
                }}
              >
                <FileCheck2 size={16} /> View My Requests
              </button>

              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  setFormData((prev) => ({
                    ...prev,
                    title: '',
                    description: '',
                    justification: '',
                    attachments: [],
                  }));
                  setCurrentStep('fill');
                  setSubmittedTicketNumber('');
                }}
              >
                Submit Another Request
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ========================================================================
     STEP 2: REQUEST REVIEW SCREEN
     ======================================================================== */
  if (currentStep === 'review') {
    const serviceLabel = selectedServiceOption?.label || serviceDetail.serviceName;

    return (
      <div className="service-form-shell">
        <div className="service-form-card review-screen-wrapper">
          <div className="service-nav-bar">
            <button
              type="button"
              className="service-nav-back"
              onClick={() => setCurrentStep('fill')}
            >
              <ArrowLeft size={16} /> Edit Details
            </button>
            <span className="service-category-tag">
              <ShieldCheck size={13} /> Step 2 of 2: Review
            </span>
          </div>

          {/* Progress Bar */}
          <div className="service-steps-bar">
            <div className="step-node completed">
              <div className="step-circle">1</div>
              <span className="step-label">Fill Details</span>
            </div>
            <div className="step-line completed" />
            <div className="step-node active">
              <div className="step-circle">2</div>
              <span className="step-label">Review & Confirm</span>
            </div>
          </div>

        <div className="review-hero">
          <div>
            <h2>Confirm Your Service Request</h2>
            <p>
              Please verify the specifications, urgency, and requirements below before
              submitting.
            </p>
          </div>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => setCurrentStep('fill')}
          >
            <Edit3 size={15} /> Edit
          </button>
        </div>

        {apiErrorMessage && (
          <div className="error-summary-banner">
            <AlertCircle size={20} />
            <div>
              <strong>Submission Notice:</strong> {apiErrorMessage}
            </div>
          </div>
        )}

        <div className="review-grid">
          {/* Service & Department Card */}
          <div className="review-block">
            <h3 className="review-block-title">
              <Layers size={16} /> Selected Service & Routing
            </h3>
            <div className="review-items-table">
              <div className="review-row">
                <span className="review-label">Department</span>
                <span className="review-val">{department?.name || 'ICT'}</span>
              </div>
              <div className="review-row">
                <span className="review-label">Requested Service</span>
                <span className="review-val">{serviceLabel}</span>
              </div>
              <div className="review-row">
                <span className="review-label">Expected SLA</span>
                <span className="review-val">{serviceDetail.turnaroundTime}</span>
              </div>
              <div className="review-row">
                <span className="review-label">Advance Notice</span>
                <span className="review-val">{serviceDetail.noticeRequired}</span>
              </div>
            </div>
          </div>

          {/* Overview & Location */}
          <div className="review-block">
            <h3 className="review-block-title">
              <MapPin size={16} /> Location & General Details
            </h3>
            <div className="review-items-table">
              <div className="review-row">
                <span className="review-label">Request Title</span>
                <span className="review-val">{formData.title}</span>
              </div>
              <div className="review-row">
                <span className="review-label">Campus</span>
                <span className="review-val">{formData.campus}</span>
              </div>
              <div className="review-row">
                <span className="review-label">Room / Location</span>
                <span className="review-val">{formData.location}</span>
              </div>
              <div className="review-row">
                <span className="review-label">Requester</span>
                <span className="review-val">
                  {profile.fullName} ({profile.email})
                </span>
              </div>
            </div>
          </div>

          {/* Urgency & Justification */}
          <div className="review-block">
            <h3 className="review-block-title">
              <Clock size={16} /> Urgency & Business Justification
            </h3>
            <div className="review-items-table">
              <div className="review-row">
                <span className="review-label">Urgency Level</span>
                <div>
                  <span
                    className={`review-val-badge ${
                      formData.urgency === 'Critical'
                        ? 'urgency-critical'
                        : formData.urgency === 'High'
                        ? 'urgency-high'
                        : formData.urgency === 'Medium'
                        ? 'urgency-medium'
                        : 'urgency-low'
                    }`}
                  >
                    {formData.urgency} Priority
                  </span>
                </div>
              </div>
              <div className="review-row">
                <span className="review-label">Justification</span>
                <div className="review-val description-box">{formData.justification}</div>
              </div>
            </div>
          </div>

          {/* Service-Specific Specifications */}
          <div className="review-block">
            <h3 className="review-block-title">
              <Wrench size={16} /> Service Specifications
            </h3>
            <div className="review-items-table">
              <div className="review-row">
                <span className="review-label">Quantity Required</span>
                <span className="review-val">{formData.quantity} units</span>
              </div>
              <div className="review-row">
                <span className="review-label">Needed-By Date</span>
                <span className="review-val">{formData.requestedDate}</span>
              </div>
              {formData.accessRequirements && (
                <div className="review-row">
                  <span className="review-label">Access / Permissions</span>
                  <span className="review-val">{formData.accessRequirements}</span>
                </div>
              )}
              {formData.specifications && (
                <div className="review-row">
                  <span className="review-label">Technical Specs</span>
                  <span className="review-val">{formData.specifications}</span>
                </div>
              )}
            </div>
          </div>

          {/* Description */}
          <div className="review-block">
            <h3 className="review-block-title">
              <FileText size={16} /> Detailed Description
            </h3>
            <div className="review-val description-box">{formData.description}</div>
          </div>

          {/* Attachments */}
          {formData.attachments.length > 0 && (
            <div className="review-block">
              <h3 className="review-block-title">
                <Paperclip size={16} /> Attached Supporting Documents ({formData.attachments.length})
              </h3>
              <div className="file-chips-list">
                {formData.attachments.map((file) => (
                  <div key={file.id} className="file-chip">
                    <div className="file-chip-info">
                      <FileCheck2 size={16} />
                      <span className="file-chip-name">{file.name}</span>
                      <span className="file-chip-size">({file.sizeFormatted})</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="review-actions">
          <button
            type="button"
            className="btn-secondary"
            onClick={() => setCurrentStep('fill')}
          >
            <ArrowLeft size={16} /> Back to Edit Form
          </button>

          <button
            type="button"
            className="btn-primary"
            onClick={handleConfirmSubmit}
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <span className="spinner" /> Submitting Request...
              </>
            ) : (
              <>
                <Send size={16} /> Confirm & Submit Request
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

  /* ========================================================================
     STEP 1: FILL FORM SCREEN
     ======================================================================== */
  return (
    <div className="service-form-shell">
      <div className="service-form-card">
        {/* Navigation Bar */}
        <div className="service-nav-bar">
          <button
            type="button"
            className="service-nav-back"
            onClick={() => {
              if (onBack) onBack();
              else navigate('/request-service');
            }}
          >
            <ArrowLeft size={16} /> Categories
          </button>

          <span className="service-category-tag">
            <Wrench size={13} /> Service Request
          </span>
        </div>

      {/* Progress Bar */}
      <div className="service-steps-bar">
        <div className="step-node active">
          <div className="step-circle">1</div>
          <span className="step-label">Fill Details</span>
        </div>
        <div className="step-line" />
        <div className="step-node">
          <div className="step-circle">2</div>
          <span className="step-label">Review & Confirm</span>
        </div>
      </div>

      {/* Selected Service & Requirements Display Card */}
      <div className="service-requirements-card">
        <div className="requirements-header">
          <div className="requirements-title-group">
            <h2>{serviceDetail.serviceName}</h2>
            <div className="requirements-department">
              Provided by <strong>{department?.name || 'School Operations'}</strong>
            </div>
          </div>

          <div className="requirements-sla-badge">
            <Clock size={14} /> SLA: {serviceDetail.turnaroundTime}
          </div>
        </div>

        <div className="requirements-body">
          <div className="requirements-meta-pills">
            <div className="meta-pill">
              <Calendar size={13} />
              <span>Notice: <strong>{serviceDetail.noticeRequired}</strong></span>
            </div>
            <div className="meta-pill">
              <ShieldCheck size={13} />
              <span>Approval: <strong>{serviceDetail.approvalsNeeded}</strong></span>
            </div>
          </div>

          <div className="form-label">
            Prerequisites & Requirements Checklist:
          </div>
          <ul className="prerequisites-checklist">
            {serviceDetail.prerequisites.map((req, idx) => (
              <li key={idx}>
                <CheckCircle2 size={16} className="check-icon" />
                <span>{req}</span>
              </li>
            ))}
          </ul>

          {serviceDetail.documentNotice && (
            <div className="document-notice-box">
              <Info size={16} />
              <span>{serviceDetail.documentNotice}</span>
            </div>
          )}
        </div>
      </div>

      {/* Error Summary Banner */}
      {errors.general && (
        <div className="error-summary-banner">
          <AlertCircle size={20} />
          <div>{errors.general}</div>
        </div>
      )}

      <form onSubmit={handleProceedToReview} noValidate>
        {/* SECTION 1: Service Type & Request Title */}
        <div className="form-section-card">
          <h3 className="section-title">
            <Layers size={18} /> Request Overview
          </h3>
          <p className="section-subtitle">
            Choose the specific service type and provide a descriptive summary title.
          </p>

          {department?.serviceTypes && department.serviceTypes.length > 0 && (
            <div className="form-group">
              <label htmlFor="service-type-select" className="form-label">
                Specific Service Type <span className="required-star">*</span>
              </label>
              <select
                id="service-type-select"
                className={`form-select ${errors.serviceType ? 'has-error' : ''}`}
                value={formData.serviceType}
                onChange={(e) => handleChange('serviceType', e.target.value)}
                onBlur={() => handleBlur('serviceType')}
              >
                {department.serviceTypes.map((service) => (
                  <option key={service.value} value={service.value}>
                    {service.label}
                  </option>
                ))}
              </select>
              {errors.serviceType && (
                <div className="field-error-msg">
                  <AlertCircle size={13} /> {errors.serviceType}
                </div>
              )}
            </div>
          )}

          <div className="form-group">
            <label htmlFor="request-title-input" className="form-label">
              Request Title <span className="required-star">*</span>
              <span className="form-label-desc">(Summary of what is required)</span>
            </label>
            <input
              id="request-title-input"
              type="text"
              className={`form-input ${errors.title ? 'has-error' : ''}`}
              placeholder={serviceDetail.suggestedPlaceholderTitle}
              value={formData.title}
              maxLength={120}
              onChange={(e) => handleChange('title', e.target.value)}
              onBlur={() => handleBlur('title')}
            />
            <div className="field-char-count">{formData.title.length} / 120</div>
            {errors.title && (
              <div className="field-error-msg">
                <AlertCircle size={13} /> {errors.title}
              </div>
            )}
          </div>

          <div className="form-group">
            <label htmlFor="request-desc-input" className="form-label">
              Detailed Description <span className="required-star">*</span>
            </label>
            <textarea
              id="request-desc-input"
              rows={4}
              className={`form-textarea ${errors.description ? 'has-error' : ''}`}
              placeholder={serviceDetail.suggestedPlaceholderDesc}
              value={formData.description}
              onChange={(e) => handleChange('description', e.target.value)}
              onBlur={() => handleBlur('description')}
            />
            {errors.description && (
              <div className="field-error-msg">
                <AlertCircle size={13} /> {errors.description}
              </div>
            )}
          </div>
        </div>

        {/* SECTION 2: Urgency & Business Justification */}
        <div className="form-section-card">
          <h3 className="section-title">
            <Clock size={18} /> Urgency & Business Justification
          </h3>
          <p className="section-subtitle">
            Indicate how urgently this service is required and describe the operational or
            academic justification.
          </p>

          <div className="form-group">
            <label className="form-label">
              Urgency Level <span className="required-star">*</span>
            </label>
            <div className="urgency-grid">
              {URGENCY_OPTIONS.map((opt) => {
                const isSelected = formData.urgency === opt.value;
                return (
                  <div
                    key={opt.value}
                    tabIndex={0}
                    role="button"
                    aria-pressed={isSelected}
                    className={`urgency-card urgency-${opt.value.toLowerCase()} ${
                      isSelected ? 'selected' : ''
                    }`}
                    onClick={() => handleChange('urgency', opt.value)}
                    onKeyDown={(e) => {
                      if (e.key === ' ' || e.key === 'Enter') {
                        e.preventDefault();
                        handleChange('urgency', opt.value);
                      }
                    }}
                  >
                    <div className="urgency-card-header">
                      <span className="urgency-title">{opt.title}</span>
                      <span className={`urgency-badge-dot ${opt.dotClass}`} />
                    </div>
                    <div className="urgency-desc">{opt.desc}</div>
                    <div className="urgency-sla-time">SLA: {opt.sla}</div>
                  </div>
                );
              })}
            </div>
            {errors.urgency && (
              <div className="field-error-msg">
                <AlertCircle size={13} /> {errors.urgency}
              </div>
            )}
          </div>

          <div className="form-group">
            <label htmlFor="justification-input" className="form-label">
              Business Justification <span className="required-star">*</span>
              <span className="form-label-desc">
                (Why is this needed by this date? Educational or operational impact)
              </span>
            </label>
            <textarea
              id="justification-input"
              rows={3}
              className={`form-textarea ${errors.justification ? 'has-error' : ''}`}
              placeholder={serviceDetail.suggestedJustificationExample}
              value={formData.justification}
              onChange={(e) => handleChange('justification', e.target.value)}
              onBlur={() => handleBlur('justification')}
            />
            {errors.justification && (
              <div className="field-error-msg">
                <AlertCircle size={13} /> {errors.justification}
              </div>
            )}
          </div>
        </div>

        {/* SECTION 3: Service-Specific Specifications */}
        <div className="form-section-card">
          <h3 className="section-title">
            <Wrench size={18} /> Service-Specific Specifications
          </h3>
          <p className="section-subtitle">
            Provide quantitative metrics, target dates, and technical details to prevent back-and-forth delays.
          </p>

          <div className="form-grid-2">
            <div className="form-group">
              <label htmlFor="quantity-input" className="form-label">
                <span className="form-label-left">
                  <Hash size={14} /> {serviceDetail.quantityLabel || 'Quantity Required'}
                  <span className="required-star">*</span>
                </span>
              </label>
              <div className="quantity-stepper-wrap">
                <button
                  type="button"
                  className="stepper-btn"
                  aria-label="Decrease count"
                  onClick={() => handleChange('quantity', Math.max(1, formData.quantity - 1))}
                >
                  −
                </button>
                <input
                  id="quantity-input"
                  type="number"
                  min={1}
                  max={500}
                  className={`form-input quantity-input ${errors.quantity ? 'has-error' : ''}`}
                  value={formData.quantity}
                  onChange={(e) => handleChange('quantity', parseInt(e.target.value, 10) || 1)}
                  onBlur={() => handleBlur('quantity')}
                />
                <button
                  type="button"
                  className="stepper-btn"
                  aria-label="Increase count"
                  onClick={() => handleChange('quantity', formData.quantity + 1)}
                >
                  +
                </button>
              </div>
              {errors.quantity && (
                <div className="field-error-msg">
                  <AlertCircle size={13} /> {errors.quantity}
                </div>
              )}
            </div>

            <div className="form-group">
              <label htmlFor="needed-date-input" className="form-label">
                <Calendar size={14} /> Needed-By Date <span className="required-star">*</span>
              </label>
              <input
                id="needed-date-input"
                type="date"
                min={getTodayIso()}
                className={`form-input ${errors.requestedDate ? 'has-error' : ''}`}
                value={formData.requestedDate}
                onChange={(e) => handleChange('requestedDate', e.target.value)}
                onBlur={() => handleBlur('requestedDate')}
              />
              {errors.requestedDate && (
                <div className="field-error-msg">
                  <AlertCircle size={13} /> {errors.requestedDate}
                </div>
              )}
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="access-req-input" className="form-label">
              <Key size={14} /> {serviceDetail.accessLabel || 'Access Requirements / Permissions'}
              <span className="form-label-desc">(Optional)</span>
            </label>
            <input
              id="access-req-input"
              type="text"
              className="form-input"
              placeholder="e.g. Admin access, Room 102 keycard, Google Classroom teacher role"
              value={formData.accessRequirements}
              onChange={(e) => handleChange('accessRequirements', e.target.value)}
            />
          </div>

          <div className="form-group">
            <label htmlFor="specs-input" className="form-label">
              <Wrench size={14} /> {serviceDetail.specsLabel || 'Technical / Physical Specifications'}
              <span className="form-label-desc">(Optional)</span>
            </label>
            <textarea
              id="specs-input"
              rows={2}
              className="form-textarea"
              placeholder="e.g. Dell Latitude laptop, Windows 11, HDMI output, 2 extra extension cables"
              value={formData.specifications}
              onChange={(e) => handleChange('specifications', e.target.value)}
            />
          </div>
        </div>

        {/* SECTION 4: Campus & Room Location */}
        <div className="form-section-card">
          <h3 className="section-title">
            <Building2 size={18} /> Campus & Delivery Location
          </h3>
          <p className="section-subtitle">
            Specify where the equipment should be delivered or where the service work takes place.
          </p>

          <div className="form-grid-2">
            <div className="form-group">
              <label htmlFor="campus-select" className="form-label">
                Campus Location <span className="required-star">*</span>
              </label>
              <select
                id="campus-select"
                className={`form-select ${errors.campus ? 'has-error' : ''}`}
                value={formData.campus}
                onChange={(e) => handleChange('campus', e.target.value)}
                onBlur={() => handleBlur('campus')}
              >
                {CAMPUS_OPTIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              {errors.campus && (
                <div className="field-error-msg">
                  <AlertCircle size={13} /> {errors.campus}
                </div>
              )}
            </div>

            <div className="form-group">
              <label htmlFor="location-input" className="form-label">
                Room Number / Specific Area <span className="required-star">*</span>
              </label>
              <input
                id="location-input"
                type="text"
                className={`form-input ${errors.location ? 'has-error' : ''}`}
                placeholder="e.g. Science Block Lab 2A, Staff Room 104"
                value={formData.location}
                onChange={(e) => handleChange('location', e.target.value)}
                onBlur={() => handleBlur('location')}
              />
              {errors.location && (
                <div className="field-error-msg">
                  <AlertCircle size={13} /> {errors.location}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* SECTION 5: Supporting Document Uploads */}
        <div className="form-section-card">
          <h3 className="section-title">
            <Paperclip size={18} /> Supporting Documents
          </h3>
          <p className="section-subtitle">
            Attach quotes, approval letters, room layouts, or schedules relevant to this service.
          </p>

          <div
            className={`upload-dropzone ${isDragOver ? 'drag-active' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragOver(true);
            }}
            onDragLeave={() => setIsDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragOver(false);
              handleFilesAdded(e.dataTransfer.files);
            }}
            onClick={() => {
              const fileInput = document.getElementById('supporting-docs-input');
              fileInput?.click();
            }}
          >
            <UploadCloud size={32} className="upload-icon" />
            <div className="upload-prompt">
              Click or drag & drop files here
            </div>
            <div className="upload-hint">
              Supports PDF, PNG, JPG, DOCX, XLSX (Max 5 MB each)
            </div>
            <input
              id="supporting-docs-input"
              type="file"
              multiple
              className="file-input-hidden"
              accept=".pdf,.png,.jpg,.jpeg,.docx,.xlsx,.csv"
              onChange={(e) => handleFilesAdded(e.target.files)}
            />
          </div>

          {formData.attachments.length > 0 && (
            <div className="file-chips-list">
              {formData.attachments.map((file) => (
                <div key={file.id} className="file-chip">
                  <div className="file-chip-info">
                    <FileCheck2 size={16} />
                    <span className="file-chip-name">{file.name}</span>
                    <span className="file-chip-size">({file.sizeFormatted})</span>
                  </div>
                  <button
                    type="button"
                    className="file-remove-btn"
                    title="Remove file"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleRemoveFile(file.id);
                    }}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Action Button */}
        <div className="form-actions-bar">
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              if (onBack) onBack();
              else navigate('/request-service');
            }}
          >
            Cancel
          </button>

          <button type="submit" className="btn-primary">
            Review Request <ArrowRight size={16} />
          </button>
        </div>
      </form>
      </div>
    </div>
  );
};

export default ServiceRequestForm;
