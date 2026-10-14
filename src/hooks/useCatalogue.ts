import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  fetchCampuses,
  fetchCategories,
  fetchDepartmentFaqs,
  fetchDepartments,
  fetchHelpContent,
  fetchServices,
  fetchSubcategories,
} from "../api/ismp";
import type { DepartmentFaqsDto } from "../api/types";
import type { CampusDto, CategoryDto, ServiceDto, SubcategoryDto } from "../api/types";
import { resolveDepartmentVisual } from "../data/departments";
import type { Department, Faq, Option } from "../data/departments";

/**
 * All catalogue data (departments, categories, subcategories, campuses,
 * services, FAQs and help content) is owned by the Django API. These hooks are
 * the single entry point the UI uses to read it — nothing is hardcoded locally.
 */
export const queryKeys = {
  departments: ["departments"] as const,
  campuses: ["campuses"] as const,
  categories: (departmentId?: string | number) =>
    ["categories", departmentId ?? "all"] as const,
  subcategories: (categoryId: string | number) =>
    ["subcategories", String(categoryId)] as const,
  services: (departmentId?: string | number) =>
    ["services", departmentId ?? "all"] as const,
  departmentFaqs: ["department-faqs"] as const,
  helpContent: (key: string) => ["help-content", key] as const,
  ticketStatus: (ticketNumber: string) =>
    ["ticket-status", ticketNumber] as const,
};

function normalize(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

/** The backend keys FAQs by department name, which can differ slightly. */
function matchFaqKey(name: string, keys: string[]): string | undefined {
  const target = normalize(name);
  return (
    keys.find((key) => normalize(key) === target) ??
    keys.find((key) => {
      const other = normalize(key);
      return target.startsWith(other) || other.startsWith(target);
    })
  );
}

export function faqsForDepartment(
  name: string,
  all: DepartmentFaqsDto | undefined
): Faq[] {
  if (!all) return [];
  const key = matchFaqKey(name, Object.keys(all));
  if (!key) return [];
  return (all[key] ?? []).map((faq) => ({ q: faq.question, a: faq.answer }));
}

export interface DepartmentsResult {
  departments: Department[];
  isLoading: boolean;
  isError: boolean;
  refetch: () => void;
}

/**
 * Departments straight from `GET /api/v1/departments/`, enriched with
 * presentation metadata and the FAQ content from `GET /api/v1/faqs/`.
 */
export function useDepartments(): DepartmentsResult {
  const departmentsQuery = useQuery({
    queryKey: queryKeys.departments,
    queryFn: fetchDepartments,
  });

  const faqsQuery = useQuery({
    queryKey: queryKeys.departmentFaqs,
    queryFn: fetchDepartmentFaqs,
  });

  const departments = useMemo<Department[]>(
    () =>
      (departmentsQuery.data ?? []).map((department) => {
        const visual = resolveDepartmentVisual(department.name);
        return {
          id: String(department.id),
          name: department.name,
          description: department.description ?? "",
          shortName: visual.shortName,
          image: visual.image,
          tagline: visual.tagline,
          about: visual.about,
          faqs: faqsForDepartment(department.name, faqsQuery.data),
        };
      }),
    [departmentsQuery.data, faqsQuery.data]
  );

  return {
    departments,
    isLoading: departmentsQuery.isLoading,
    isError: departmentsQuery.isError,
    refetch: () => {
      void departmentsQuery.refetch();
    },
  };
}

/** A single department resolved from the fetched list. */
export function useDepartment(id: string | undefined): Department | undefined {
  const { departments } = useDepartments();
  return useMemo(
    () => departments.find((department) => department.id === String(id)),
    [departments, id]
  );
}

export function useCampuses() {
  const query = useQuery({
    queryKey: queryKeys.campuses,
    queryFn: fetchCampuses,
  });

  const options = useMemo<Option[]>(
    () =>
      (query.data ?? []).map((campus: CampusDto) => ({
        value: String(campus.id),
        label: campus.location
          ? `${campus.name} — ${campus.location}`
          : campus.name,
      })),
    [query.data]
  );

  return { campuses: query.data ?? [], options, isLoading: query.isLoading };
}

export function useCategories(departmentId?: string | number) {
  const query = useQuery({
    queryKey: queryKeys.categories(departmentId),
    queryFn: () => fetchCategories(departmentId),
    enabled: departmentId !== undefined,
  });

  const categories = query.data ?? [];

  return {
    categories,
    options: useMemo<Option[]>(
      () => categories.map((c: CategoryDto) => ({ value: String(c.id), label: c.name })),
      [categories]
    ),
    isLoading: query.isLoading,
    enabled: departmentId !== undefined,
  };
}

export function useSubcategories(categoryId?: string | number) {
  const query = useQuery({
    queryKey: queryKeys.subcategories(categoryId ?? "none"),
    queryFn: () => fetchSubcategories(categoryId as string | number),
    enabled: categoryId !== undefined && categoryId !== "",
  });

  const subcategories = query.data ?? [];

  return {
    subcategories,
    options: useMemo<Option[]>(
      () =>
        subcategories.map((s: SubcategoryDto) => ({
          value: String(s.id),
          label: s.name,
        })),
      [subcategories]
    ),
    isLoading: query.isLoading,
    enabled: categoryId !== undefined && categoryId !== "",
  };
}

export function useServices(departmentId?: string | number) {
  const query = useQuery({
    queryKey: queryKeys.services(departmentId),
    queryFn: () => fetchServices(departmentId),
    enabled: departmentId !== undefined,
  });

  const services = query.data ?? [];

  return {
    services,
    options: useMemo<Option[]>(
      () => services.map((s: ServiceDto) => ({ value: String(s.id), label: s.name })),
      [services]
    ),
    isLoading: query.isLoading,
    enabled: departmentId !== undefined,
  };
}

export function useDepartmentFaqs() {
  return useQuery({
    queryKey: queryKeys.departmentFaqs,
    queryFn: fetchDepartmentFaqs,
  });
}

export function useHelpContent(key: string) {
  return useQuery({
    queryKey: queryKeys.helpContent(key),
    queryFn: () => fetchHelpContent(key),
    enabled: Boolean(key),
  });
}
