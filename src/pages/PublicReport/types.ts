/** The five required details of a report, plus the GPS reading behind Location. */
export interface ReportDraft {
  /** The incident title, exactly as the person typed it. */
  title: string;
  /** Subcategory id from `GET /api/v1/departments/<id>/subcategories/`. */
  subcategory: string;
  /** Campus id from `GET /api/v1/campuses/`. */
  campus: string;
  /** Specific school within the selected campus. */
  school: string;
  /** Free text place, optionally prefixed with a GPS reading. */
  location: string;
  /** What happened, in the reporter's own words. */
  description: string;
  latitude?: number;
  longitude?: number;
  /** Accuracy in metres, as reported by the browser. */
  accuracy?: number;
}

/** A required detail of the report. */
export type ReportField =
  | 'title'
  | 'subcategory'
  | 'campus'
  | 'school'
  | 'location'
  | 'description';

/** Field-level problems, shown under the matching input. */
export const EMPTY_REPORT_DRAFT: ReportDraft = {
  title: '',
  subcategory: '',
  campus: '',
  school: '',
  location: '',
  description: '',
};
