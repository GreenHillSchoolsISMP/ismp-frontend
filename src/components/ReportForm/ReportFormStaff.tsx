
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
  Building2,
  CalendarClock,
  Check,
  CheckCircle2,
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
  LOAD_ERROR_MESSAGE,
  useCampuses,
  useDepartmentSubcategories,
  useIncidentTitleOptions,
  useServices,
} from "../../hooks/useCatalogue";
import { useMediaQuery } from "../../hooks/useMediaQuery";
import { toApiError } from "../../api/client";
import { getInitials } from "../../context/UserContext";
import { Modal } from "../../components/Modal";
import { StaffLogo } from "../../components/StaffLogo";
import { ProgressBar } from "./parts/ProgressBar";
import { AttachmentUpload } from "./parts/AttachmentUpload";
import { ServiceFormFields } from "./parts/ServiceFormFields";
import { CategoryMenu } from "./parts/CategoryMenu";
import { SelectField } from "./parts/SelectField";
import { invalidProps } from "./parts/fieldState";
import { moveDelay } from "./partMove";
import { progressFor, type ProgressField } from "./progress";
import {
  OTHER_INCIDENT_TITLE,
  OTHER_INCIDENT_TITLE_LABEL,
} from "./incidentTitles";
import {
  collectErrors as collectFieldErrors,
  firstErrorOn,
  shortFieldMessage,
  type FormMode,
} from "./validation";
import {
  collectServiceFieldErrors,
  getServiceFormFields,
  type ServiceDetailValue,
} from "./serviceFields";

export type { FormMode };

export interface ReportFormStaffProps {
  /** Which platform is asking. */
  variant?: "staff";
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
  service_details: {},
};

function focusStaffField(field: string) {
  const input = document.getElementById(field);
  if (field === "title" && input instanceof HTMLSelectElement && input.disabled) {
    document.getElementById("subcategory")?.focus({ preventScroll: true });
    return;
  }
  input?.focus({ preventScroll: true });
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
}

const COPY: Record<FormMode, FormCopy> = {
  incident: {
    heading: "Report Incident",
    subtitle:
      "Let us know what happened. Please provide as much detail as possible.",
    titleLabel: "Incident Title",
    titlePlaceholder: "Select an incident title",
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
  },
  service: {
    heading: "Request Service",
    subtitle:
      "Tell us what you need and we will schedule it with the department.",
    titleLabel: "Service Title",
    titlePlaceholder: "e.g. Extra chairs for assembly, new ID badge...",
    categoryLabel: "Service",
    categoryPlaceholder: "Select a service",
    subcategoryLabel: "Details",
    subcategoryPlaceholder: "Select an option",
    submitLabel: "Submit Request",
    successTitle: "Request Received!",
    successBody: "Your request has been received and will be handled shortly.",
  },
};

function toLocalDateTimeValue(date: Date): string {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return localDate.toISOString().slice(0, 16);
}

