import { afterEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "./client";
import { verifyPublicReport } from "./publicTracking";

const RESPONSE = {
  ticket_number: "INC-20261028-0016",
  title: "Theft at Block B",
  status: "IN_PROGRESS",
  progress_message: "Your incident is being worked on.",
  department_name: "Security",
  category_name: "Theft",
  campus_name: "Main — Kasoa",
  last_updated: "2026-10-04T09:00:00Z",
  stage_dates: {
    open: "2026-10-01T09:00:00Z",
    in_progress: "2026-10-02T09:00:00Z",
    pending: null,
    pending_parts: null,
    resolved: null,
    closed: null,
  },
  updates: [
    { label: "Accepted by the technician", at: "2026-10-02T09:00:00Z" },
    { label: "Received", at: "2026-10-01T09:00:00Z" },
  ],
};

function httpFailure(status: number) {
  return Object.assign(new Error(`Request failed with status ${status}.`), {
    isAxiosError: true,
    response: { status, data: { error: "Request failed." } },
  });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("verifyPublicReport", () => {
  it("posts the ticket number and proof and maps public response fields", async () => {
    const post = vi
      .spyOn(apiClient, "post")
      .mockResolvedValue({ data: RESPONSE } as never);

    await expect(
      verifyPublicReport({
        ticketNumber: "INC-20261028-0016",
        proof: "+256772123456",
      })
    ).resolves.toEqual({
      ticketNumber: "INC-20261028-0016",
      title: "Theft at Block B",
      status: "IN_PROGRESS",
      progressMessage: "Your incident is being worked on.",
      department: "Security",
      category: "Theft",
      campus: "Main — Kasoa",
      lastUpdated: "2026-10-04T09:00:00Z",
      stageDates: RESPONSE.stage_dates,
      updates: RESPONSE.updates,
    });

    expect(post).toHaveBeenCalledWith("/tickets/track/verify/", {
      ticket_number: "INC-20261028-0016",
      proof: "+256772123456",
    });
  });

  it.each([403, 404])("returns no match for status %s", async (status) => {
    vi.spyOn(apiClient, "post").mockRejectedValue(httpFailure(status));

    await expect(
      verifyPublicReport({
        ticketNumber: "INC-20261028-0016",
        proof: "K7M2-9QXA",
      })
    ).resolves.toBeNull();
  });

  it.each([401, 429, 500])("surfaces status %s as an API error", async (status) => {
    vi.spyOn(apiClient, "post").mockRejectedValue(httpFailure(status));

    await expect(
      verifyPublicReport({
        ticketNumber: "INC-20261028-0016",
        proof: "K7M2-9QXA",
      })
    ).rejects.toMatchObject({ status });
  });
});
