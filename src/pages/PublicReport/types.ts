/** The five required details of a report, plus the GPS reading behind "where". */
export interface ReportDraft {
  /** Subcategory id from `GET /api/v1/departments/<id>/subcategories/`. */
  subcategoryId: string;
  /** Campus id from `GET /api/v1/campuses/`. */
  campusId: string;
  /** Free text place, optionally prefixed with a GPS reading. */
  where: string;
  /** Local datetime string from the `datetime-local` input. */
  when: string;
  /** What happened, in the reporter's own words. */
  description: string;
  latitude?: number;
  longitude?: number;
  /** Accuracy in metres, as reported by the browser. */
  accuracy?: number;
}

/** A required detail of the report. */
export type ReportField =
  | 'subcategory'
  | 'campus'
  | 'where'
  | 'when'
  | 'description';

/** Field-level problems, shown under the matching input. */
export type ReportErrors = Partial<Record<ReportField, string>>;

export const EMPTY_REPORT_DRAFT: ReportDraft = {
  subcategoryId: '',
  campusId: '',
  where: '',
  when: '',
  description: '',
};