export const ReportFormStaff: React.FC<ReportFormStaffProps> = ({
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
  /** Blinking is the one decoration the form skips when motion is unwelcome. */
  const calmMotion = useMediaQuery("(prefers-reduced-motion: reduce)");

  /* ---------------------------------------------------------------- API data */
  /**
   * The team picked from the category chip, if any. It wins over the one the
   * route resolved, so the chip can switch category in place.
   */
  const [pickedDepartment, setPickedDepartment] = useState<Department | null>(
    null
  );
  const activeDepartment = pickedDepartment ?? department;
  const activeDepartmentId = pickedDepartment?.id ?? departmentId;
  const campusesQuery = useCampuses({ allowFallback: false });
  // The service and subcategory ids are carried into the submission, so they
  // are read from the API only. The bundled fallback catalogue is a display-only
  // safety net whose ids do not exist on the server, and posting one is rejected
  // with `Invalid pk "<id>" - object does not exist`.
  const servicesQuery = useServices(
    mode === "service" ? activeDepartmentId : undefined,
    { allowFallback: false }
  );
  // Incident mode offers one dropdown of every subcategory in the department.
  // The parent category travels on each row and is sent with the submission.
  const subcategoriesQuery = useDepartmentSubcategories(
    mode === "incident" ? activeDepartmentId : undefined,
    { allowFallback: false }
  );

  const [formData, setFormData] = useState<IncidentFormData>(INITIAL_DATA);
  /** True while "Others" is chosen and the person types the title themselves. */
  const [otherTitleChosen, setOtherTitleChosen] = useState(false);
  const [errors, setErrors] = useState<IncidentFormErrors>({});
  const [charCount, setCharCount] = useState(0);
  const [createdTicket, setCreatedTicket] = useState<string | null>(null);
  const [successOpen, setSuccessOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const [serviceFieldErrors, setServiceFieldErrors] = useState<
    Record<string, string>
  >({});
  const [serviceFieldFiles, setServiceFieldFiles] = useState<
    Record<string, File>
  >({});
  /** The form is asked in two parts; part 1 opens first. */
  const [part, setPart] = useState<1 | 2>(1);
  /**
   * The details the person has answered themselves. Anything already filled in
   * when the form opened is not counted until it appears here.
   */
  const [confirmedFields, setConfirmedFields] = useState<
    ReadonlySet<ProgressField>
  >(() => new Set());
  /** Field to focus once the next part renders; null lands on its first field. */
  const focusAfterRender = useRef<string | null>(null);
  /** What the live region reads out after a part change. */
  const [partNotice, setPartNotice] = useState("");
  /** Answers as of the latest render, read from inside the move timer. */
  const latestData = useRef(formData);
  const moveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** The form walks to part 2 by itself only once; the arrows still work. */
  const movedByItself = useRef(false);

  /* ------------------------------------------------------- derived dropdowns */
  // Service mode still needs a "category" select (the list of services);
  // incident mode has no such field any more.
  const options: Option[] = useMemo(
    () => (mode === "service" ? servicesQuery.options : []),
    [mode, servicesQuery.options]
  );
  const selectedService = servicesQuery.services.find(
    (service) => String(service.id) === formData.category
  );
  const serviceFields = useMemo(
    () => getServiceFormFields(selectedService),
    [selectedService]
  );

  const optionsLoading =
    mode === "service" ? servicesQuery.isLoading : subcategoriesQuery.isLoading;

  // The chosen subcategory row comes from the backend and supplies the parent
  // category used for submission and the part-one recap.
  const selectedIncidentSubcategory = subcategoriesQuery.subcategories.find(
    (row) => String(row.id) === formData.subcategory
  )?.name;

  // Incident titles are supplied by the backend for the selected subcategory.
  const incidentTitles = useIncidentTitleOptions(
    mode === "incident" ? formData.subcategory : undefined,
    { allowFallback: false }
  );
  const titleChoices = incidentTitles.titles;

  const titlePlaceholder = copy.titlePlaceholder;

  const campusOptions = campusesQuery.options;

  // Land the caret in the first field of the part on screen so keyboard users
  // can start immediately; a validation error from the other part wins.
  useEffect(() => {
    const target =
      focusAfterRender.current ??
      (part === 1 ? (mode === "incident" ? "subcategory" : "title") : "location");
    focusAfterRender.current = null;
    focusStaffField(target);
  }, [part]);

  useEffect(() => {
    latestData.current = formData;
  }, [formData]);

  // A team the route resolves wins over a pick made earlier.
  useEffect(() => {
    setPickedDepartment(null);
  }, [department?.id, departmentId]);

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
  /** The progress slot an answer belongs to, if it is one the bar counts. */
  const progressFieldFor = (name: string): ProgressField | null => {
    if (name === "subcategory" || name === "category") return "subcategory";
    if (
      name === "title" ||
      name === "campus" ||
      name === "location" ||
      name === "description"
    )
      return name;
    return null;
  };

  /** Marks a detail as answered by the person, so the bar can count it. */
  const confirmField = (field: ProgressField) =>
    setConfirmedFields((prev) =>
      prev.has(field) ? prev : new Set(prev).add(field)
    );

  const handleChange = (
    e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    const pickingIncidentTitle =
      mode === "incident" &&
      name === "title" &&
      e.target instanceof HTMLSelectElement;

    // "Others" opens the free-text field instead of answering the title; the
    // title counts once something is typed there.
    if (pickingIncidentTitle && value === OTHER_INCIDENT_TITLE) {
      setOtherTitleChosen(true);
      setFormData((prev) => ({ ...prev, title: "" }));
      setConfirmedFields((prev) => {
        if (!prev.has("title")) return prev;
        const next = new Set(prev);
        next.delete("title");
        return next;
      });
      setErrors((prev) => {
        const next = { ...prev };
        delete next.title;
        return next;
      });
      return;
    }
    if (pickingIncidentTitle) setOtherTitleChosen(false);

    setFormData((prev) => {
      if (mode === "service" && name === "category") {
        const oldServiceFiles = new Set(Object.values(serviceFieldFiles));
        return {
          ...prev,
          category: value,
          service_details: {},
          attachments: prev.attachments.filter((file) => !oldServiceFiles.has(file)),
        };
      }
      // Choosing a subcategory also records the category it belongs to, which
      // is what the API needs alongside the subcategory id.
      if (name === "subcategory") {
        const chosen = subcategoriesQuery.subcategories.find(
          (row) => String(row.id) === value
        );
        return {
          ...prev,
          // The incident titles belong to the subcategory, so a new one clears it.
          ...(mode === "incident" && value !== prev.subcategory
            ? { title: "" }
            : {}),
          subcategory: value,
          category: chosen?.category ? String(chosen.category) : "",
        };
      }
      return { ...prev, [name]: value };
    });

    if (mode === "service" && name === "category") {
      setServiceFieldFiles({});
      setServiceFieldErrors({});
    }

    if (mode === "incident" && name === "subcategory") {
      if (value !== formData.subcategory) setOtherTitleChosen(false);
      setConfirmedFields((prev) => {
        if (!prev.has("title")) return prev;
        const next = new Set(prev);
        next.delete("title");
        return next;
      });
      setErrors((prev) => {
        const next = { ...prev };
        delete next.title;
        delete next.subcategory;
        return next;
      });
    }

    // A field that holds too little keeps the short-length hint under it, so
    // the message and the progress bar never disagree; a good answer clears it.
    const hint = shortFieldMessage(name, value, mode);
    setErrors((prev) => {
      const next = { ...prev };
      const key = name as keyof IncidentFormErrors;
      if (hint) next[key] = hint;
      else delete next[key];
      return next;
    });

    if (name === "description") {
      setCharCount(value.length);
    }

    // Whatever the person answered themselves counts on the progress bar.
    const progressField = progressFieldFor(name);
    if (progressField) confirmField(progressField);

    // Every answer restarts the wait, so part 1 only moves on once the person
    // has stopped answering, and only the first time. A choice from a dropdown
    // is complete at once; typing has to pause first.
    if (part !== 1 || movedByItself.current) return;
    if (moveTimer.current) clearTimeout(moveTimer.current);
    const wait = moveDelay(
      e.target instanceof HTMLSelectElement ? "dropdown" : "typing"
    );
    moveTimer.current = setTimeout(() => {
      moveTimer.current = null;
      if (Object.keys(collectErrors(1, latestData.current)).length > 0) return;
      movedByItself.current = true;
      setPart(2);
      setPartNotice("Part 2 of 2");
    }, wait);
  };

  /**
   * The chip picked another team: its subcategories are fetched again, only the
   * chosen subcategory (or service) is dropped, and every other answer stays.
   */
  const handleDepartmentChange = (next: Department) => {
    setPickedDepartment(next);
    const oldServiceFiles = new Set(Object.values(serviceFieldFiles));
    setOtherTitleChosen(false);
    setFormData((prev) => ({
      ...prev,
      ...(mode === "incident" ? { title: "" } : {}),
      subcategory: "",
      category: "",
      ...(mode === "service" ? { service_details: {} } : {}),
      attachments:
        mode === "service"
          ? prev.attachments.filter((file) => !oldServiceFiles.has(file))
          : prev.attachments,
    }));
    setServiceFieldFiles({});
    setServiceFieldErrors({});
    setErrors((prev) => ({
      ...prev,
      ...(mode === "incident" ? { title: undefined } : {}),
      subcategory: undefined,
    }));
    if (mode === "incident") {
      setConfirmedFields((prev) => {
        const nextFields = new Set(prev);
        nextFields.delete("title");
        nextFields.delete("subcategory");
        return nextFields;
      });
    }
  };

  /** The answers still missing on one part, keyed by field name. */
  const collectErrors = (which: 1 | 2, data: IncidentFormData = formData) =>
    collectFieldErrors(which, data, mode);

  const handleServiceFieldChange = (
    key: string,
    value: ServiceDetailValue | undefined
  ) => {
    setFormData((previous) => {
      const serviceDetails = { ...(previous.service_details ?? {}) };
      if (value === undefined) delete serviceDetails[key];
      else serviceDetails[key] = value;
      return { ...previous, service_details: serviceDetails };
    });
    setServiceFieldErrors((previous) => {
      const next = { ...previous };
      delete next[key];
      return next;
    });
  };

  const handleServiceFieldFileChange = (key: string, file: File | null) => {
    const previousFile = serviceFieldFiles[key];
    setServiceFieldFiles((previous) => {
      const next = { ...previous };
      if (file) next[key] = file;
      else delete next[key];
      return next;
    });
    setFormData((previous) => {
      const serviceDetails = { ...(previous.service_details ?? {}) };
      if (file) serviceDetails[key] = file.name;
      else delete serviceDetails[key];
      const attachments = previous.attachments.filter(
        (item) => item !== previousFile
      );
      if (file) attachments.push(file);
      return { ...previous, service_details: serviceDetails, attachments };
    });
    setServiceFieldErrors((previous) => {
      const next = { ...previous };
      delete next[key];
      return next;
    });
  };

  const handleAttachmentsChange = (attachments: File[]) => {
    const remaining = new Set(attachments);
    const removedFieldKeys = Object.entries(serviceFieldFiles)
      .filter(([, file]) => !remaining.has(file))
      .map(([key]) => key);
    if (removedFieldKeys.length > 0) {
      setServiceFieldFiles((previous) => {
        const next = { ...previous };
        for (const key of removedFieldKeys) delete next[key];
        return next;
      });
      setFormData((previous) => {
        const serviceDetails = { ...(previous.service_details ?? {}) };
        for (const key of removedFieldKeys) delete serviceDetails[key];
        return { ...previous, service_details: serviceDetails, attachments };
      });
      return;
    }
    setFormData((previous) => ({ ...previous, attachments }));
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
    const first = firstErrorOn(found, 1, mode);
    if (first) {
      focusStaffField(first);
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
      const first = firstErrorOn(found, 1, mode);
      if (first) {
        focusStaffField(first);
        return;
      }
      goToPart(2);
      return;
    }

    // Editing part 1 can empty it again, so sending checks both parts.
    const partOne = collectErrors(1);
    const found = { ...partOne, ...collectErrors(2) };
    setErrors(found);

    const earlierPart = firstErrorOn(partOne, 1, mode);
    if (earlierPart) {
      focusAfterRender.current = earlierPart;
      goToPart(1);
      return;
    }

    const first = firstErrorOn(found, 2);
    if (first) {
      focusStaffField(first);
      return;
    }

    const fieldErrors =
      mode === "service"
        ? collectServiceFieldErrors(
            serviceFields,
            formData.service_details ?? {}
          )
        : {};
    setServiceFieldErrors(fieldErrors);
    const firstServiceFieldError = serviceFields.find(
      (field) => fieldErrors[field.key]
    );
    if (firstServiceFieldError) {
      focusStaffField(`service-detail-${firstServiceFieldError.key}`);
      return;
    }

    setSubmitting(true);
    try {
      const submissionData = { ...formData };
      if (mode === "incident") delete submissionData.service_details;
      const result = await onSubmit?.(submissionData);
      setCreatedTicket(typeof result === "string" ? result : null);
      setSuccessOpen(true);
      setFormData(INITIAL_DATA);
      setServiceFieldFiles({});
      setServiceFieldErrors({});
      setOtherTitleChosen(false);
      setCharCount(0);
      setErrors({});
      setAttachmentError(null);
      setConfirmedFields(new Set());
      movedByItself.current = false;
      setPart(1);
    }  catch (error) {
      const apiError = toApiError(error);
      const attachmentMessages = apiError.fields?.attachments;
      const serviceDetailPayload: unknown =
        apiError.fields?.service_details;
      if (
        serviceDetailPayload &&
        typeof serviceDetailPayload === "object" &&
        !Array.isArray(serviceDetailPayload)
      ) {
        const detailErrors = Object.fromEntries(
          Object.entries(serviceDetailPayload).flatMap(([key, messages]) =>
            Array.isArray(messages) && typeof messages[0] === "string"
              ? [[key, messages[0]]]
              : []
          )
        );
        if (Object.keys(detailErrors).length > 0) {
          setServiceFieldErrors(detailErrors);
          setSubmitError(
            "Please correct the service-specific fields and try again."
          );
          return;
        }
      }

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

  // The shared progress calculation: a detail only counts once it is valid by
  // the same rules collectErrors() uses, so the bar can never run ahead of the
  // form, and only counts a pre-filled answer once the person has touched it or
  // the rest of its part is in.
  const { filled: filledCount, total: fieldCount } = progressFor(
    formData,
    mode,
    confirmedFields
  );

  const partOneReady = Object.keys(collectErrors(1)).length === 0;
  // Nothing is left to ask: the progress line gives way to the green pill.
  const allFilled = partOneReady && Object.keys(collectErrors(2)).length === 0;

  const campusName =
    campusOptions.find((option) => option.value === formData.campus)?.label ?? "";
  const partOneAnswer =
    mode === "service"
      ? options.find((option) => option.value === formData.category)?.label ?? ""
      : selectedIncidentSubcategory ?? "";
  /** The one-line recap of part 1, read from the answers themselves. */
  const partOneRecap = [formData.title.trim(), partOneAnswer, campusName]
    .filter(Boolean)
    .join(" · ");

  /** Incident title (a dropdown) or service title (free text). */
  const titleField = (
    <>
              {/* Incident title or service title */}
              <div className="form-group">
                <label htmlFor="title" className="form-label">
                  {copy.titleLabel} <span className="required-asterisk">*</span>
                </label>
                {mode === "incident" ? (
                  <>
                    <SelectField
                      id="title"
                      name="title"
                      icon={<Layers size={16} />}
                      value={
                        otherTitleChosen ? OTHER_INCIDENT_TITLE : formData.title
                      }
                      onChange={handleChange}
                      {...invalidProps({
                        errors,
                        field: "title",
                        idPrefix: "staff-e",
                      })}
                    >
                      <option value="">
                        {subcategoriesQuery.isLoading || incidentTitles.isLoading
                          ? "Loading…"
                          : !formData.subcategory
                            ? "Select a subcategory first"
                            : titleChoices.length
                              ? titlePlaceholder
                              : "No incident titles available"}
                      </option>
                      {titleChoices.map((text) => (
                        <option key={text} value={text}>
                          {text}
                        </option>
                      ))}
                      {formData.subcategory && (
                        <option value={OTHER_INCIDENT_TITLE}>
                          {OTHER_INCIDENT_TITLE_LABEL}
                        </option>
                      )}
                    </SelectField>
                    {otherTitleChosen && (
                      <div className="input-wrapper">
                        <span className="input-icon">
                          <FileText size={18} />
                        </span>
                        <input
                          id="title-other"
                          name="title"
                          type="text"
                          value={formData.title}
                          onChange={handleChange}
                          placeholder="Type the incident title"
                          aria-label="Your incident title"
                          className={`form-input ${
                            errors.title ? "has-error" : ""
                          }`}
                          {...invalidProps({
                            errors,
                            field: "title",
                            idPrefix: "staff-e",
                          })}
                        />
                      </div>
                    )}
                  </>
                ) : (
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
                      {...invalidProps({
                        errors,
                        field: "title",
                        idPrefix: "staff-e",
                      })}
                    />
                  </div>
                )}
                {errors.title && (
                  <p className="error-message" id="staff-e-title">
                    {errors.title}
                  </p>
                )}
                {mode === "incident" && incidentTitles.isError && (
                  <div className="form-load-error" role="alert">
                    <p>{LOAD_ERROR_MESSAGE}</p>
                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={() => incidentTitles.refetch()}
                    >
                      Try again
                    </button>
                  </div>
                )}
                {mode === "incident" &&
                  incidentTitles.enabled &&
                  !incidentTitles.isLoading &&
                  !incidentTitles.isError &&
                  titleChoices.length === 0 && (
                    <p className="error-message" role="status">
                      No incident titles are available for this subcategory right now.
                    </p>
                  )}
              </div>

    </>
  );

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
          <CategoryMenu
            chipClassName="form-department"
            labelClassName="form-department__label"
            valueClassName="form-department__value"
            current={activeDepartment}
            onPick={handleDepartmentChange}
            listLabel="Report under a different category"
          />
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
          <ProgressBar part={part} filled={filledCount} total={fieldCount} />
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
              {mode === "service" && titleField}

              {/* Service (service mode only) */}
              {mode === "service" && (
                <div className="form-group">
                  <label htmlFor="category" className="form-label">
                    {copy.categoryLabel}{" "}
                    <span className="required-asterisk">*</span>
                  </label>
                  <SelectField
                    id="category"
                    name="category"
                    icon={<Tags size={16} />}
                    value={formData.category}
                    onChange={handleChange}
                    disabled={optionsLoading}
                    {...invalidProps({ errors, field: "category", idPrefix: "staff-e" })}
                  >
                    <option value="">
                      {optionsLoading
                        ? "Loading…"
                        : options.length
                          ? copy.categoryPlaceholder
                          : "No services available"}
                    </option>
                    {options.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </SelectField>
                  {servicesQuery.isError && (
                    <div className="form-load-error" role="alert">
                      <p>{LOAD_ERROR_MESSAGE}</p>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        onClick={() => servicesQuery.refetch()}
                      >
                        Try again
                      </button>
                    </div>
                  )}
                  {!servicesQuery.isLoading &&
                    !servicesQuery.isError &&
                    options.length === 0 && (
                      <p className="error-message" role="status">
                        No services are available for this team right now.
                      </p>
                    )}
                  {errors.category && (
                    <p className="error-message" id="staff-e-category">
                      {errors.category}
                    </p>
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
                  <SelectField
                    id="subcategory"
                    name="subcategory"
                    icon={<Layers size={16} />}
                    value={formData.subcategory}
                    onChange={handleChange}
                    disabled={subcategoriesQuery.isLoading}
                    {...invalidProps({
                      errors,
                      field: "subcategory",
                      idPrefix: "staff-e",
                    })}
                  >
                    <option value="">
                      {subcategoriesQuery.isLoading
                        ? "Loading…"
                        : subcategoriesQuery.subcategories.length
                          ? copy.subcategoryPlaceholder
                          : "No subcategories available"}
                    </option>
                    {subcategoriesQuery.subcategories.map((row) => (
                      <option key={row.id} value={String(row.id)}>
                        {row.name}
                      </option>
                    ))}
                  </SelectField>
                  {subcategoriesQuery.isError && (
                    <div className="form-load-error" role="alert">
                      <p>{LOAD_ERROR_MESSAGE}</p>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        onClick={() => subcategoriesQuery.refetch()}
                      >
                        Try again
                      </button>
                    </div>
                  )}
                  {!subcategoriesQuery.isLoading &&
                    !subcategoriesQuery.isError &&
                    subcategoriesQuery.subcategories.length === 0 && (
                      <p className="error-message" role="status">
                        No subcategories are available for this team right now.
                      </p>
                    )}
                  {errors.subcategory && (
                    <p className="error-message" id="staff-e-subcategory">
                      {errors.subcategory}
                    </p>
                  )}
                </div>
              )}

              {/* Campus */}
              <div className="form-group">
                <label htmlFor="campus" className="form-label">
                  Campus <span className="required-asterisk">*</span>
                </label>
                <SelectField
                  id="campus"
                  name="campus"
                  icon={<Building2 size={16} />}
                  value={formData.campus}
                  onChange={handleChange}
                  disabled={campusesQuery.isLoading}
                  {...invalidProps({ errors, field: "campus", idPrefix: "staff-e" })}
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
                </SelectField>
                {campusesQuery.isError && (
                  <div className="form-load-error" role="alert">
                    <p>{LOAD_ERROR_MESSAGE}</p>
                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={() => campusesQuery.refetch()}
                    >
                      Try again
                    </button>
                  </div>
                )}
                {!campusesQuery.isLoading &&
                  !campusesQuery.isError &&
                  campusOptions.length === 0 && (
                    <p className="error-message" role="status">
                      No campuses are available right now.
                    </p>
                  )}
                {errors.campus && (
                  <p className="error-message" id="staff-e-campus">
                    {errors.campus}
                  </p>
                )}
              </div>

              {mode === "incident" && titleField}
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
                      {...invalidProps({
                        errors,
                        field: "required_by",
                        idPrefix: "staff-e",
                      })}
                    />
                  </div>
                  {errors.required_by && (
                    <p className="error-message" id="staff-e-required_by">
                      {errors.required_by}
                    </p>
                  )}
                </div>
              )}

              {mode === "service" && (
                <ServiceFormFields
                  key={selectedService?.id ?? "no-service"}
                  fields={serviceFields}
                  values={formData.service_details ?? {}}
                  errors={serviceFieldErrors}
                  attachments={formData.attachments}
                  filesByField={serviceFieldFiles}
                  onChange={handleServiceFieldChange}
                  onFileChange={handleServiceFieldFileChange}
                />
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
                    {...invalidProps({
                      errors,
                      field: "location",
                      idPrefix: "staff-e",
                    })}
                  />
                </div>
                {errors.location && (
                  <p className="error-message" id="staff-e-location">
                    {errors.location}
                  </p>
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
                    {...invalidProps({
                      errors,
                      field: "description",
                      idPrefix: "staff-e",
                    })}
                  />
                  <span className="char-counter">{charCount}/1000</span>
                </div>
                {errors.description && (
                  <p className="error-message" id="staff-e-description">
                    {errors.description}
                  </p>
                )}
              </div>

              <AttachmentUpload
                files={formData.attachments}
                onChange={handleAttachmentsChange}
                serverError={attachmentError}
                onDismissError={() => setAttachmentError(null)}
              />
            </>
          )}

          {/* Submit: the arrows lead the way through the parts, so only part 2 sends. */}
          {part === 2 && (
            <div className="submit-container">
              <button
                type="submit"
                className="submit-button"
                disabled={submitting}
              >
                <span className="submit-label">
                  {submitting ? "Sending…" : copy.submitLabel}
                </span>
                <span className="submit-icon" aria-hidden="true">
                  <Send size={18} />
                </span>
              </button>
            </div>
          )}

          {/* One step either way, in the bottom-right corner of the card. */}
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
        </form>
      </div>

      <Modal open={successOpen} onClose={closeSuccess} variant="center">
        <div className="form-success">
          <button
            type="button"
            className="form-success__close"
            onClick={closeSuccess}
            aria-label="Close success message"
          >
            <X size={18} aria-hidden="true" />
          </button>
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

export default ReportFormStaff;
