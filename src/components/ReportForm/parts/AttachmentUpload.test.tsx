import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "../../../api/client";
import { installApiMock } from "../../../test/apiMock";
import { AttachmentUpload } from "./AttachmentUpload";

function renderUpload() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <AttachmentUpload files={[]} onChange={vi.fn()} />
    </QueryClientProvider>
  );
}

describe("AttachmentUpload", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("uses the rules returned by the backend", async () => {
    installApiMock();
    renderUpload();

    const picker = screen.getByTestId("file-upload-input");
    await waitFor(() => expect(picker).toBeEnabled());
    expect(picker).toHaveAttribute("accept", ".jpg,.jpeg,.png,.pdf,.doc,.xls,.ppt,.docx,.xlsx,.pptx");
    expect(screen.getByText(/Accepted files:/)).toBeInTheDocument();
  });

  it("waits for the backend rules before enabling file selection", async () => {
    let resolveRequest: ((response: { data: unknown }) => void) | undefined;
    vi.spyOn(apiClient, "get").mockImplementation(
      (() =>
        new Promise((resolve) => {
          resolveRequest = resolve;
        })) as never
    );
    renderUpload();

    expect(screen.getByRole("status")).toHaveTextContent(
      "Loading attachment rules…"
    );
    expect(screen.getByTestId("file-upload-input")).toBeDisabled();

    resolveRequest?.({
      data: {
        extensions: [".pdf"],
        mime_types: ["application/pdf"],
        accept: ".pdf",
        max_attachments: 2,
        max_total_size_bytes: 10_000,
      },
    });
    await waitFor(() =>
      expect(screen.getByTestId("file-upload-input")).toBeEnabled()
    );
    expect(screen.getByTestId("file-upload-input")).toHaveAttribute(
      "accept",
      ".pdf"
    );
  });

  it("shows an error and retry when the backend rules request fails", async () => {
    installApiMock({ failWith: { "/attachments/rules/": 403 } });
    renderUpload();

    expect(
      await screen.findByText(
        "Attachment rules are unavailable. Please try again."
      )
    ).toBeInTheDocument();
    expect(screen.getByTestId("file-upload-input")).toBeDisabled();

    const callsBeforeRetry = vi.mocked(apiClient.get).mock.calls.filter(
      ([url]) => url === "/attachments/rules/"
    ).length;
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() =>
      expect(
        vi
          .mocked(apiClient.get)
          .mock.calls.filter(([url]) => url === "/attachments/rules/").length
      ).toBeGreaterThan(callsBeforeRetry)
    );
  });

  it("does not accept an empty or unusable rules response", async () => {
    installApiMock({
      attachmentRules: {
        extensions: [],
        mime_types: [],
        accept: "",
        max_attachments: 0,
        max_total_size_bytes: 0,
      },
    });
    renderUpload();

    expect(
      await screen.findByText(
        "Attachment rules are unavailable. Please try again."
      )
    ).toBeInTheDocument();
    expect(screen.getByTestId("file-upload-input")).toBeDisabled();
  });
});
