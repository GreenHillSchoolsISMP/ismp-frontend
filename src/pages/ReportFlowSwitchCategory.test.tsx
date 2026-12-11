import { cleanup, configure, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AppProviders } from "../context/AppProviders";
import { apiClient } from "../api/client";
import { queryClient } from "../api/queryClient";
import { installApiMock } from "../test/apiMock";
import type { ServiceDto } from "../api/types";
import ReportFlow from "./ReportFlow";

configure({ asyncUtilTimeout: 15_000 });
vi.setConfig({ testTimeout: 30_000 });

/**
 * The request form opens for one department (the page's address names it) and
 * lets the person switch to another with the category chip, without going back
 * to the categories page. What is sent must then belong to the chosen one.
 */

const DEPARTMENTS = [
  { id: 1, name: "ICT", description: "" },
  { id: 2, name: "Facilities Management", description: "" },
];

function service(
  id: number,
  name: string,
  department: number,
  category: number,
  subcategory: number
): ServiceDto {
  return {
    id,
    name,
    description: "",
    category,
    category_name: department === 1 ? "ICT" : "Facilities Management",
    department,
    department_name: department === 1 ? "ICT" : "Facilities Management",
    approval_person: "",
    fulfilment_target: "",
    requirements: "",
    eligibility: "",
    requires_purchase: false,
    service_subcategory: subcategory,
    form_fields: [],
  } as ServiceDto;
}

const SERVICES = [
  service(201, "New staff laptop", 1, 71, 501),
  service(301, "Hall furniture setup", 2, 72, 601),
];

const SERVICE_CATEGORIES = [
  { id: 71, name: "ICT", description: "", department: 1 },
  { id: 72, name: "Facilities Management", description: "", department: 2 },
];

const SUBCATEGORIES: Record<number, { id: number; name: string; service_category: number }[]> = {
  71: [{ id: 501, name: "Devices & Hardware", service_category: 71 }],
  72: [{ id: 601, name: "Venues & Event Setup", service_category: 72 }],
};

function install() {
  installApiMock({ departments: DEPARTMENTS as never });
  const base = vi.mocked(apiClient.get).getMockImplementation()!;
  vi.mocked(apiClient.get).mockImplementation((async (
    url: string,
    config?: { params?: Record<string, unknown> }
  ) => {
    if (url === "/services/") {
      const department = config?.params?.department;
      return {
        data: SERVICES.filter((row) => !department || String(row.department) === String(department)),
      };
    }
    if (url === "/service-categories/") return { data: [...SERVICE_CATEGORIES] };
    const match = url.match(/^\/service-categories\/(\d+)\/subcategories\/$/);
    if (match) return { data: SUBCATEGORIES[Number(match[1])] ?? [] };
    return base(url, config as never);
  }) as never);
}

function renderForm() {
  return render(
    <AppProviders>
      <MemoryRouter initialEntries={["/request-service/1"]}>
        <Routes>
          <Route path="/request-service/:departmentId" element={<ReportFlow mode="service" />} />
        </Routes>
      </MemoryRouter>
    </AppProviders>
  );
}

beforeEach(() => {
  install();
  queryClient.clear();
});

afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.restoreAllMocks();
});

async function pickCategory(user: ReturnType<typeof userEvent.setup>, name: RegExp) {
  await user.click(await screen.findByRole("button", { name: /category/i }));
  const list = await screen.findByRole("listbox");
  await user.click(await within(list).findByRole("option", { name }));
}

async function chooseSubcategoryAndService(
  user: ReturnType<typeof userEvent.setup>,
  subcategoryId: string,
  serviceId: string,
  serviceName: string
) {
  const subcategory = await screen.findByRole("combobox", { name: /^subcategory/i });
  await waitFor(() =>
    expect(within(subcategory).getByRole("option", { name: (_n, el) => (el as HTMLOptionElement).value === subcategoryId })).toBeInTheDocument()
  );
  await user.selectOptions(subcategory, subcategoryId);
  const serviceSelect = screen.getByRole("combobox", { name: /^service(?!\s+title)/i });
  await waitFor(() =>
    expect(within(serviceSelect).getByRole("option", { name: serviceName })).toBeInTheDocument()
  );
  await user.selectOptions(serviceSelect, serviceId);
}

async function finishAndSubmit(user: ReturnType<typeof userEvent.setup>) {
  const titleSelect = screen.getByRole("combobox", { name: /^service title/i }) as HTMLSelectElement;
  await waitFor(() => expect(Array.from(titleSelect.options).some((o) => o.value)).toBe(true));
  const first = Array.from(titleSelect.options).find((o) => o.value)!;
  await user.selectOptions(titleSelect, first.value);
  if (first.value.startsWith("__")) {
    await user.type(screen.getByRole("textbox", { name: /^your service title/i }), "A typed request title");
  }
  await user.click(screen.getByRole("button", { name: /^next$/i }));
  await waitFor(() => expect(screen.getByRole("option", { name: /Greenhill Kibuli/i })).toBeInTheDocument());
  await user.selectOptions(screen.getByRole("combobox", { name: /^campus/i }), "1");
  await waitFor(() => expect(screen.getByRole("option", { name: "Greenhill Academy Primary - Kibuli" })).toBeInTheDocument());
  await user.selectOptions(screen.getByRole("combobox", { name: /^school/i }), "2");
  await user.click(screen.getByRole("button", { name: /^next$/i }));
  await user.type(screen.getByRole("textbox", { name: /^description/i }), "Needed for the coming event");
  await user.click(screen.getByRole("button", { name: /submit request/i }));
  const review = await screen.findByRole("dialog", { name: /review your request/i });
  await user.click(within(review).getByRole("button", { name: /submit request/i }));
  const post = vi.mocked(apiClient.post);
  await waitFor(() => expect(post.mock.calls.some(([url]) => url === "/services/")).toBe(true));
  return post.mock.calls.find(([url]) => url === "/services/")![1] as FormData;
}

