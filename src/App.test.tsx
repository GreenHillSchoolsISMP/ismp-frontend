import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "./App";
import { getHealth } from "./api/client";

vi.mock("./api/client", () => ({
  getHealth: vi.fn()
}));

const mockGetHealth = vi.mocked(getHealth);

function renderApp() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } }
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  );
}

describe("ISMP frontend foundation", () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    mockGetHealth.mockReset();
  });

  it("shows the API health response", async () => {
    mockGetHealth.mockResolvedValue({ status: "ok" });

    renderApp();

    expect(await screen.findByText("API status: ok")).toBeInTheDocument();
  });

  it("shows a useful message when the API is unavailable", async () => {
    mockGetHealth.mockRejectedValue(new Error("network unavailable"));

    renderApp();

    expect(await screen.findByText("API unavailable")).toBeInTheDocument();
  });
});
