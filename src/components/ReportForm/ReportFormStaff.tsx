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
  CheckCircle2,
  ClipboardList,
  FileText,
  Layers,
  ListChecks,
  MapPin,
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
  useSchools,
  useServiceSubcategories,
  useServiceTitleOptions,
} from "../../hooks/useCatalogue";
import { toApiError } from "../../api/client";
import { getInitials } from "../../context/UserContext";
import { Modal } from "../../components/Modal";
import { StaffLogo } from "../../components/StaffLogo";
import { FormStepper, type StepInfo } from "./parts/FormStepper";
import { StepNav } from "./parts/StepNav";
import { AttachmentUpload } from "./parts/AttachmentUpload";
import { StaffReviewModal } from "./parts/StaffReviewModal";
import { ServiceFormFields } from "./parts/ServiceFormFields";
import { BookingAvailabilityNotice } from "./parts/BookingAvailabilityNotice";
import { useBookingAvailability } from "../../hooks/useBookingAvailability";
import { CategoryMenu } from "./parts/CategoryMenu";
import { SelectField } from "./parts/SelectField";
import { DateTimeAmPm } from "./parts/DateTimeAmPm";
import { invalidProps } from "./parts/fieldState";
import {
  OTHER_INCIDENT_TITLE,
  OTHER_INCIDENT_TITLE_LABEL,
} from "./incidentTitles";
import {
  collectStepErrors,
  firstErrorInStep,
  firstIncompleteStep,
  shortFieldMessage,
  type FormMode,
  type FormStep,
} from "./validation";
import {
  collectServiceFieldErrors,
  formatServiceAnswer,
  getServiceFormFields,
  OTHER_SERVICE,
  OTHER_SUBCATEGORY,
  paginateServiceFields,
  type ServiceDetailValue, 
  collectWindowErrors,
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
  service_other: "",
  campus: "",
  school: "",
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
  /** What the description box suggests writing. */
  descriptionPlaceholder: string;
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
    descriptionPlaceholder:
      "Please describe what happened, including relevant details...",
    successTitle: "Incident Submitted Successfully",
    successBody:
      "Your incident has been logged and routed to the right department.",
  },
  service: {
    heading: "Request Service",
    subtitle:
      "Tell us what you need and we will schedule it with the department.",
    titleLabel: "Service Title",
    titlePlaceholder: "Select a service title",
    categoryLabel: "Service",
    categoryPlaceholder: "Select a service",
    subcategoryLabel: "Subcategory",
    subcategoryPlaceholder: "Select a subcategory",
    submitLabel: "Submit Request",
    descriptionPlaceholder:
      "Describe what you need, such as quantities, purpose or anything the team should know...",
    successTitle: "Request Received!",
    successBody: "Your request has been received and will be handled shortly.",
  },
};

/** An incident is always asked in these three steps. */
const INCIDENT_STEPS: readonly StepInfo[] = [
  { label: "What happened", icon: ClipboardList },
  { label: "Where", icon: MapPin },
  { label: "Details", icon: FileText },
];