describe("Request form — switching category with the chip", () => {
  it("files the request under the category that was switched to", async () => {
    const user = userEvent.setup();
    renderForm();
    await pickCategory(user, /Facilities Management/);

    const subcategory = await screen.findByRole("combobox", { name: /^subcategory/i });
    await waitFor(() =>
      expect(within(subcategory).getByRole("option", { name: "Venues & Event Setup" })).toBeInTheDocument()
    );
    // ICT's subcategory must not be on offer any more.
    expect(within(subcategory).queryByRole("option", { name: "Devices & Hardware" })).not.toBeInTheDocument();
    await chooseSubcategoryAndService(user, "601", "301", "Hall furniture setup");
    const serviceSelect = screen.getByRole("combobox", { name: /^service(?!\s+title)/i });
    expect(within(serviceSelect).queryByRole("option", { name: "New staff laptop" })).not.toBeInTheDocument();

    const body = await finishAndSubmit(user);

    // Everything sent belongs to Facilities Management, not to ICT.
    expect(body.get("service")).toBe("301");
    expect(body.get("department")).toBe("2");
    expect(body.get("category")).toBe("72");
    expect(body.get("service_subcategory")).toBe("601");
    expect(body.get("school")).toBe("2");
  });

  it("drops what was chosen under the first category, then files under the new one", async () => {
    const user = userEvent.setup();
    renderForm();

    // Choose a whole ICT service first, then change the category.
    await chooseSubcategoryAndService(user, "501", "201", "New staff laptop");
    await pickCategory(user, /Facilities Management/);

    expect(screen.getByRole("combobox", { name: /^subcategory/i })).toHaveValue("");
    expect(screen.getByRole("combobox", { name: /^service(?!\s+title)/i })).toHaveValue("");

    await chooseSubcategoryAndService(user, "601", "301", "Hall furniture setup");
    const body = await finishAndSubmit(user);

    expect(body.get("service")).toBe("301");
    expect(body.get("department")).toBe("2");
    expect(body.get("category")).toBe("72");
    expect(body.get("service_subcategory")).toBe("601");
  });

  it("files under the original category after switching away and back", async () => {
    const user = userEvent.setup();
    renderForm();

    await pickCategory(user, /Facilities Management/);
    await chooseSubcategoryAndService(user, "601", "301", "Hall furniture setup");
    await pickCategory(user, /^ICT/);
    await chooseSubcategoryAndService(user, "501", "201", "New staff laptop");
    const body = await finishAndSubmit(user);

    expect(body.get("service")).toBe("201");
    expect(body.get("department")).toBe("1");
    expect(body.get("category")).toBe("71");
    expect(body.get("service_subcategory")).toBe("501");
  });
});

describe("Request form — the request always matches the service picked", () => {
  it("files a service under the service's own department, not the one the form shows", async () => {
    // A catalogue row that disagrees with where it is listed (a service moved
    // to Security but still shown under ICT's subcategory, say). The backend
    // rejects a department that differs from the service's, so the request
    // goes by the service itself.
    const moved = service(401, "Camera footage check", 3, 71, 501);
    const original = vi.mocked(apiClient.get).getMockImplementation()!;
    vi.mocked(apiClient.get).mockImplementation((async (
      url: string,
      config?: { params?: Record<string, unknown> }
    ) => {
      if (url === "/services/" && String(config?.params?.department) === "1") {
        return { data: [SERVICES[0], moved] };
      }
      return original(url, config as never);
    }) as never);
    const user = userEvent.setup();
    renderForm();

    await chooseSubcategoryAndService(user, "501", "401", "Camera footage check");
    const body = await finishAndSubmit(user);

    expect(body.get("service")).toBe("401");
    expect(body.get("department")).toBe("3");
    expect(body.get("category")).toBe("71");
    expect(body.get("service_subcategory")).toBe("501");
  });

  it("finds a service that is not in the page's own department list", async () => {
    const user = userEvent.setup();
    renderForm();

    // Facilities' service, chosen while the page itself is ICT's: it is found
    // among all services and sent with Facilities' own details.
    await pickCategory(user, /Facilities Management/);
    await chooseSubcategoryAndService(user, "601", "301", "Hall furniture setup");
    const body = await finishAndSubmit(user);

    expect(body.get("department")).toBe("2");
    expect(body.get("category")).toBe("72");
    expect(body.get("service_subcategory")).toBe("601");
  });
});
