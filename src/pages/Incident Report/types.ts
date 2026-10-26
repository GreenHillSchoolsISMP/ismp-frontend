
export interface IncidentFormData {
  title: string;
  subcategory: string;
  campus: string;
  location: string;
  description: string;
  attachments: File[];
}

export interface IncidentFormErrors {
  title?: string;
  subcategory?: string;
  location?: string;
  description?: string;
}

export type IncidentFormField = keyof IncidentFormData;

/** The questions of the guided report form, in the order they are asked. */
export type IncidentFormStep =
  | "title"
  | "subcategory"
  | "location"
  | "description"
  | "attachments";