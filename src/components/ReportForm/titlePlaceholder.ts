/**
 * The example incident title each team's reporters should follow.
 *
 * Kept apart from the forms so the staff form and the public form offer the
 * very same example for the same department.
 */

const INCIDENT_TITLE_PLACEHOLDERS: { pattern: RegExp; text: string }[] = [
  {
    pattern: /ict|information|technology/i,
    text: "e.g. Campus outage, Classroom failure, Individual hardware",
  },
  {
    pattern: /facilit/i,
    text: "e.g. Critical Utility breakdown, Health and structural Hazards, Routine and maintenance/Repair",
  },
  {
    pattern: /security/i,
    text: "e.g. Active Safety Breach, Electronic Access Failure (usually caused by loss of electricity), Parking Management, Crime Scene Management",
  },
  {
    pattern: /transport/i,
    text: "e.g. Active Transit Breakdown, Scheduled Run Unavailability, Fleet Maintenance/Repair, Route & Schedule Changes",
  },
  {
    pattern: /student/i,
    text: "e.g. Student Health / Crisis, Disciplinary & Behaviour Case, Welfare Inquiries & Requests",
  },
  {
    pattern: /admin/i,
    text: "e.g. Core Exam / Academic Blocker, Executive Meeting Logistics, Document Processing & Records, General Office Supplies",
  },
  {
    pattern: /\bhr\b|human resources?/i,
    text: "e.g. Payroll/ Contract Blocker, Physical altercation, Accidents (on/off campus), Onboarding/ Covering, Staff Disciplinary/ Grievance/ Lack of compliance, Routine Inquiries & Records",
  },
  {
    pattern: /marketing|strateg/i,
    text: "e.g. Severe Brand / PR Emergency, Escalated Parent Relations, Digital Platform Outage",
  },
  {
    pattern: /pastoral|boarding/i,
    text: "e.g. Residential Emergency, Living Condition Failure, Pastoral & Matron Care Issue",
  },
];

/**
 * The example title a team's incidents should look like. Shared by both forms,
 * so a reporter sees exactly what a member of staff sees.
 */
export function incidentTitlePlaceholder(departmentName: string): string {
  return (
    INCIDENT_TITLE_PLACEHOLDERS.find(({ pattern }) =>
      pattern.test(departmentName)
    )?.text ?? "Please describe what happened, including relevant details..."
  );
}
