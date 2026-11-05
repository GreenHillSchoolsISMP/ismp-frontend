import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactElement } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Shield } from "lucide-react";
import { ReportForm } from "./ReportForm";
import type { Department } from "../../data/departments";
import { installApiMock } from "../../test/apiMock";

/**
 * One form, two platforms: the shared component has to stay whatever the
 * platform needs it to be. These tests render both variants and check that they
 * walk the two parts with the same arrows, heading and category chip, and that
 * neither of them brings back the old Next button or part 1 notice.
 */

const DEPARTMENT: Department = {
  id: "1",
  name: "Security",
  description: "Security description",
  shortName: "Security",
  image: "",
  tagline: "Security tagline",
  about: "",
  faqs: [],
  icon: Shield,
  allowAnonymous: false,
};

function renderWithQueryClient(element: ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>{element}</QueryClientProvider>
  );
}

beforeEach(() => {
  installApiMock();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("ReportForm variants", () => {
  it("opens the staff form when no platform is named", () => {
    renderWithQueryClient(<ReportForm departmentId="1" />);

    expect(
      screen.getByRole("heading", { level: 1, name: "Report Incident" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Previous part" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Next part" })
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^next$/i })).toBeNull();
    expect(
      screen.queryByText("Only the team handling your report sees it.")
    ).not.toBeInTheDocument();
  });

  it("opens the public form with the staff heading and chip", () => {
    renderWithQueryClient(
      <ReportForm variant="public" department={DEPARTMENT} onBack={vi.fn()} />
    );

    expect(
      screen.getByRole("heading", { level: 1, name: "Report Incident" })
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Let us know what happened. Please provide as much detail as possible."
      )
    ).toBeInTheDocument();
    expect(screen.getByText("Category")).toBeInTheDocument();
    expect(
      screen.queryByText("Only the team handling your report sees it.")
    ).not.toBeInTheDocument();
  });

  it("walks both variants with the same arrows and no part 1 notice", () => {
    for (const variant of ["staff", "public"] as const) {
      const { unmount } = renderWithQueryClient(
        variant === "staff" ? (
          <ReportForm departmentId="1" />
        ) : (
          <ReportForm
            variant="public"
            department={DEPARTMENT}
            onBack={vi.fn()}
          />
        )
      );

      expect(screen.getByRole("button", { name: "Previous part" })).toBeDisabled();
      expect(screen.getByRole("button", { name: "Next part" })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /^next$/i })).toBeNull();
      expect(screen.queryByRole("dialog")).toBeNull();

      unmount();
    }
  });
});
