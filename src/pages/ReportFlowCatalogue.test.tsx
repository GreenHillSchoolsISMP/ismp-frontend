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
import { OTHER_SERVICE } from "../components/ReportForm/serviceFields";

configure({ asyncUtilTimeout: 15_000 });
vi.setConfig({ testTimeout: 20_000 });

/**
 * What the service request page sends to `POST /services/` for the new
 * catalogue flow: a listed service under a subcategory, and a typed ("Other")
 * service. Both leave out the location.
 */

const SERVICE = {
  id: 201,
  name: "New staff hardware provisioning",
  description: "",
  category: 71,
  category_name: "ICT Services",
  department: 2,
  department_name: "Facilities Management",
  approval_person: "",
  fulfilment_target: "",
  requirements: "",
  eligibility: "",
  requires_purchase: false,
  service_subcategory: 501,
  form_fields: [],
} as ServiceDto;

function installCatalogue() {
  installApiMock({
    services: [SERVICE],
    serviceCategories: [
      { id: 71, name: "ICT Services", description: "", department: 2 },
    ],
    serviceSubcategories: {
      71: [{ id: 501, name: "Devices & Hardware", service_category: 71 }],
    },
  });
}

function renderPage() {
  return render(
    <AppProviders>
      <MemoryRouter initialEntries={["/request-service/2"]}>
        <Routes>
          <Route
            path="/request-service/:departmentId"
            element={<ReportFlow mode="service" />}
          />
        </Routes>
      </MemoryRouter>
    </AppProviders>
  );
}

const serviceSelect = () =>
  screen.getByRole("combobox", { name: /^service(?!\s+title)/i });

async function chooseSubcategory(user: ReturnType<typeof userEvent.setup>) {
  const select = await screen.findByRole("combobox", { name: /^subcategory/i });
  await waitFor(() =>
    expect(
      within(select).getByRole("option", { name: "Devices & Hardware" })
    ).toBeInTheDocument()
  );
  await user.selectOptions(select, "501");
}

async function stepTwoAndThree(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: /^next$/i }));
  await waitFor(() =>
    expect(
      screen.getByRole("option", { name: /Greenhill Kibuli/i })
    ).toBeInTheDocument()
  );
  await user.selectOptions(
    screen.getByRole("combobox", { name: /^campus/i }),
    "1"
  );
  await waitFor(() =>
    expect(
      screen.getByRole("option", {
        name: "Greenhill Academy Primary - Kibuli",
      })
    ).toBeInTheDocument()
  );
  await user.selectOptions(
    screen.getByRole("combobox", { name: /^school/i }),
    "2"
  );
  await user.click(screen.getByRole("button", { name: /^next$/i }));
  await user.type(
    screen.getByRole("textbox", { name: /^description/i }),
    "Needed before the new term starts"
  );
  await user.click(screen.getByRole("button", { name: /submit request/i }));
  // The request is read back first: confirm it.
  const review = await screen.findByRole("dialog", {
    name: /review your request/i,
  });
  await user.click(
    within(review).getByRole("button", { name: /submit request/i })
  );
}

function postedForm(): FormData {
  const call = vi
    .mocked(apiClient.post)
    .mock.calls.find(([url]) => url === "/services/");
  expect(call).toBeDefined();
  return call?.[1] as FormData;
}

describe("ReportFlow — service catalogue payload", () => {
  beforeEach(() => {
    installCatalogue();
    queryClient.clear();
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
    vi.restoreAllMocks();
  });

  it("sends the service, its subcategory and the department, but no location", async () => {
    const user = userEvent.setup();
    renderPage();

    await chooseSubcategory(user);
    await waitFor(() =>
      expect(
        within(serviceSelect()).getByRole("option", {
          name: "New staff hardware provisioning",
        })
      ).toBeInTheDocument()
    );
    await user.selectOptions(serviceSelect(), "201");
    const titleSelect = screen.getByRole("combobox", {
      name: /^service title/i,
    }) as HTMLSelectElement;
    await waitFor(() =>
      expect(Array.from(titleSelect.options).some((o) => o.value)).toBe(true)
    );
    const first = Array.from(titleSelect.options).find((o) => o.value)!;
    await user.selectOptions(titleSelect, first.value);
    if (first.value.startsWith("__")) {
      await user.type(
        screen.getByRole("textbox", { name: /^your service title/i }),
        "New laptop for a new staff member"
      );
    }
    await stepTwoAndThree(user);

    await waitFor(() => expect(postedForm()).toBeDefined());
    const body = postedForm();
    expect(body.get("service")).toBe("201");
    expect(body.get("service_subcategory")).toBe("501");
    expect(body.get("department")).toBe("2");
    expect(body.get("category")).toBe("71");
    expect(body.get("service_other")).toBeNull();
    expect(body.get("school")).toBe("2");
    expect(body.get("service_location")).toBeNull();
  });

  it("sends only the typed service name for Other, routed by department", async () => {
    const user = userEvent.setup();
    renderPage();

    await chooseSubcategory(user);
    await waitFor(() =>
      expect(
        within(serviceSelect()).getByRole("option", { name: "Other" })
      ).toBeInTheDocument()
    );
    await user.selectOptions(serviceSelect(), OTHER_SERVICE);
    await user.type(
      screen.getByRole("textbox", { name: /the service you need/i }),
      "Hall projector hire"
    );
    await user.type(
      screen.getByRole("textbox", { name: /^your service title/i }),
      "Projector for the hall"
    );
    await stepTwoAndThree(user);

    await waitFor(() => expect(postedForm()).toBeDefined());
    const body = postedForm();
    expect(body.get("service")).toBeNull();
    expect(body.get("service_other")).toBe("Hall projector hire");
    expect(body.get("service_subcategory")).toBe("501");
    expect(body.get("department")).toBe("2");
    expect(body.get("title")).toBe("Projector for the hall");
    expect(body.get("service_location")).toBeNull();
  });
});
