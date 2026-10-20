
export interface IncidentFormData {
  title: string;
  /**
   * Incident mode: the backend category id.
   * Service mode: the backend service id.
   */
  category: string;
  /** Incident mode only: the backend subcategory id. */
  subcategory: string;
  /** Backend campus id. */
  campus: string;
  location: string;
  description: string;
  attachments: File[];
}

export interface IncidentFormErrors {
  title?: string;
  category?: string;
  subcategory?: string;
  campus?: string;
  location?: string;
  description?: string;
}

export type IncidentFormField = keyof IncidentFormData;