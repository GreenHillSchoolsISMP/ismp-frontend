
export interface IncidentFormData {
  title: string;
  /**
   * Incident mode: the backend category id.
   * Service mode: the backend service id.
   */
  category: string;
  /**
   * Incident mode: the backend incident subcategory id.
   * Service mode: the backend service subcategory id ("" when the department
   * has none).
   */
  subcategory: string;
  /** Service mode: the service the requester typed when "Other" is chosen. */
  service_other?: string;
  /** Service mode: the department id the request is filed under. */
  department?: string;
  /** Backend campus id. */
  campus: string;
  /** Specific school within the selected campus. */
  school: string;
  location: string;
  /** Optional local date-time requested for service fulfilment. */
  required_by: string;
  description: string;
  attachments: File[];
  service_details?: Record<
    string,
    string | number | boolean | (string | number | boolean)[] | null
  >;
}

export interface IncidentFormErrors {
  title?: string;
  category?: string;
  subcategory?: string;
  service_other?: string;
  campus?: string;
  school?: string;
  location?: string;
  required_by?: string;
  description?: string;
}

export type IncidentFormField = keyof IncidentFormData;

/** The questions of the guided report form, in the order they are asked. */
export type IncidentFormStep =
  | "title"
  /** Service mode only: the service dropdown (stored in `category`). */
  | "category"
  /** Incident mode only: the department subcategory dropdown. */
  | "subcategory"
  | "location"
  | "description"
  | "attachments";