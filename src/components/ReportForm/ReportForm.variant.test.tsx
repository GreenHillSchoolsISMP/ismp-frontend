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
 * platform needs it to be. These tests render both variants and check the
 * chrome each platform owns: the staff artwork band and part arrows against
 * the public team heading, Next button and privacy note.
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
      screen.queryByText("Only the team handling your report sees it.")
    ).not.toBeInTheDocument();
  });

  it("opens the public form when the public variant is asked for", () => {
    renderWithQueryClient(
      <ReportForm variant="public" department={DEPARTMENT} onBack={vi.fn()} />
    );

    expect(
      screen.getByRole("heading", {
        level: 2,
        name: "Security: tell us what happened",
      })
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /next/i })).toBeInTheDocument();
    expect(
      screen.getByText("Only the team handling your report sees it.")
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Previous part" })
    ).not.toBeInTheDocument();
  });
});
