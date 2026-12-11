export interface SchoolOption {
  value: string;
  label: string;
}

const KIBULI_SCHOOLS: SchoolOption[] = [
  { value: "PK", label: "PK — Primary Kibuli" },
  { value: "NK", label: "NK — Nursery Kibuli" },
  { value: "S", label: "S — Secondary Kibuli" },
];

const BUWATE_SCHOOLS: SchoolOption[] = [
  { value: "PB", label: "PB — Primary Buwate" },
  { value: "NB", label: "NB — Nursery Buwate" },
];

const INTERNATIONAL_SCHOOL: SchoolOption[] = [
  { value: "GIS", label: "GIS — Greenhill International School" },
];

export function getSchoolsForCampus(
  campusId: string,
  campuses: readonly { value: string; label: string }[]
): readonly SchoolOption[] {
  const campusName = campuses
    .find(({ value }) => value === campusId)
    ?.label.toLowerCase();

  if (!campusName) return [];
  if (campusName.includes("kibuli")) return KIBULI_SCHOOLS;
  if (campusName.includes("buwate") || campusName.includes("buwaate"))
    return BUWATE_SCHOOLS;
  if (campusName.includes("international")) return INTERNATIONAL_SCHOOL;
  return [];
}