/** The field that takes the caret when a step opens. */
const FIRST_FIELD: Record<FormMode, Record<number, string>> = {
  incident: { 1: "subcategory", 2: "campus", 3: "description" },
  service: { 1: "category", 2: "campus" },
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
  // Service mode: the department's service subcategories. When there are none,
  // the subcategory step is skipped and every service is offered at once.
  const serviceSubcategoriesQuery = useServiceSubcategories(
    mode === "service" ? activeDepartmentId : undefined
  );
  const hasServiceSubcategories =
    mode === "service" && serviceSubcategoriesQuery.subcategories.length > 0;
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
  /** Incident reports are read back once more before they are sent. */
  const [reviewOpen, setReviewOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const [serviceFieldErrors, setServiceFieldErrors] = useState<
    Record<string, string>
  >({});
  const [serviceFieldFiles, setServiceFieldFiles] = useState<
    Record<string, File>
  >({});
  /** The form is asked in three steps; step 1 opens first. */
  const [step, setStep] = useState<FormStep>(1);
  /** Field to focus once the next step renders; null lands on its first field. */
  const focusAfterRender = useRef<string | null>(null);
  /** What the live region reads out after a step change. */
  const [stepNotice, setStepNotice] = useState("");

  /* ------------------------------------------------------- derived dropdowns */
  // Service mode still needs a "category" select (the list of services);
  // incident mode has no such field any more.
  /**
   * The services on offer. With subcategories, only the chosen subcategory's
   * services are shown (none until one is picked); without, all of them.
   */
  const serviceChoices = useMemo(() => {
    if (mode !== "service") return [];
    if (!hasServiceSubcategories) return servicesQuery.services;
    if (!formData.subcategory) return [];
    return servicesQuery.services.filter(
      (service) => String(service.service_subcategory ?? "") === formData.subcategory
    );
  }, [mode, hasServiceSubcategories, formData.subcategory, servicesQuery.services]);
  const options: Option[] = useMemo(
    () =>
      serviceChoices.map((service) => ({
        value: String(service.id),
        label: service.name,
      })),
    [serviceChoices]
  );
  /** True while "Other" is the chosen service and its name is typed in. */
  const otherServiceChosen =
    mode === "service" && formData.category === OTHER_SERVICE;
  /** "Other" in the subcategory list: the service is typed in instead. */
  const otherSubcategoryChosen =
    mode === "service" && formData.subcategory === OTHER_SUBCATEGORY;
  const selectedService = otherServiceChosen
    ? undefined
    : servicesQuery.services.find(
        (service) => String(service.id) === formData.category
      );
  const serviceFields = useMemo(
    () => getServiceFormFields(selectedService),
    [selectedService]
  );
  /** Is the item and time the request asks for already booked? */
  const { availability } = useBookingAvailability({
    enabled: mode === "service" && !otherServiceChosen,
    service: selectedService?.id ?? null,
    campus: formData.campus,
    title: formData.title,
    details: formData.service_details ?? {},
  });
  const bookingTaken = availability.checked && availability.status === "taken";
  /**
   * A service's questions are shown a few at a time, each page its own step,
   * so no step is long enough to need scrolling.
   */
  const questionPages = useMemo(
    () => (mode === "service" ? paginateServiceFields(serviceFields) : []),
    [mode, serviceFields]
  );
  const steps = useMemo<readonly StepInfo[]>(() => {
    if (mode === "incident") return INCIDENT_STEPS;
    return [
      { label: "Your request", icon: ClipboardList },
      { label: "Where & when", icon: CalendarClock },
      ...questionPages.map((_page, index) => ({
        label: questionPages.length > 1 ? `Details ${index + 1}` : "Details",
        icon: ListChecks,
      })),
      { label: "Description", icon: FileText },
    ];
  }, [mode, questionPages]);
  const lastStep = steps.length;
  /** The page of service questions this step shows, if it is one. */
  const questionPageAt = (at: FormStep) =>
    mode === "service" && at >= 3 && at < lastStep
      ? questionPages[at - 3]
      : undefined;
  /** The validators know three steps; the last step is always their third. */
  const validationStepOf = (at: FormStep) =>
    at === lastStep ? 3 : at <= 2 ? at : 0;
  const stepOfValidation = (at: FormStep) => (at === 3 ? lastStep : at);
  /** Service mode waits for a subcategory before it lists services. */
  const waitingForSubcategory =
    hasServiceSubcategories && !formData.subcategory;
  /** What the validators need to know beyond the typed answers. */
  const validationValues = useMemo(
    () => ({ ...formData, subcategoryRequired: hasServiceSubcategories }),
    [formData, hasServiceSubcategories]
  );

  const optionsLoading =
    mode === "service"
      ? servicesQuery.isLoading || serviceSubcategoriesQuery.isLoading
      : subcategoriesQuery.isLoading;

  // Incident titles are supplied by the backend for the selected subcategory.
  const incidentTitles = useIncidentTitleOptions(
    mode === "incident" ? formData.subcategory : undefined,
    { allowFallback: false }
  );
  // Service titles follow the selected service, the same way incident titles
  // follow the selected subcategory.
  // A service the requester typed has no stored titles, so nothing is fetched.
  const serviceTitles = useServiceTitleOptions(
    mode === "service" && !otherServiceChosen ? formData.category : undefined
  );
  const titleQuery = mode === "incident" ? incidentTitles : serviceTitles;
  const titleChoices = titleQuery.titles;
  /** The answer the title list depends on: a subcategory or a service. */
  const titleParent =
    mode === "incident" ? formData.subcategory : formData.category;

  const titlePlaceholder = copy.titlePlaceholder;

  const campusOptions = campusesQuery.options;
  const schoolsQuery = useSchools(formData.campus || undefined);
  const schoolOptions = schoolsQuery.options;

  useEffect(() => {
    if (
      !formData.campus ||
      schoolsQuery.isFetching ||
      schoolsQuery.isError ||
      schoolsQuery.schools.length !== 1
    ) {
      return;
    }
    const schoolId = String(schoolsQuery.schools[0].id);
    setFormData((previous) =>
      previous.campus === formData.campus && !previous.school
        ? { ...previous, school: schoolId }
        : previous
    );
  }, [
    formData.campus,
    formData.school,
    schoolsQuery.isError,
    schoolsQuery.isFetching,
    schoolsQuery.schools,
  ]);

  // Land the caret in the first field of the step on screen so keyboard users
  // can start immediately; a validation error from another step wins.
  useEffect(() => {
    const page = questionPageAt(step);
    const firstField =
      mode === "service" && step === 1 && hasServiceSubcategories
        ? "subcategory"
        : page
          ? `service-detail-${page[0].key}`
          : step === lastStep
            ? "description"
            : FIRST_FIELD[mode][step];
    const target = focusAfterRender.current ?? firstField;
    focusAfterRender.current = null;
    focusStaffField(target);
  }, [step]);

  // Changing the service can leave fewer steps than the one on screen.
  useEffect(() => {
    if (step > lastStep) setStep(lastStep);
  }, [step, lastStep]);

  // A team the route resolves wins over a pick made earlier.
  useEffect(() => {
    setPickedDepartment(null);
  }, [department?.id, departmentId]);

  /* ----------------------------------------------------------- event handlers */
  const handleChange = (
    e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    const pickingTitle =
      name === "title" && e.target instanceof HTMLSelectElement;

    // "Others" opens the free-text field instead of answering the title; the
    // title counts once something is typed there.
    if (pickingTitle && value === OTHER_INCIDENT_TITLE) {
      setOtherTitleChosen(true);
      setFormData((prev) => ({ ...prev, title: "" }));
      setErrors((prev) => {
        const next = { ...prev };
        delete next.title;
        return next;
      });
      return;
    }
    if (pickingTitle) setOtherTitleChosen(false);

    setFormData((prev) => {
      if (mode === "service" && name === "subcategory") {
        const oldServiceFiles = new Set(Object.values(serviceFieldFiles));
        const changed = value !== prev.subcategory;
        return {
          ...prev,
          subcategory: value,
          // The services belong to the subcategory, so a new one clears the
          // service, its typed name, its title and its answers. "Other" has no
          // listed services, so it goes straight to a typed service.
          ...(changed
            ? {
                category: value === OTHER_SUBCATEGORY ? OTHER_SERVICE : "",
                service_other: "",
                title: "",
                service_details: {},
                attachments: prev.attachments.filter(
                  (file) => !oldServiceFiles.has(file)
                ),
              }
            : {}),
        };
      }
      if (mode === "service" && name === "category") {
        const oldServiceFiles = new Set(Object.values(serviceFieldFiles));
        const changed = value !== prev.category;
        return {
          ...prev,
          category: value,
          // The titles belong to the service, so a new service clears it.
          ...(changed ? { title: "", service_other: "" } : {}),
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
      if (name === "campus") {
        return { ...prev, campus: value, school: "" };
      }
      return { ...prev, [name]: value };
    });

    if (mode === "service" && name === "category") {
      setServiceFieldFiles({});
      setServiceFieldErrors({});
      if (value !== formData.category) setOtherTitleChosen(false);
      setErrors((prev) => {
        const next = { ...prev };
        delete next.title;
        delete next.service_other;
        return next;
      });
    }

    if (name === "campus") {
      setErrors((prev) => {
        const next = { ...prev };
        delete next.campus;
        delete next.school;
        return next;
      });
    }

    if (mode === "service" && name === "subcategory") {
      if (value !== formData.subcategory) {
        setServiceFieldFiles({});
        setServiceFieldErrors({});
        setOtherTitleChosen(false);
      }
      setErrors((prev) => {
        const next = { ...prev };
        delete next.title;
        delete next.category;
        delete next.service_other;
        delete next.subcategory;
        return next;
      });
    }

    if (mode === "incident" && name === "subcategory") {
      if (value !== formData.subcategory) setOtherTitleChosen(false);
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
      title: "",
      subcategory: "",
      category: "",
      service_other: "",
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
      title: undefined,
      subcategory: undefined,
    }));
  };

  /** The required-by date and time is picked with an AM/PM clock. */
  const handleRequiredByChange = (value: string) => {
    setFormData((previous) => ({ ...previous, required_by: value }));
    setErrors((previous) => {
      const next = { ...previous };
      delete next.required_by;
      return next;
    });
  };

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

  /** Switches step and reads the new one out. */
  const goToStep = (next: FormStep) => {
    setStep(next);
    setStepNotice(`Step ${next} of ${steps.length}: ${steps[next - 1].label}`);
  };

  /** "Next": never leaves a step while something on it is still missing. */
  const handleNext = () => {
    if (step >= lastStep) return;

    // A page of service questions checks its own questions.
    const page = questionPageAt(step);
    if (page) {
        const pageErrors = {
        ...collectWindowErrors(page, formData.service_details ?? {}),
        ...collectServiceFieldErrors(page, formData.service_details ?? {}),
      };
      setServiceFieldErrors(pageErrors);
      const firstBad = page.find((field) => pageErrors[field.key]);
      if (firstBad) {
        focusStaffField(`service-detail-${firstBad.key}`);
        return;
      }
      // Something already booked cannot be asked for: the notice says what is free instead.
      if (bookingTaken) return;
      goToStep(step + 1);
      return;
    }

    const checked = validationStepOf(step);
    const found = collectStepErrors(checked, validationValues, mode);
    setErrors(found);
    const first = firstErrorInStep(found, checked, mode);
    if (first) {
      focusStaffField(first);
      return;
    }
    goToStep(step + 1);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (step < lastStep) {
      handleNext();
      return;
    }

    // Going back can empty an earlier step, so sending checks every step.
    const found = {
      ...collectStepErrors(1, validationValues, mode),
      ...collectStepErrors(2, validationValues, mode),
      ...collectStepErrors(3, validationValues, mode),
    };
    setErrors(found);

    const incomplete = firstIncompleteStep(validationValues, mode);
    if (incomplete !== null) {
      const first = firstErrorInStep(found, incomplete, mode);
      const target = stepOfValidation(incomplete);
      if (target !== step) {
        focusAfterRender.current = first ?? null;
        goToStep(target);
      } else if (first) {
        focusStaffField(first);
      }
      return;
    }

    const fieldErrors: Record<string, string> =
      mode === "service"
        ? {
            ...collectWindowErrors(serviceFields, formData.service_details ?? {}),
            ...collectServiceFieldErrors(serviceFields, formData.service_details ?? {}),
          }
        : {};
    setServiceFieldErrors(fieldErrors);
    const firstServiceFieldError = serviceFields.find(
      (field) => fieldErrors[field.key]
    );
    if (firstServiceFieldError) {
      // The question may sit on an earlier page: open that page first.
      const pageIndex = questionPages.findIndex((page) =>
        page.some((field) => field.key === firstServiceFieldError.key)
      );
      const target = pageIndex >= 0 ? 3 + pageIndex : step;
      const fieldId = `service-detail-${firstServiceFieldError.key}`;
      if (target !== step) {
        focusAfterRender.current = fieldId;
        goToStep(target);
      } else {
        focusStaffField(fieldId);
      }
      return;
    }

    // Something already booked cannot be asked for: go back to where it is chosen.
    if (bookingTaken) {
      if (step !== 3) goToStep(3);
      return;
    }

    // Every report and request is read back once more before it is sent.
    setReviewOpen(true);
  };

  /** "Cancel" on the review: the report is given up and the form is left. */
  const handleCancelReview = () => {
    setReviewOpen(false);
    onBack?.();
  };

  /** Sends the report; the answers have already been checked. */
  const sendReport = async () => {
    setReviewOpen(false);
    setSubmitting(true);
    try {
      const submissionData = { ...formData };
      if (mode === "incident") {
        delete submissionData.service_details;
        delete submissionData.service_other;
      } else {
        // A request is filed under the department the requester chose, which
        // can differ from the one the page opened with.
        if (activeDepartmentId) {
          submissionData.department = String(activeDepartmentId);
        }
        submissionData.service_other = otherServiceChosen
          ? (formData.service_other ?? "").trim()
          : "";
        // "Other" is not a real subcategory, so none is sent with the request.
        if (otherSubcategoryChosen) submissionData.subcategory = "";
      }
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
      setStep(1);
      setStepNotice("");
    }  catch (error) {
      const apiError = toApiError(error);
      const schoolMessage = apiError.fields?.school?.[0];
      if (schoolMessage) {
        setErrors((previous) => ({ ...previous, school: schoolMessage }));
        setSubmitError("Please check the selected school and try again.");
        const target = stepOfValidation(2);
        if (target !== step) {
          focusAfterRender.current = "school";
          goToStep(target);
        } else {
          focusStaffField("school");
        }
        return;
      }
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
          // Show the page that holds the first rejected answer.
          const firstKey = Object.keys(detailErrors)[0];
          const pageIndex = questionPages.findIndex((page) =>
            page.some((field) => field.key === firstKey)
          );
          if (pageIndex >= 0 && 3 + pageIndex !== step) {
            focusAfterRender.current = `service-detail-${firstKey}`;
            goToStep(3 + pageIndex);
          }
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

  /** What the review pop-up reads back for a service request. */
  const serviceReviewRows = [
    { label: "Category", value: activeDepartment?.name ?? "" },
    {
      label: "Subcategory",
      value: otherSubcategoryChosen
        ? "Other"
        : (serviceSubcategoriesQuery.options.find(
            (option) => option.value === formData.subcategory
          )?.label ?? ""),
    },
    {
      label: "Service",
      value: otherServiceChosen
        ? `Other: ${(formData.service_other ?? "").trim()}`
        : (selectedService?.name ?? ""),
    },
    { label: "Request title", value: formData.title.trim() },
    {
      label: "Campus",
      value:
        campusOptions.find((option) => option.value === formData.campus)
          ?.label ?? "Not chosen",
    },
    {
      label: "School",
      value:
        schoolOptions.find((option) => option.value === formData.school)
          ?.label ?? "Not chosen",
    },
    {
      label: "Required by",
      value: formData.required_by
        ? new Date(formData.required_by).toLocaleString()
        : "",
    },
    ...serviceFields.map((field) => ({
      label: field.label,
      value: formatServiceAnswer(field, formData.service_details?.[field.key]),
    })),
    { label: "Description", value: formData.description.trim() },
  ].filter((row) => row.value);

  /** What the review pop-up reads back for an incident. */
  const incidentReviewRows = [
    {
      label: "Category",
      value: activeDepartment?.name ?? "",
    },
    {
      label: "Subcategory",
      value:
        subcategoriesQuery.options.find(
          (option) => option.value === formData.subcategory
        )?.label ?? "Not chosen",
    },
    { label: "Incident title", value: formData.title.trim() },
    {
      label: "Campus",
      value:
        campusOptions.find((option) => option.value === formData.campus)
          ?.label ?? "Not chosen",
    },
    {
      label: "School",
      value:
        schoolOptions.find((option) => option.value === formData.school)
          ?.label ?? "Not chosen",
    },
    { label: "Location", value: formData.location.trim() },
    { label: "Description", value: formData.description.trim() },
  ].filter((row) => row.value);
  const reviewRows =
    mode === "service" ? serviceReviewRows : incidentReviewRows;

  const closeSuccess = () => {
    setSuccessOpen(false);
    setCreatedTicket(null);
  };

  const finishAndClose = () => {
    closeSuccess();
    onFinish?.();
  };

  /**
   * The title is a dropdown in both modes: incident titles follow the chosen
   * subcategory, service titles follow the chosen service. "Others" opens a
   * free-text box when none of the listed titles fits.
   */
  const otherTitlePlaceholder =
    mode === "incident"
      ? "Type the incident title"
      : "Type the service title, e.g. extra chairs for assembly";
  const titleKind = mode === "incident" ? "incident" : "service";

  const titleField = (
    <div className="form-group">
      <label htmlFor="title" className="form-label">
        {copy.titleLabel} <span className="required-asterisk">*</span>
      </label>
      {/* A service the requester typed has no stored titles: type the title. */}
      {otherServiceChosen ? (
        <div className="input-wrapper field-box">
          <span className="input-icon">
            <FileText size={18} />
          </span>
          <input
            id="title"
            name="title"
            type="text"
            value={formData.title}
            onChange={handleChange}
            placeholder={otherTitlePlaceholder}
            aria-label={`Your ${titleKind} title`}
            className={`form-input ${errors.title ? "has-error" : ""}`}
            {...invalidProps({ errors, field: "title", idPrefix: "staff-e" })}
          />
        </div>
      ) : (
      <SelectField
        id="title"
        name="title"
        icon={<Layers size={16} />}
        value={otherTitleChosen ? OTHER_INCIDENT_TITLE : formData.title}
        onChange={handleChange}
        {...invalidProps({ errors, field: "title", idPrefix: "staff-e" })}
      >
        <option value="">
          {optionsLoading || titleQuery.isLoading
            ? "Loading…"
            : !titleParent
              ? mode === "incident"
                ? "Select a subcategory first"
                : "Select a service first"
              : titleChoices.length
                ? titlePlaceholder
                : `No ${titleKind} titles available`}
        </option>
        {titleChoices.map((text) => (
          <option key={text} value={text}>
            {text}
          </option>
        ))}
        {titleParent && (
          <option value={OTHER_INCIDENT_TITLE}>
            {OTHER_INCIDENT_TITLE_LABEL}
          </option>
        )}
      </SelectField>
      )}
      {!otherServiceChosen && otherTitleChosen && (
        <div className="input-wrapper field-box">
          <span className="input-icon">
            <FileText size={18} />
          </span>
          <input
            id="title-other"
            name="title"
            type="text"
            value={formData.title}
            onChange={handleChange}
            placeholder={otherTitlePlaceholder}
            aria-label={`Your ${titleKind} title`}
            className={`form-input ${errors.title ? "has-error" : ""}`}
            {...invalidProps({ errors, field: "title", idPrefix: "staff-e" })}
          />
        </div>
      )}
      {errors.title && (
        <p className="error-message" id="staff-e-title">
          {errors.title}
        </p>
      )}
      {titleQuery.isError && (
        <div className="form-load-error" role="alert">
          <p>{LOAD_ERROR_MESSAGE}</p>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => titleQuery.refetch()}
          >
            Try again
          </button>
        </div>
      )}
      {titleQuery.enabled &&
        !titleQuery.isLoading &&
        !titleQuery.isError &&
        titleChoices.length === 0 && (
          <p className="error-message" role="status">
            {mode === "incident"
              ? "No incident titles are available for this subcategory right now."
              : "No titles are listed for this service. Choose Others to type your own."}
          </p>
        )}
    </div>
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
          <circle cx="1044" cy="46" r="6" fill="#2a9d68" />
          <circle cx="782" cy="158" r="7" fill="#2a9d68" />
          <circle cx="900" cy="84" r="5" fill="#8EC5FF" />
          <circle cx="470" cy="178" r="4" fill="#8EC5FF" />
          <circle cx="300" cy="150" r="4" fill="#2a9d68" />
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
            flow={mode}
            onPick={handleDepartmentChange}
            listLabel="Report under a different category"
          />
        </div>

        <FormStepper steps={steps} current={step} onSelect={goToStep} />

        {/* Read out when the form changes step. */}
        <p className="sr-only" aria-live="polite" data-testid="step-announcement">
          {stepNotice}
        </p>

        <form onSubmit={handleSubmit} className="incident-form" noValidate>
          {submitError && (
            <p className="error-message" role="alert">
              {submitError}
            </p>
          )}

          <div className="fs-step" key={step}>
            {step === 1 && (
              <>
              {/*
                Service subcategory (service mode only). Skipped when the
                department has none; otherwise one must be chosen before the
                services under it are listed.
              */}
              {mode === "service" && hasServiceSubcategories && (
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
                    {...invalidProps({
                      errors,
                      field: "subcategory",
                      idPrefix: "staff-e",
                    })}
                  >
                    <option value="">{copy.subcategoryPlaceholder}</option>
                    {serviceSubcategoriesQuery.options.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                    {!serviceSubcategoriesQuery.isLoading && (
                      <option value={OTHER_SUBCATEGORY}>Other</option>
                    )}
                  </SelectField>
                  {errors.subcategory && (
                    <p className="error-message" id="staff-e-subcategory">
                      {errors.subcategory}
                    </p>
                  )}
                </div>
              )}
              {mode === "service" && serviceSubcategoriesQuery.isError && (
                <div className="form-load-error" role="alert">
                  <p>{LOAD_ERROR_MESSAGE}</p>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => serviceSubcategoriesQuery.refetch()}
                  >
                    Try again
                  </button>
                </div>
              )}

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
                    disabled={
                      optionsLoading ||
                      waitingForSubcategory ||
                      otherSubcategoryChosen
                    }
                    {...invalidProps({ errors, field: "category", idPrefix: "staff-e" })}
                  >
                    <option value="">
                      {optionsLoading
                        ? "Loading…"
                        : waitingForSubcategory
                          ? "Select a subcategory first"
                          : options.length
                            ? copy.categoryPlaceholder
                            : "No services available"}
                    </option>
                    {options.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                    {!waitingForSubcategory && !optionsLoading && (
                      <option value={OTHER_SERVICE}>Other</option>
                    )}
                  </SelectField>
                  {otherServiceChosen && (
                    <div className="input-wrapper field-box">
                      <span className="input-icon">
                        <FileText size={18} />
                      </span>
                      <input
                        id="service_other"
                        name="service_other"
                        type="text"
                        value={formData.service_other ?? ""}
                        onChange={handleChange}
                        maxLength={200}
                        placeholder="Type the service you need"
                        aria-label="The service you need"
                        className={`form-input ${
                          errors.service_other ? "has-error" : ""
                        }`}
                        {...invalidProps({
                          errors,
                          field: "service_other",
                          idPrefix: "staff-e",
                        })}
                      />
                    </div>
                  )}
                  {errors.service_other && (
                    <p className="error-message" id="staff-e-service_other">
                      {errors.service_other}
                    </p>
                  )}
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
                    !waitingForSubcategory &&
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

              {titleField}
              </>
            )}

            {step === 2 && (
              <>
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

              <div className="form-group">
                <label htmlFor="school" className="form-label">
                  School
                </label>
                <SelectField
                  id="school"
                  name="school"
                  icon={<Building2 size={16} />}
                  value={formData.school}
                  onChange={handleChange}
                  disabled={
                    !formData.campus ||
                    schoolsQuery.isFetching ||
                    schoolsQuery.isError
                  }
                  {...invalidProps({ errors, field: "school", idPrefix: "staff-e" })}
                >
                  <option value="">
                    {!formData.campus
                      ? "Select a campus first"
                      : schoolsQuery.isLoading || schoolsQuery.isFetching
                        ? "Loading schools…"
                        : "Select a school"}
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
                      className="btn btn-ghost"
                      onClick={() => schoolsQuery.refetch()}
                    >
                      Try again
                    </button>
                  </div>
                )}
                {formData.campus &&
                  !schoolsQuery.isLoading &&
                  !schoolsQuery.isFetching &&
                  !schoolsQuery.isError &&
                  !schoolOptions.length && (
                  <p className="error-message" role="status">
                    No schools are available for this campus.
                  </p>
                )}
                {errors.school && (
                  <p className="error-message" id="staff-e-school">
                    {errors.school}
                  </p>
                )}
              </div>

              {/* Location: incidents only */}
              {mode === "incident" && (
              <div className="form-group">
                <label htmlFor="location" className="form-label">
                  Location <span className="required-asterisk">*</span>
                </label>
                <div className="input-wrapper field-box">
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
              )}

              {mode === "service" && (
                <div className="form-group">
                  <label htmlFor="required_by" className="form-label">
                    Required by (optional)
                  </label>
                  <DateTimeAmPm
                    id="required_by"
                    groupLabel="Required by"
                    value={formData.required_by}
                    min={toLocalDateTimeValue(new Date())}
                    onChange={handleRequiredByChange}
                    invalid={Boolean(errors.required_by)}
                    describedBy={
                      errors.required_by ? "staff-e-required_by" : undefined
                    }
                    clearable
                  />
                  {errors.required_by && (
                    <p className="error-message" id="staff-e-required_by">
                      {errors.required_by}
                    </p>
                  )}
                </div>
              )}

              </>
            )}

            {/* A page of the service's own questions (service mode only). */}
            {questionPageAt(step) && <BookingAvailabilityNotice availability={availability} />}
            {questionPageAt(step) && (
              <ServiceFormFields
                key={`${selectedService?.id ?? "no-service"}-${step}`}
                fields={questionPageAt(step) ?? []}
                values={formData.service_details ?? {}}
                errors={serviceFieldErrors}
                attachments={formData.attachments}
                filesByField={serviceFieldFiles}
                onChange={handleServiceFieldChange}
                onFileChange={handleServiceFieldFileChange}
              />
            )}

            {step === lastStep && step >= 3 && (
              <>
              <BookingAvailabilityNotice availability={availability} />
              {/* Description */}
              <div className="form-group">
                <label htmlFor="description" className="form-label">
                  Description <span className="required-asterisk">*</span>
                </label>
                <div className="input-wrapper field-box input-wrapper-textarea">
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
                    placeholder={copy.descriptionPlaceholder}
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
                photosOnly={mode === "incident"}
              />
              </>
            )}
          </div>

          <StepNav
            step={step}
            last={lastStep}
            onBack={() => goToStep(step - 1)}
            onNext={handleNext}
            nextBlocked={bookingTaken ? "This time is already booked. Choose another time." : undefined}
            submitLabel={copy.submitLabel}
            submitting={submitting}
          />
        </form>
      </div>

      <StaffReviewModal
        open={reviewOpen}
        title={mode === "service" ? "Review your request" : "Review your report"}
        attachmentsLabel={mode === "service" ? "Attachments" : "Photos"}
        rows={reviewRows}
        attachments={formData.attachments}
        sending={submitting}
        submitLabel={copy.submitLabel}
        onEdit={() => setReviewOpen(false)}
        onCancel={handleCancelReview}
        onSubmit={() => void sendReport()}
      />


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