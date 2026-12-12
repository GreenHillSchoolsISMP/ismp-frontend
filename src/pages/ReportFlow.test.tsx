import { cleanup, configure, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AppProviders } from "../context/AppProviders";
import { apiClient } from "../api/client";
import { queryClient } from "../api/queryClient";
import { installApiMock } from "../test/apiMock";
import type { ServiceDto } from "../api/types";
import App from "../App";
import ReportFlow from "./ReportFlow";
import { OTHER_INCIDENT_TITLE } from "../components/ReportForm/incidentTitles";

/**
 * The staff shell is a lazy route, and a loaded machine can take over a second
 * to fetch and paint it. Give every query room to wait instead of racing the
 * 1 s default.
 */
configure({ asyncUtilTimeout: 15_000 });
vi.setConfig({ testTimeout: 20_000 });

describe("ReportFlow service submission", () => {
  beforeEach(() => {
    installApiMock();
    queryClient.clear();
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
    vi.restoreAllMocks();
  });

  it("maps the form values to the backend service request fields", async () => {
    vi.restoreAllMocks();
    installApiMock({
      services: [
        {
          id: 20,
          name: "New ID Badge",
          description: "Replacement badges",
          category: 10,
          category_name: "Access Control",
          department: 2,
          department_name: "Facilities Management",
          approval_person: "Facilities Manager",
          fulfilment_target: "3 working days",
          requirements: "Photo",
          eligibility: "All staff",
          requires_purchase: false,
          form_fields: [
            {
              key: "quantity",
              label: "Number of items",
              type: "integer",
              required: true,
              min: 1,
              max: 4,
            },
          ],
        } as ServiceDto,
      ],
    });
    const user = userEvent.setup();
    render(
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

       // The service comes first; the title list depends on it.
    await waitFor(() =>
      expect(
        screen.getByRole("option", { name: "New ID Badge" })
      ).toBeInTheDocument()
    );
    await user.selectOptions(
      screen.getByRole("combobox", { name: /^service(?!\s+title)/i }),
      "20"
    );

    // The title is a dropdown now: take the first choice, or type one under
    // "Others" when the backend lists none.
    const titleSelect = screen.getByRole("combobox", {
      name: /^service title/i,
    }) as HTMLSelectElement;
    await waitFor(() =>
      expect(Array.from(titleSelect.options).some((o) => o.value)).toBe(true)
    );
    const firstTitle = Array.from(titleSelect.options).find((o) => o.value)!;
    await user.selectOptions(titleSelect, firstTitle.value);
    if (firstTitle.value === OTHER_INCIDENT_TITLE) {
      await user.type(
        screen.getByRole("textbox", { name: /^your service title/i }),
        "New staff ID badge"
      );
    }
    await user.click(screen.getByRole("button", { name: /^next$/i }));
    
    // Step 2: where and when.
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

    // Two days ahead, at 3:30 PM, picked as a date and an AM/PM time.
    const localRequiredBy = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
    const requiredDay = new Date(
      localRequiredBy.getTime() -
        localRequiredBy.getTimezoneOffset() * 60_000
    )
      .toISOString()
      .slice(0, 10);
    const requiredByValue = `${requiredDay}T15:30`;
    fireEvent.change(screen.getByLabelText("Required by (optional)"), {
      target: { value: requiredDay },
    });
    await user.selectOptions(screen.getByLabelText("Required by: hour"), "3");
    await user.selectOptions(screen.getByLabelText("Required by: minute"), "30");
    await user.selectOptions(
      screen.getByLabelText("Required by: AM or PM"),
      "PM"
    );
    await user.click(screen.getByRole("button", { name: /^next$/i }));

    // Step 3: the service's own questions.
    await user.type(screen.getByLabelText(/number of items/i), "2");
    await user.click(screen.getByRole("button", { name: /^next$/i }));

    // Step 4: the description, then the review before sending.
    await user.type(
      screen.getByRole("textbox", { name: /^description/i }),
      "Replacement for a damaged badge"
    );

    await user.click(screen.getByRole("button", { name: /submit request/i }));
    const review = await screen.findByRole("dialog", {
      name: /review your request/i,
    });
    await user.click(
      within(review).getByRole("button", { name: /submit request/i })
    );

    const post = vi.mocked(apiClient.post);
    let body: FormData | undefined;
    await waitFor(() => {
      const call = post.mock.calls.find(([url]) => url === "/services/");
      expect(call).toBeDefined();
      body = call?.[1] as FormData;
      expect(body.get("title")).toBe("New staff ID badge");
    });

    expect(body?.get("service")).toBe("20");
    expect(body?.get("category")).toBe("10");
    expect(body?.get("campus")).toBe("1");
    expect(body?.get("school")).toBe("2");
    // Service requests no longer ask for a location, so none is sent.
    expect(body?.get("service_location")).toBeNull();
    // The request is filed under the department the form is open for.
    expect(body?.get("department")).toBe("2");
    expect(body?.get("required_by")).toBe(
      new Date(requiredByValue).toISOString()
    );
    expect(body?.get("description")).toBe("Replacement for a damaged badge");
    expect(body?.get("service_details")).toBe(
      JSON.stringify({ quantity: 2 })
    );
    expect(body?.get("reportedBy")).toBeNull();

    const successDialog = await screen.findByRole("dialog");
    const successActions = successDialog.querySelector(
      ".form-success__actions"
    );
    expect(successActions).not.toBeNull();
    const successActionButtons = successActions?.querySelectorAll("button");
    expect(successActionButtons).toHaveLength(1);
    expect(successActionButtons?.[0]).toHaveAccessibleName("Done");
    expect(
      within(successDialog).getByRole("button", {
        name: "Close success message",
      })
    ).toBeInTheDocument();
  }, 20_000);
});

const FORM_PAGES = [
  {
    mode: "incident",
    path: "/report-incident/1",
    heading: "Report Incident",
    backHeading: "Incident categories",
    navLabel: "Report an incident",
  },
  {
    mode: "service",
    path: "/request-service/2",
    heading: "Request Service",
    backHeading: "Service categories",
    navLabel: "Request a service",
  },
] as const;

/** Renders one of the two staff form pages inside the app's providers. */
function renderFlowPage(mode: "incident" | "service") {
  const path = mode === "service" ? "/request-service/2" : "/report-incident/1";

  return render(
    <AppProviders>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route
            path="/report-incident/:departmentId"
            element={<ReportFlow mode="incident" />}
          />
          <Route
            path="/request-service/:departmentId"
            element={<ReportFlow mode="service" />}
          />
          {/* Stand-ins for the category pickers the card's back arrow returns to. */}
          <Route
            path="/report-incident"
            element={<h1>Incident categories</h1>}
          />
          <Route
            path="/request-service"
            element={<h1>Service categories</h1>}
          />
        </Routes>
      </MemoryRouter>
    </AppProviders>
  );
}

describe("Staff form page chrome", () => {
  beforeEach(() => {
    installApiMock();
    queryClient.clear();
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
    vi.restoreAllMocks();
  });

  it.each(FORM_PAGES)(
    "wears the shared page header on the $mode page",
    async ({ mode, heading }) => {
      renderFlowPage(mode);

      expect(
        await screen.findByRole("heading", { level: 1, name: heading })
      ).toBeInTheDocument();

      // The forms are staff pages too, so they wear the same header as every
      // other staff page instead of a page-level bar of their own.
      const headers = document.querySelectorAll(".page-header");
      expect(headers).toHaveLength(1);
      const header = headers[0] as HTMLElement;
      expect(header).not.toHaveTextContent("GreenHill Schools");
      expect(
        within(header).getByRole("group", { name: "Page controls" })
      ).toBeInTheDocument();
      expect(
        within(header).getByRole("button", { name: "Settings and more" })
      ).toBeInTheDocument();
      // At 768px and up the rail is permanently on screen, so the header has
      // no drawer button and the ⋮ stays the last control in the row.
      expect(
        within(header).queryByRole("button", { name: "Open navigation" })
      ).toBeNull();

      const controls = within(header).getByRole("group", {
        name: "Page controls",
      });
      const labels = Array.from(controls.querySelectorAll("button, a")).map(
        (element) =>
          element.getAttribute("aria-label") ?? element.textContent?.trim()
      );
      expect(labels[labels.length - 1]).toBe("Settings and more");
    }
  );

  it.each(FORM_PAGES)(
    "keeps the form card's header and its back arrow on the $mode page",
    async ({ mode, backHeading }) => {
      const user = userEvent.setup();
      renderFlowPage(mode);

      const card = document.querySelector(".form-card") as HTMLElement;
      expect(card).not.toBeNull();
      expect(card.querySelector(".staff-logo")).not.toBeNull();

      await user.click(within(card).getByRole("button", { name: "Go back" }));

      expect(
        screen.getByRole("heading", { level: 1, name: backHeading })
      ).toBeInTheDocument();
    }
  );

  it.each(FORM_PAGES)(
    "shows the phone bottom navigation on the $mode page",
    async ({ mode }) => {
      renderFlowPage(mode);

      const nav = screen.getByRole("navigation", { name: "Primary" });
      for (const label of ["Home", "My tickets", "Notifications"]) {
        expect(
          within(nav).getByRole("link", { name: label })
        ).toBeInTheDocument();
      }

      // The forms sit outside the four tabs, so the highlighted item is the
      // same as on the category pages that lead here: none.
      expect(
        within(nav).queryAllByRole("link", { current: "page" })
      ).toHaveLength(0);
    }
  );

  it.each(FORM_PAGES)(
    "shows the staff side navigation on the $mode page",
    async ({ path, heading, navLabel }) => {
      render(
        <MemoryRouter initialEntries={[path]}>
          <App />
        </MemoryRouter>
      );

      await screen.findByRole("heading", { level: 1, name: heading });

      const rail = screen.getByRole("complementary", {
        name: "Application sections",
      });
      expect(within(rail).getByRole("link", { name: "Home" })).toHaveAttribute(
        "href",
        "/staff/home"
      );
      // The rail marks the form the reader is on, as on the other staff pages.
      expect(within(rail).getByRole("link", { name: navLabel })).toHaveAttribute(
        "aria-current",
        "page"
      );

      // Inside the staff shell the header carries the page controls, and no
      // drawer button: at this width the rail is always on screen.
      const header = document.querySelector(".page-header") as HTMLElement;
      expect(header).not.toBeNull();
      expect(
        within(header).queryByRole("button", { name: "Open navigation" })
      ).toBeNull();
      expect(
        within(header).getByRole("group", { name: "Page controls" })
      ).toBeInTheDocument();
    }
  );

  it("gives the other staff pages the same header", async () => {
    render(
      <MemoryRouter initialEntries={["/staff"]}>
        <App />
      </MemoryRouter>
    );

    // The staff pages are code-split, so wait for the lazy route to land.
    const header = await screen.findByTestId("page-header");
    expect(header).not.toHaveTextContent("GreenHill Schools");
    expect(document.querySelectorAll(".page-header")).toHaveLength(1);
    // The rail is always on screen at this width, so nothing opens it.
    expect(
      within(header).queryByRole("button", { name: "Open navigation" })
    ).toBeNull();
    expect(
      within(header).getByRole("button", { name: "Settings and more" })
    ).toBeInTheDocument();
  });
});
