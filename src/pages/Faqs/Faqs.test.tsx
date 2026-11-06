import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { apiClient } from "../../api/client";
import { queryClient } from "../../api/queryClient";
import { AppProviders } from "../../context/AppProviders";
import { installApiMock } from "../../test/apiMock";
import { FaqDetail, FaqsIndex } from "./Faqs";

function renderFaqs(path = "/faqs") {
  return render(
    <AppProviders>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/faqs" element={<FaqsIndex />} />
          <Route path="/faqs/:departmentId" element={<FaqDetail />} />
        </Routes>
      </MemoryRouter>
    </AppProviders>
  );
}

describe("FAQ pages", () => {
  beforeEach(() => {
    queryClient.clear();
    installApiMock();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    queryClient.clear();
  });

  it("shows a clear error and retries when the FAQ endpoint fails", async () => {
    vi.restoreAllMocks();
    installApiMock({ failWith: { "/faqs/": 403 } });
    renderFaqs();

    expect(await screen.findByText("FAQs are unavailable")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "We couldn't load this right now. Please try again."
    );
    const callsBeforeRetry = vi.mocked(apiClient.get).mock.calls.filter(
      ([url]) => url === "/faqs/"
    ).length;
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await screen.findByText("FAQs are unavailable");
    expect(
      vi.mocked(apiClient.get).mock.calls.filter(([url]) => url === "/faqs/")
        .length
    ).toBeGreaterThan(callsBeforeRetry);
  });

  it("does not display bundled FAQs when the backend returns none", async () => {
    vi.restoreAllMocks();
    installApiMock({ departmentFaqs: {} });
    renderFaqs();

    expect(await screen.findByText("No FAQs available yet")).toBeInTheDocument();
    expect(screen.queryByText("How do I request ICT support?")).toBeNull();
  });

  it("displays the department answers returned by the backend", async () => {
    renderFaqs();

    expect(
      await screen.findByText("How do I request ICT support?")
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: "How do I request ICT support?" })
    );
    expect(
      screen.getByText("Submit an incident and the ICT team will respond.")
    ).toBeInTheDocument();
  });

  it("shows a clear error on a department FAQ page when loading its answers fails", async () => {
    vi.restoreAllMocks();
    installApiMock({ failWith: { "/faqs/": 403 } });
    renderFaqs("/faqs/1");

    expect(await screen.findByText("FAQs are unavailable")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Try again" })
    ).toBeInTheDocument();
  });
});
