import type { DepartmentDto } from "../api/types";

/**
 * A copy of `GET /departments/` taken from the live backend. It only fills the
 * team cards on a first-ever visit, before the real list arrives (a moment
 * later, and it replaces this). The ids are the server's own, so a card
 * pressed in that moment still opens the right form. Refresh it when teams are
 * added or renamed; nothing breaks if it is out of date.
 */
export const DEPARTMENTS_SNAPSHOT = [
  {
    "id": 6,
    "name": "Administration",
    "short_name": "Administration",
    "tagline": "Front office, records and general enquiries",
    "description": "",
    "about": "Administration runs the front office, school records, admissions paperwork and general enquiries.",
    "assignment_method": "LEAST_LOADED"
  },
  {
    "id": 9,
    "name": "Boarding & Pastoral",
    "short_name": "Pastoral",
    "tagline": "Wellbeing, guidance and support",
    "description": "",
    "about": "Pastoral Care offers guidance, counselling and support for students, families and staff.",
    "assignment_method": "LEAST_LOADED"
  },
  {
    "id": 2,
    "name": "Facilities Management",
    "short_name": "Facilities",
    "tagline": "Buildings, furniture and repairs",
    "description": "",
    "about": "Facilities looks after the buildings, furniture, plumbing, electrical fittings and general repairs.",
    "assignment_method": "LEAST_LOADED"
  },
  {
    "id": 7,
    "name": "HR",
    "short_name": "HR",
    "tagline": "Staff records, leave and payroll",
    "description": "",
    "about": "HR looks after staff records, leave, payroll queries, contracts and professional development.",
    "assignment_method": "LEAST_LOADED"
  },
  {
    "id": 1,
    "name": "ICT",
    "short_name": "ICT",
    "tagline": "Devices, network and classroom technology",
    "description": "",
    "about": "The ICT team keeps the school running: laptops, projectors, Wi-Fi, printers and every account you use.",
    "assignment_method": "LEAST_LOADED"
  },
  {
    "id": 8,
    "name": "Marketing & Communication",
    "short_name": "Marketing",
    "tagline": "Brand, events and public information",
    "description": "",
    "about": "Marketing manages the school brand, publications, social media, events and internal communications.",
    "assignment_method": "LEAST_LOADED"
  },
  {
    "id": 3,
    "name": "Security",
    "short_name": "Security",
    "tagline": "Safety, access control and campus patrols",
    "description": "",
    "about": "Security handles access badges, visitor control, lockers, patrols and any safety concern on campus.",
    "assignment_method": "LEAST_LOADED"
  },
  {
    "id": 5,
    "name": "Student Affairs",
    "short_name": "Student Life",
    "tagline": "Student welfare and discipline",
    "description": "",
    "about": "Student Affairs supports student wellbeing, behaviour, clubs, dormitory life and general student enquiries.",
    "assignment_method": "LEAST_LOADED"
  },
  {
    "id": 4,
    "name": "Transport",
    "short_name": "Transport",
    "tagline": "Bus schedules, routes and trips",
    "description": "",
    "about": "Transport manages school buses, routes, pick-up and drop-off, and transport for school trips.",
    "assignment_method": "LEAST_LOADED"
  }
] as unknown as DepartmentDto[];
