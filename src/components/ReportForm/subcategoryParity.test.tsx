import type { ReactElement } from "react";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Shield } from "lucide-react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "../../api/client";
import type { Department } from "../../data/departments";
import { installApiMock } from "../../test/apiMock";
import { ReportForm } from "./ReportForm";

/**
 * Both variants must read their subcategories from the very same endpoint and
 * show the same document subcategories and order for the same department.
 */

const ICT: Department = {
  id: "1",
  name: "Information and Communication Technology",
  description: "",
  shortName: "ICT",
  image: "",
  tagline: "",
  about: "",
  faqs: [],
  icon: Shield,
  allowAnonymous: false,
};

function renderWithClient(node: ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>{node}</QueryClientProvider>
  );
}

interface ShownOption {
  group: string | null;
  value: string;
  label: string;
}

/** The subcategory dropdown values and labels as the person sees them. */
function shownOptions(id: string): ShownOption[] {
  const select = document.getElementById(id) as HTMLSelectElement | null;
  if (!select) throw new Error(`No <select id="${id}"> on the page`);
  return Array.from(select.options)
    .filter((option) => option.value !== "")
    .map((option) => {
      const parent = option.parentElement;
      return {
        group: parent instanceof HTMLOptGroupElement ? parent.label : null,
        value: option.value,
        label: option.text,
      };
    });
}

const departmentSubcategoryCalls = () =>
  vi
    .mocked(apiClient.get)
    .mock.calls.map(([url]) => url)
    .filter((url) => url === "/departments/1/subcategories/");

describe("Subcategory dropdown parity", () => {
  beforeEach(() => {
    installApiMock();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("shows the same options, headings and order in both variants", async () => {
    renderWithClient(<ReportForm departmentId="1" onSubmit={vi.fn()} />);
    await waitFor(() =>
      expect(
        within(
          screen.getByRole("combobox", { name: /^subcategory/i })
        ).getByRole("option", { name: "Campus Outage" })
      ).toBeInTheDocument()
    );
    const staffOptions = shownOptions("subcategory");
    cleanup();

    renderWithClient(
      <ReportForm variant="public" department={ICT} onBack={vi.fn()} />
    );
    await waitFor(() =>
      expect(
        within(
          screen.getByRole("combobox", { name: /^subcategory/i })
        ).getByRole("option", { name: "Campus Outage" })
      ).toBeInTheDocument()
    );
    const publicOptions = shownOptions("pr-f-subcategory");

    expect(publicOptions).toEqual(staffOptions);
    expect(publicOptions).toEqual([
      // The option value is the backend subcategory id.
      { group: null, value: "100", label: "Campus Outage" },
      { group: null, value: "101", label: "Classroom Tech Failure" },
      { group: null, value: "102", label: "Critical Utility Breakdown" },
    ]);
  });

  it("reads them from the same endpoint for the same department", async () => {
    renderWithClient(<ReportForm departmentId="1" onSubmit={vi.fn()} />);
    await waitFor(() =>
      expect(
        within(
          screen.getByRole("combobox", { name: /^subcategory/i })
        ).getByRole("option", { name: "Campus Outage" })
      ).toBeInTheDocument()
    );
    cleanup();

    renderWithClient(
      <ReportForm variant="public" department={ICT} onBack={vi.fn()} />
    );
    await waitFor(() =>
      expect(
        within(
          screen.getByRole("combobox", { name: /^subcategory/i })
        ).getByRole("option", { name: "Campus Outage" })
      ).toBeInTheDocument()
    );

    expect(departmentSubcategoryCalls()).toHaveLength(2);
  });
});
