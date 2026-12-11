import { useCallback, useMemo } from "react";
import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import {
  fetchAllHelpContent,
  fetchAppInfo,
  fetchCampuses,
  fetchCategories,
  fetchDepartmentFaqs,
  fetchDepartmentSubcategories,
  fetchDepartments,
  fetchHelpContent,
  fetchIncidentTitleOptions,
  incidentTitleText,
  fetchPopularDepartments,
  fetchPopularFaqs,
  fetchServiceCategories,
  fetchServiceSubcategories,
  fetchSchools,
  fetchServiceTitleOptions,
  resolveApiUrl,
  fetchServices,
  fetchSubcategories,
} from "../api/ismp";
import type { DepartmentFaqsDto } from "../api/types";
import type {
  AppInfoDto,
  CampusDto,
  CategoryDto,
  DepartmentDto,
  HelpContentDto,
  IncidentTitleOptionDto,
  ServiceCategoryDto,
  ServiceDto,
  ServiceSubcategoryDto,
  ServiceTitleOptionDto,
  SchoolDto,
  SubcategoryDto,
} from "../api/types";
import { resolveDepartmentVisual } from "../data/departments";
import type { Department, Faq, Option } from "../data/departments";
import {
  FALLBACK_APP_INFO,
  FALLBACK_CAMPUSES,
  FALLBACK_CATEGORIES,
  FALLBACK_DEPARTMENTS,
  FALLBACK_INCIDENT_TITLE_OPTIONS,
  FALLBACK_POPULAR_DEPARTMENTS,
  FALLBACK_SERVICES,
  FALLBACK_SUBCATEGORIES,
} from "../data/fallback";

/**
 * All catalogue data (departments, categories, subcategories, campuses,
 * services, FAQs and help content) is owned by the Django API. These hooks are
 * the single entry point the UI uses to read it.
 *
 * Catalogue hooks may opt into bundled display data. Backend-owned FAQs, help
 * content and upload rules are API-only and expose load failures to the UI.
 */
