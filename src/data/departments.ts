import {
  Briefcase,
  Bus,
  GraduationCap,
  Heart,
  HeartPulse,
  Laptop,
  Megaphone,
  Shield,
  Utensils,
  Users,
  Wrench,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import ictImage from "../assets/ict.png";
import securityImage from "../assets/security.png";
import facilitiesImage from "../assets/facilities mgt.png";
import transportImage from "../assets/transport.png";
import studentAffairsImage from "../assets/student affairs.png";
import hrImage from "../assets/HR.png";
import administrationImage from "../assets/administration.png";
import marketingImage from "../assets/marketing.png";
import pastoralImage from "../assets/pastoral.png";
import kitchenImage from "../assets/kitchen.jpg";
import sickbayImage from "../assets/First Aid Room - Premises & Cleaning from BiGDUG UK.jpg";

export interface Option {
  value: string;
  label: string;
}

export interface Faq {
  q: string;
  a: string;
}

/**
 * A department as the UI consumes it.
 *
 * The catalogue fields (`id`, `name`, `description`) come from the backend.
 * The remaining fields are presentation-only metadata (artwork, taglines and
 * short labels) that cannot be stored in the API, so they are resolved from
 * the department name. FAQs are merged in from the backend `/faqs/` endpoint.
 */
export interface Department {
  /** Backend primary key (stringified for routing). */
  id: string;
  name: string;
  description: string;
  shortName: string;
  image: string;
  tagline: string;
  about: string;
  faqs: Faq[];
  /** Icon used wherever the department is listed as a choice. */
  icon: LucideIcon;
  /**
   * Whether a report for this department may be submitted without a name.
   * Only the teams that regularly handle sensitive reports offer it.
   */
  allowAnonymous: boolean;
  /**
   * Where the department's card appears. A department kept only for its FAQs
   * is in neither flow. Left out, it counts as in both.
   */
  offersIncidents?: boolean;
  offersServices?: boolean;
}

/** The two request flows a department can be offered in. */
export type Flow = "incident" | "service";

/** The departments a flow offers: those not switched off for it. */
export function departmentsForFlow(
  departments: Department[],
  flow: Flow
): Department[] {
  return departments.filter((department) =>
    flow === "incident"
      ? department.offersIncidents !== false
      : department.offersServices !== false
  );
}

interface DepartmentVisual {
  pattern: RegExp;
  shortName: string;
  image: string;
  tagline: string;
  about: string;
  icon: LucideIcon;
}

/** What `resolveDepartmentVisual` hands back: the artwork plus the flag. */
type ResolvedDepartmentVisual = Omit<DepartmentVisual, "pattern"> & {
  allowAnonymous: boolean;
};

const VISUALS: DepartmentVisual[] = [
  {
    pattern: /ict|information|technology/i,
    shortName: "ICT",
    image: ictImage,
    tagline: "Devices, network and classroom technology",
    about:
      "The ICT team keeps the school running: laptops, projectors, Wi-Fi, printers and every account you use.",
    icon: Laptop,
  },
  {
    pattern: /facilit/i,
    shortName: "Facilities",
    image: facilitiesImage,
    tagline: "Buildings, furniture and repairs",
    about:
      "Facilities looks after the buildings, furniture, plumbing, electrical fittings and general repairs.",
    icon: Wrench,
  },
  {
    pattern: /security/i,
    shortName: "Security",
    image: securityImage,
    tagline: "Safety, access control and campus patrols",
    about:
      "Security handles access badges, visitor control, lockers, patrols and any safety concern on campus.",
    icon: Shield,
  },
  {
    pattern: /transport/i,
    shortName: "Transport",
    image: transportImage,
    tagline: "Bus schedules, routes and trips",
    about:
      "Transport manages school buses, routes, pick-up and drop-off, and transport for school trips.",
    icon: Bus,
  },
  {
    pattern: /student/i,
    shortName: "Student Life",
    image: studentAffairsImage,
    tagline: "Student welfare and discipline",
    about:
      "Student Affairs supports student wellbeing, behaviour, clubs, dormitory life and general student enquiries.",
    icon: GraduationCap,
  },
  {
    pattern: /marketing|communication/i,
    shortName: "Marketing",
    image: marketingImage,
    tagline: "Brand, events and public information",
    about:
      "Marketing manages the school brand, publications, social media, events and internal communications.",
    icon: Megaphone,
  },
  {
    pattern: /pastoral|boarding/i,
    shortName: "Pastoral",
    image: pastoralImage,
    tagline: "Wellbeing, guidance and support",
    about:
      "Pastoral Care offers guidance, counselling and support for students, families and staff.",
    icon: Heart,
  },
  {
    pattern: /\bhr\b|human resource/i,
    shortName: "HR",
    image: hrImage,
    tagline: "Staff records, leave and payroll",
    about:
      "HR looks after staff records, leave, payroll queries, contracts and professional development.",
    icon: Users,
  },
  {
    pattern: /kitchen|cater/i,
    shortName: "Kitchen & Catering",
    image: kitchenImage,
    tagline: "Kitchen operations and catering",
    about:
      "Kitchen and Catering handles meal preparation, dining services and related requests.",
    icon: Utensils,
  },
  {
    pattern: /sick[\s-]?bay|first[\s-]?aid|medical/i,
    shortName: "Sickbay",
    image: sickbayImage,
    tagline: "First aid and health support",
    about:
      "Sickbay provides first aid and support for health-related needs at school.",
    icon: HeartPulse,
  },
  {
    pattern: /admin/i,
    shortName: "Administration",
    image: administrationImage,
    tagline: "Front office, records and general enquiries",
    about:
      "Administration runs the front office, school records, admissions paperwork and general enquiries.",
    icon: Briefcase,
  },
];

const FALLBACK_VISUAL: Omit<DepartmentVisual, "pattern"> = {
  shortName: "Department",
  image: administrationImage,
  tagline: "How can we help?",
  about: "",
  icon: Briefcase,
};

/** Every team offers the choice between staying anonymous and sharing details. */
export function allowsAnonymousReports(_name: string): boolean {
  return true;
}

/** Resolve presentation metadata for a backend department by its name. */
export function resolveDepartmentVisual(
  name: string
): ResolvedDepartmentVisual {
  const match = VISUALS.find((visual) => visual.pattern.test(name));
  return {
    ...(match ?? FALLBACK_VISUAL),
    allowAnonymous: allowsAnonymousReports(name),
  };
}

/** Find a department from a list by its (stringified) backend id. */
export function findDepartment(
  departments: Department[],
  id: string | undefined
): Department | undefined {
  if (!id) return undefined;
  return departments.find((department) => department.id === id);
}

/** Prefix a short label for a department name (used as a fallback). */
export function shortLabelFor(name: string): string {
  return resolveDepartmentVisual(name).shortName;
}
