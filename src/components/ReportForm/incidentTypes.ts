export interface IncidentType {
  subcategory: string;
  title: string;
}

interface DepartmentIncidentTypes {
  departments: readonly string[];
  types: readonly IncidentType[];
}

const DEPARTMENT_INCIDENT_TYPES: readonly DepartmentIncidentTypes[] = [
  {
    departments: ["ict", "information and communication technology"],
    types: [
      {
        subcategory: "Campus Outage",
        title:
          "Entire campus internet down, core switch failure, SIS/ERP down during exams/billing",
      },
      {
        subcategory: "Classroom Tech Failure",
        title:
          "Smartboard, projector, or teacher PC offline during scheduled classes",
      },
      {
        subcategory: "Individual Hardware",
        title:
          "Single staff laptop faulty, printer jam, mouse/keyboard replacement",
      },
      {
        subcategory: "Access/ Software Provisioning",
        title:
          "Routine password resets, standard software install, new email account setup",
      },
    ],
  },
  {
    departments: ["facilities", "facilities management"],
    types: [
      {
        subcategory: "Critical Utility Breakdown",
        title:
          "Total power outage, burst pipe flooding classrooms/labs, sewage backup",
      },
      {
        subcategory: "Health & Structural Hazard",
        title: "Broken window in classroom, AC failure in server room, Infirmary issues",
      },
      {
        subcategory: "Routine Maintenance/ Repair",
        title: "Blown lightbulbs in hallway, door hinge repair, desk/chair wobbles",
      },
      {
        subcategory: "Minor Aesthetic Requests",
        title:
          "Wall touch-up painting, bulletin board mounting, non-essential furniture relocation",
      },
    ],
  },
  {
    departments: ["security"],
    types: [
      {
        subcategory: "Active Safety Breach",
        title: "Unauthorised intruder, perimeter breach, fire alarm trigger",
      },
      {
        subcategory:
          "Electronic Access Failure (usually caused by loss of electricity)",
        title: "Campus main gate barrier failure, RFID keycard system down for dorms/labs",
      },
      {
        subcategory: "Parking Management",
        title:
          "Vehicle blocking emergency fire route, unauthorised bus bay parking, minor lot scrape.",
      },
      {
        subcategory: "Crime Scene Management",
        title: "Stolen personal or school property, missing bike, lost wallet review",
      },
    ],
  },
  {
    departments: ["transport"],
    types: [
      {
        subcategory: "Active Transit Breakdown",
        title:
          "School bus breakdown with students on route, active vehicle collision",
      },
      {
        subcategory: "Scheduled Run Unavailability",
        title:
          "Designated route driver absent without cover, vehicle fails morning pre-trip check",
      },
      {
        subcategory: "Fleet Maintenance/ Repair",
        title:
          "Scheduled oil change, brake pad wear, tire replacement, repair on idle bus",
      },
      {
        subcategory: "Route & Schedule Changes",
        title: "Parent request for bus stop alteration, field trip bus booking for next month",
      },
    ],
  },
  {
    departments: ["student affairs", "student life"],
    types: [
      {
        subcategory: "Student Health / Crisis",
        title: "Medical emergency, missing student, severe safeguarding or bullying disclosure",
      },
      {
        subcategory: "Disciplinary & Behaviour Case",
        title: "Student conduct escalation, parent conference scheduling for infractions",
      },
      {
        subcategory: "Welfare Inquiries & Requests",
        title: "Locker allocation, student ID replacement, general club/activity inquiries",
      },
    ],
  },
  {
    departments: ["administration"],
    types: [
      {
        subcategory: "Core Exam / Academic Blocker",
        title: "Missing national exam papers, critical courier failure",
      },
      {
        subcategory: "Executive Meeting Logistics",
        title:
          "Boardroom VC system failure right before trustee/board meeting, VIP event setup",
      },
      {
        subcategory: "Document Processing & Records",
        title: "Official transcript request, certifying letters, central archiving retrieval",
      },
      {
        subcategory: "General Office Supplies",
        title: "Restocking letterheads, toner cartridge requisition, meeting room booking",
      },
    ],
  },
  {
    departments: ["hr", "human resources", "human resource"],
    types: [
      {
        subcategory: "Payroll/ Contract Blocker",
        title: "Entire monthly payroll run locked/failing on disbursement day",
      },
      {
        subcategory: "Physical altercation",
        title: "Corporal punishment of students/altercation with staff",
      },
      {
        subcategory: "Accidents (on/off campus)",
        title: "Accidents (on/off campus)",
      },
      {
        subcategory: "Onboarding/ Covering",
        title: "New teacher, teacher absence without coverage",
      },
      {
        subcategory: "Staff Disciplinary/ Grievance/ Lack of compliance",
        title:
          "Formal workplace grievance filed, contract variation question, leave dispute",
      },
      {
        subcategory: "Routine Inquiries & Records",
        title:
          "Employment verification letter, leave balance query, medical insurance card update",
      },
    ],
  },
  {
    departments: ["marketing", "marketing and communication", "communications"],
    types: [
      {
        subcategory: "Severe Brand / PR Emergency",
        title:
          "Viral negative social media post, press arriving on campus regarding incident, major media misquote.",
      },
      {
        subcategory: "Escalated Parent Relations",
        title:
          "Parents threatening legal or public action over unresolved complaints (academic, matron care, segregation).",
      },
      {
        subcategory: "Digital Platform Outage",
        title:
          "Public website down during open enrolment week, bulk parent SMS notification gateway offline.",
      },
    ],
  },
  {
    departments: ["boarding", "boarding and pastoral", "pastoral"],
    types: [
      {
        subcategory: "Residential Emergency",
        title:
          "Nighttime dormitory fire, missing boarder after curfew, suspected outbreak of illness in dorms.",
      },
      {
        subcategory: "Living Condition Failure",
        title:
          "Complete loss of water/power in dormitories, broken exterior dormitory security door/lock, sewer leak.",
      },
      {
        subcategory: "Pastoral & Matron Care Issue",
        title:
          "Parent complaint regarding matron neglect, unsanitary dorm conditions, missing student laundry batch.",
      },
      {
        subcategory: "Boarder Welfare / Conflict",
        title: "Dorm room disputes, broken bed frame, faulty personal locker in boarding room.",
      },
    ],
  },
];

function normalise(value: string): string {
  return value.trim().toLocaleLowerCase().replace(/&/g, "and").replace(/\s+/g, " ");
}

export function incidentTypesForDepartment(
  departmentName: string
): readonly IncidentType[] {
  const department = normalise(departmentName);
  return (
    DEPARTMENT_INCIDENT_TYPES.find((entry) =>
      entry.departments.some((name) => normalise(name) === department)
    )?.types ?? []
  );
}

export function sameIncidentSubcategory(left: string, right: string): boolean {
  return normalise(left) === normalise(right);
}