export const queryKeys = {
  departments: ["departments"] as const,
  campuses: ["campuses"] as const,
  schools: (campusId?: string | number) =>
    ["schools", campusId == null ? "none" : String(campusId)] as const,
  categories: (departmentId?: string | number) =>
    ["categories", departmentId ?? "all"] as const,
  subcategories: (categoryId: string | number) =>
    ["subcategories", String(categoryId)] as const,
  incidentTitleOptions: (subcategoryId: string | number) =>
    ["incident-title-options", String(subcategoryId)] as const,
  serviceTitleOptions: (serviceId: string | number) =>
    ["service-title-options", String(serviceId)] as const,
  departmentSubcategories: (departmentId?: string | number) =>
    ["department-subcategories", departmentId ?? "none"] as const,
  services: (departmentId?: string | number) =>
    ["services", departmentId ?? "all"] as const,
  serviceCategories: (search?: string) =>
    ["service-categories", search ?? "all"] as const,
  serviceSubcategories: (departmentId?: string | number) =>
    ["service-subcategories", departmentId ?? "none"] as const,
  departmentFaqs: ["department-faqs"] as const,
  popularFaqs: ["popular-faqs"] as const,
  popularDepartments: ["popular-departments"] as const,
  appInfo: ["app-info"] as const,
  profile: ["profile"] as const,
  profileSessions: ["profile-sessions"] as const,
  notifications: ["notifications"] as const,
  myTickets: (includeBinned: boolean) =>
    ["my-tickets", includeBinned ? "with-bin" : "live"] as const,
  binTickets: ["bin-tickets"] as const,
  helpContent: (key: string) => ["help-content", key] as const,
  allHelpContent: ["help-content", "all"] as const,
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

/**
 * Options for a catalogue read.
 *
 * `allowFallback: false` makes the hook serve nothing but what the API
 * returned. Every value the UI sends *back* to the API (a department,
 * subcategory, category or service id) has to be one the server knows, so
 * those surfaces opt out: the bundled catalogue is a display-only safety net
 * whose ids predate the backend taxonomy, and posting one is rejected with
 * `Invalid pk "<id>" - object does not exist`.
 */
export interface CatalogueOptions {
  allowFallback?: boolean;
}

/** Shown by every surface when a catalogue request fails, with a retry action. */
export const LOAD_ERROR_MESSAGE =
  "We couldn't load this right now. Please try again.";

/**
 * Remote-first read helper: prefer the API rows, otherwise serve the bundled
 * fallback once the request has settled. While loading we stay empty so real
 * data is never preceded by a flash of dummy content. Callers that post the
 * ids back to the API pass `allowFallback: false`.
 */
function remoteOrFallback<T>(
  data: T[] | undefined,
  isLoading: boolean,
  fallback: T[],
  allowFallback = true
): T[] {
  if (data && data.length > 0) return data;
  if (isLoading) return [];
  return allowFallback ? fallback : [];
}

export interface DepartmentsResult {
  departments: Department[];
  isLoading: boolean;
  isError: boolean;
  refetch: () => void;
  faqIsLoading: boolean;
  faqIsError: boolean;
  refetchFaqs: () => void;
}

/**
 * A `GET /departments/` row plus the anonymous flag the backend may start
 * sending. Widened here so the shared DTOs stay as they are.
 */
type DepartmentRow = DepartmentDto & { allow_anonymous?: boolean };

/** Every team takes anonymous reports, whatever the backend flag or the name says. */
function allowsAnonymous(_row: DepartmentRow): boolean {
  return true;
}

/**
 * Departments straight from `GET /api/v1/departments/`, enriched with
 * presentation metadata and the FAQ content from `GET /api/v1/faqs/`.
 */
export function useDepartments(
  options: CatalogueOptions = {}
): DepartmentsResult {
  const { allowFallback = true } = options;

  const departmentsQuery = useQuery({
    queryKey: queryKeys.departments,
    queryFn: fetchDepartments,
  });

  const faqsQuery = useQuery({
    queryKey: queryKeys.departmentFaqs,
    queryFn: fetchDepartmentFaqs,
  });

  const departmentData = remoteOrFallback<DepartmentRow>(
    departmentsQuery.data,
    departmentsQuery.isLoading,
    FALLBACK_DEPARTMENTS,
    allowFallback
  );
  const faqsData = faqsQuery.data;

  const departments = useMemo<Department[]>(
    () =>
      departmentData.map((department) => {
        const visual = resolveDepartmentVisual(department.name);
        return {
          id: String(department.id),
          name: department.name,
          description: department.description ?? "",
          // Prefer the content the backend owns; the visual lookup only
          // fills in for an unseeded server or a brand-new department.
          shortName: department.short_name?.trim() || visual.shortName,
          image:
            resolveApiUrl(department.image_url) ||
            department.image ||
            visual.image,
          tagline: department.tagline?.trim() || visual.tagline,
          about: department.about?.trim() || visual.about,
          faqs: faqsForDepartment(department.name, faqsData),
          icon: visual.icon,
          allowAnonymous: allowsAnonymous(department),
          offersIncidents: department.offers_incidents !== false,
          offersServices: department.offers_services !== false,
        };
      }),
    [departmentData, faqsData]
  );

  return {
    departments,
    isLoading: departmentsQuery.isLoading,
    // Only a real failure with nothing to show is surfaced as an error; the
    // bundled catalogue keeps the page rendering otherwise.
    isError: departmentsQuery.isError && departments.length === 0,
    refetch: () => {
      void departmentsQuery.refetch();
    },
    faqIsLoading: faqsQuery.isLoading,
    faqIsError: faqsQuery.isError && !faqsData,
    refetchFaqs: () => {
      void faqsQuery.refetch();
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

export function useCampuses(catalogueOptions: CatalogueOptions = {}) {
  const { allowFallback = true } = catalogueOptions;

  const query = useQuery({
    queryKey: queryKeys.campuses,
    queryFn: fetchCampuses,
  });

  const campuses = remoteOrFallback(
    query.data,
    query.isLoading,
    FALLBACK_CAMPUSES,
    allowFallback
  );

  const options = useMemo<Option[]>(
    () =>
      campuses.map((campus: CampusDto) => ({
        value: String(campus.id),
        label: campus.location
          ? `${campus.name} — ${campus.location}`
          : campus.name,
      })),
    [campuses]
  );

  return {
    campuses,
    options,
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: () => {
      void query.refetch();
    },
  };
}

export function useSchools(campusId: string | undefined) {
  const query = useQuery({
    queryKey: queryKeys.schools(campusId),
    queryFn: ({ signal }) => {
      if (!campusId) {
        throw new Error("A campus must be selected before loading schools.");
      }
      return fetchSchools(campusId, signal);
    },
    enabled: Boolean(campusId),
    staleTime: 0,
    retry: false,
  });

  const schools = useMemo(
    () =>
      (query.data ?? []).filter(
        (school) => school.campus === Number(campusId)
      ),
    [campusId, query.data]
  );
  const options = useMemo<Option[]>(
    () =>
      schools.map((school: SchoolDto) => ({
        value: String(school.id),
        label: school.name,
      })),
    [schools]
  );

  return {
    schools,
    options,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    isError: query.isError,
    refetch: () => {
      void query.refetch();
    },
  };
}

export function useCategories(
  departmentId?: string | number,
  catalogueOptions: CatalogueOptions = {}
) {
  const { allowFallback = true } = catalogueOptions;

  const query = useQuery({
    queryKey: queryKeys.categories(departmentId),
    queryFn: () => fetchCategories(departmentId),
    enabled: departmentId !== undefined,
  });

  const fallback = useMemo<CategoryDto[]>(
    () =>
      departmentId === undefined
        ? []
        : FALLBACK_CATEGORIES.filter(
            (category) => String(category.department) === String(departmentId)
          ),
    [departmentId]
  );

  const categories = remoteOrFallback(
    query.data,
    query.isLoading,
    fallback,
    allowFallback
  );

  return {
    categories,
    options: useMemo<Option[]>(
      () => categories.map((c: CategoryDto) => ({ value: String(c.id), label: c.name })),
      [categories]
    ),
    isLoading: query.isLoading,
    isError: query.isError && categories.length === 0,
    enabled: departmentId !== undefined,
  };
}

export function useSubcategories(
  categoryId?: string | number,
  catalogueOptions: CatalogueOptions = {}
) {
  const { allowFallback = true } = catalogueOptions;

  const query = useQuery({
    queryKey: queryKeys.subcategories(categoryId ?? "none"),
    queryFn: () => fetchSubcategories(categoryId as string | number),
    enabled: categoryId !== undefined && categoryId !== "",
  });

  const fallback = useMemo<SubcategoryDto[]>(
    () =>
      categoryId === undefined || categoryId === ""
        ? []
        : (FALLBACK_SUBCATEGORIES[String(categoryId)] ?? []),
    [categoryId]
  );

  const subcategories = remoteOrFallback(
    query.data,
    query.isLoading,
    fallback,
    allowFallback
  );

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
    isError: query.isError && subcategories.length === 0,
    enabled: categoryId !== undefined && categoryId !== "",
  };
}

export function useServices(
  departmentId?: string | number,
  options: CatalogueOptions = {}
) {
  const { allowFallback = true } = options;

  const query = useQuery({
    queryKey: queryKeys.services(departmentId),
    queryFn: () => fetchServices(departmentId),
    enabled: departmentId !== undefined,
  });

  const fallback = useMemo<ServiceDto[]>(
    () =>
      departmentId === undefined
        ? []
        : FALLBACK_SERVICES.filter(
            (service) => String(service.department) === String(departmentId)
          ),
    [departmentId]
  );

  const services = remoteOrFallback(
    query.data,
    query.isLoading,
    fallback,
    allowFallback
  );

  return {
    services,
    options: useMemo<Option[]>(
      () => services.map((s: ServiceDto) => ({ value: String(s.id), label: s.name })),
      [services]
    ),
    isLoading: query.isLoading,
    // Only a real failure with nothing to show is surfaced as an error.
    isError: query.isError && services.length === 0,
    refetch: () => {
      void query.refetch();
    },
    enabled: departmentId !== undefined,
  };
}

/**
 * The service subcategories of a department, for the service request form.
 *
 * A department owns one or more service categories (`department` on
 * `GET /service-categories/`); each one lists its subcategories at
 * `GET /service-categories/<id>/subcategories/`. The rows of every matching
 * category are joined in one list. An empty list means the department has no
 * subcategories, and the form then skips that step. There is no bundled
 * fallback: the ids go back to the API, so they must be ones the server knows.
 */
export function useServiceSubcategories(departmentId?: string | number) {
  const enabled = departmentId !== undefined && departmentId !== "";

  const query = useQuery({
    queryKey: queryKeys.serviceSubcategories(departmentId),
    queryFn: async (): Promise<ServiceSubcategoryDto[]> => {
      const categories = await fetchServiceCategories();
      const owned = categories.filter(
        (category) => String(category.department ?? "") === String(departmentId)
      );
      const lists = await Promise.all(
        owned.map((category) => fetchServiceSubcategories(category.id))
      );
      return lists.flat();
    },
    enabled,
  });

  const subcategories = useMemo<ServiceSubcategoryDto[]>(
    () => query.data ?? [],
    [query.data]
  );

  return {
    subcategories,
    options: useMemo<Option[]>(
      () => subcategories.map((s) => ({ value: String(s.id), label: s.name })),
      [subcategories]
    ),
    isLoading: enabled && query.isLoading,
    isError: query.isError,
    refetch: () => {
      void query.refetch();
    },
    enabled,
  };
}

/**
 * Every subcategory of a department in one flat list
 * (`GET /api/v1/departments/<id>/subcategories/`).
 *
 * The report form asks the user to pick a subcategory only; the parent
 * category travels on each row as `category`, which is what the submit call
 * sends alongside the subcategory.
 */
export function useDepartmentSubcategories(
  departmentId?: string | number,
  options: CatalogueOptions = {}
) {
  const { allowFallback = true } = options;
  const enabled = departmentId !== undefined && departmentId !== "";
  const query = useQuery({
    queryKey: queryKeys.departmentSubcategories(departmentId),
    queryFn: () => fetchDepartmentSubcategories(departmentId as string | number),
    enabled,
  });

  const fallback = useMemo<SubcategoryDto[]>(() => {
    if (!enabled) return [];
    // The bundled catalogue keeps one category per department whose id equals
    // the department id, so the subcategory map is keyed by department id too.
    return FALLBACK_SUBCATEGORIES[String(departmentId)] ?? [];
  }, [departmentId, enabled]);

  const subcategories = remoteOrFallback(
    query.data,
    query.isLoading,
    fallback,
    allowFallback
  );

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
    // Only a real failure with nothing to show is surfaced as an error.
    isError: query.isError && subcategories.length === 0,
    refetch: () => {
      void query.refetch();
    },
    enabled,
  };
}

/**
 * The incident titles offered under one subcategory
 * (`GET /api/v1/incident-title-options/?subcategory=<id>`). Nothing is fetched
 * until a subcategory is chosen. `titles` is the de-duplicated list of texts.
 */
export function useIncidentTitleOptions(
  subcategoryId?: string | number,
  catalogueOptions: CatalogueOptions = {}
) {
  const { allowFallback = true } = catalogueOptions;
  const enabled = subcategoryId !== undefined && subcategoryId !== "";

  const query = useQuery({
    queryKey: queryKeys.incidentTitleOptions(subcategoryId ?? "none"),
    queryFn: () => fetchIncidentTitleOptions(subcategoryId as string | number),
    enabled,
  });

  const fallback = useMemo<IncidentTitleOptionDto[]>(
    () =>
      enabled ? (FALLBACK_INCIDENT_TITLE_OPTIONS[String(subcategoryId)] ?? []) : [],
    [enabled, subcategoryId]
  );

  const rows = remoteOrFallback(
    query.data,
    query.isLoading,
    fallback,
    allowFallback
  );

  const titles = useMemo<string[]>(
    () => [
      ...new Set(rows.map(incidentTitleText).filter((text) => text !== "")),
    ],
    [rows]
  );

  return {
    options: rows,
    titles,
    isLoading: enabled && query.isLoading,
    isError: query.isError && rows.length === 0,
    refetch: () => {
      void query.refetch();
    },
    enabled,
  };
}

/**
 * The titles offered under one service
 * (`GET /api/v1/service-title-options/?service=<id>`). Nothing is fetched until
 * a service is chosen, and the list changes with the service. There is no
 * bundled fallback: the ids sent back to the API must be ones the server knows.
 */
export function useServiceTitleOptions(serviceId?: string | number) {
  const enabled = serviceId !== undefined && serviceId !== "";

  const query = useQuery({
    queryKey: queryKeys.serviceTitleOptions(serviceId ?? "none"),
    queryFn: () => fetchServiceTitleOptions(serviceId as string | number),
    enabled,
  });

  const rows = remoteOrFallback<ServiceTitleOptionDto>(
    query.data,
    query.isLoading,
    [],
    false
  );

  const titles = useMemo<string[]>(
    () => [
      ...new Set(rows.map((row) => row.title.trim()).filter((t) => t !== "")),
    ],
    [rows]
  );

  return {
    options: rows,
    titles,
    isLoading: enabled && query.isLoading,
    isError: query.isError && rows.length === 0,
    refetch: () => {
      void query.refetch();
    },
    enabled,
  };
}

/**
 * Starts loading what the report form needs for a department (its
 * subcategories or services, plus the campuses) into the query cache, using
 * the same keys the form's hooks read. Called while the user is still choosing
 * a department so the dropdowns are already filled when the form opens.
 */
export function usePrefetchReportData(mode: "incident" | "service") {
  const queryClient = useQueryClient();

  return useCallback(
    (departmentId: string | number) =>
      prefetchReportData(queryClient, mode, departmentId),
    [queryClient, mode]
  );
}

/**
 * The same prefetch without a hook, for screens that may render outside a query
 * provider (the public page keeps no staff providers). Failures are ignored: a
 * prefetch that misses just means the form loads its data when it opens.
 */
export function prefetchReportData(
  queryClient: QueryClient,
  mode: "incident" | "service",
  departmentId: string | number
) {
  void queryClient.prefetchQuery({
    queryKey: queryKeys.campuses,
    queryFn: fetchCampuses,
  });
  if (mode === "service") {
    void queryClient.prefetchQuery({
      queryKey: queryKeys.services(departmentId),
      queryFn: () => fetchServices(departmentId),
    });
  } else {
    void queryClient.prefetchQuery({
      queryKey: queryKeys.departmentSubcategories(departmentId),
      queryFn: () => fetchDepartmentSubcategories(departmentId),
    });
  }
}

/**
 * Starts loading the team list, its help content and the campuses as soon as
 * the public page opens, while the visitor is still reading the start screen.
 * By the time "Report an incident" is pressed the teams are already in the
 * cache, so the next screen draws at once instead of waiting on the network.
 */
export function prefetchPublicCatalogue(queryClient: QueryClient) {
  void queryClient.prefetchQuery({
    queryKey: queryKeys.departments,
    queryFn: fetchDepartments,
  });
  void queryClient.prefetchQuery({
    queryKey: queryKeys.departmentFaqs,
    queryFn: fetchDepartmentFaqs,
  });
  void queryClient.prefetchQuery({
    queryKey: queryKeys.campuses,
    queryFn: fetchCampuses,
  });
}

export function useDepartmentFaqs() {
  const query = useQuery({
    queryKey: queryKeys.departmentFaqs,
    queryFn: fetchDepartmentFaqs,
  });

  return { ...query, data: query.data, isError: query.isError };
}

export function useHelpContent(key: string) {
  const query = useQuery({
    queryKey: queryKeys.helpContent(key),
    queryFn: () => fetchHelpContent(key),
    enabled: Boolean(key),
  });

  const data =
    query.data &&
    typeof query.data.title === "string" &&
    typeof query.data.text === "string" &&
    Array.isArray(query.data.sections)
      ? query.data
      : undefined;

  return {
    ...query,
    data,
    isError: query.isError || (query.isSuccess && !data),
  };
}

/**
 * Every help/information entry in one request (`GET /api/v1/help/`).
 * Useful when a page needs more than the one key `useHelpContent` fetches.
 */
export function useAllHelpContent() {
  const query = useQuery({
    queryKey: queryKeys.allHelpContent,
    queryFn: fetchAllHelpContent,
  });

  const data = useMemo<Record<string, HelpContentDto> | undefined>(() => {
    if (query.data && Object.keys(query.data).length > 0) return query.data;
    return undefined;
  }, [query.data]);

  return {
    ...query,
    data,
    isError: query.isError || (query.isSuccess && !data),
  };
}

/** The service catalogue categories (`GET /api/v1/service-categories/`). */
export function useServiceCategories(
  search?: string,
  catalogueOptions: CatalogueOptions = {}
) {
  const { allowFallback = true } = catalogueOptions;

  const query = useQuery({
    queryKey: queryKeys.serviceCategories(search),
    queryFn: () => fetchServiceCategories(search),
  });

  const fallback = useMemo<ServiceCategoryDto[]>(() => {
    const names = new Map<number, string>();
    for (const service of FALLBACK_SERVICES) {
      names.set(service.category, service.category_name);
    }
    return [...names.entries()].map(([id, name]) => ({
      id,
      name,
      description: "",
    }));
  }, []);

  const serviceCategories = remoteOrFallback(
    query.data,
    query.isLoading,
    fallback,
    allowFallback
  );

  return {
    serviceCategories,
    options: useMemo<Option[]>(() => {
      const term = search?.trim().toLowerCase();
      return serviceCategories
        .filter((category) => !term || category.name.toLowerCase().includes(term))
        .map((category) => ({ value: String(category.id), label: category.name }));
    }, [serviceCategories, search]),
    isLoading: query.isLoading,
    isError: query.isError && serviceCategories.length === 0,
  };
}

/**
 * The general/popular FAQs (`GET /api/v1/faqs/popular/`).
 */
export function usePopularFaqs() {
  const query = useQuery({
    queryKey: queryKeys.popularFaqs,
    queryFn: fetchPopularFaqs,
  });

  const faqs = query.data ?? [];

  return {
    faqs,
    questions: useMemo<Faq[]>(
      () => faqs.map((faq) => ({ q: faq.question, a: faq.answer })),
      [faqs]
    ),
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: () => {
      void query.refetch();
    },
  };
}

/**
 * The departments shown in the "Popular Category" row
 * (`GET /api/v1/departments/popular/`), previously `POPULAR_SHORT_NAMES`.
 */
export function usePopularDepartments(
  options: CatalogueOptions = {}
) {
  const { allowFallback = true } = options;

  const query = useQuery({
    queryKey: queryKeys.popularDepartments,
    queryFn: fetchPopularDepartments,
  });

  const popular = remoteOrFallback(
    query.data,
    query.isLoading,
    FALLBACK_POPULAR_DEPARTMENTS,
    allowFallback
  );

  return {
    popular,
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: () => {
      void query.refetch();
    },
  };
}

/** Version, build, support address and legal links (`GET /api/v1/app-info/`). */
export function useAppInfo() {
  const query = useQuery({
    queryKey: queryKeys.appInfo,
    queryFn: fetchAppInfo,
  });

  const data = useMemo<AppInfoDto>(
    () => query.data ?? FALLBACK_APP_INFO,
    [query.data]
  );

  return { appInfo: data, isLoading: query.isLoading };
}