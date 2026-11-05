import { afterEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "./client";
import {
  fetchIncidentTitleOptions,
  incidentTitleText,
  resolveTicket,
  submitServiceRequest,
} from "./ismp";
import type { TicketDto } from "./types";

describe("submitServiceRequest", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("posts the service request fields and attachments as multipart form data", async () => {
    const response: TicketDto = {
      id: 1,
      ticketNumber: "REQ-20261021-0001",
      ticket_type: "SERVICE",
      status: "SUBMITTED",
      service: 20,
      category: "Access Control",
      description: "Replacement for a damaged badge",
      reportedBy: "Okello John",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const post = vi
      .spyOn(apiClient, "post")
      .mockResolvedValue({ data: response } as never);
    const attachment = new File(["photo"], "badge.jpg", {
      type: "image/jpeg",
    });

    await expect(
      submitServiceRequest({
        service: 20,
        category: 10,
        campus: 1,
        title: "New staff ID badge",
        service_location: "Administration block",
        required_by: "2026-10-26T09:30:00.000Z",
        description: "Replacement for a damaged badge",
        attachments: [attachment],
      })
    ).resolves.toEqual(response);

    const [url, body, config] = post.mock.calls[0];
    expect(url).toBe("/services/");
    expect(body).toBeInstanceOf(FormData);
    expect(config?.headers).toMatchObject({
      "Content-Type": "multipart/form-data",
    });
    const formData = body as FormData;
    expect(formData.get("service")).toBe("20");
    expect(formData.get("category")).toBe("10");
    expect(formData.get("campus")).toBe("1");
    expect(formData.get("title")).toBe("New staff ID badge");
    expect(formData.get("service_location")).toBe("Administration block");
    expect(formData.get("required_by")).toBe("2026-10-26T09:30:00.000Z");
    expect(formData.get("description")).toBe("Replacement for a damaged badge");
    expect(formData.get("attachments")).toBe(attachment);
    expect(formData.has("reportedBy")).toBe(false);
  });

  it("omits required-by when no date was selected", async () => {
    vi.spyOn(apiClient, "post").mockResolvedValue({ data: {} } as never);

    await submitServiceRequest({
      service: 20,
      category: 10,
      campus: 1,
      title: "New staff ID badge",
      service_location: "Administration block",
      description: "Replacement for a damaged badge",
    });

    const body = vi.mocked(apiClient.post).mock.calls[0][1] as FormData;
    expect(body.has("required_by")).toBe(false);
  });
});
describe("resolveTicket", () => {
  afterEach(() => vi.restoreAllMocks());

  it("sends RESOLVED with the resolution summary to the ticket's status endpoint", async () => {
    const result = {
      ticket_number: "INC-20261104-0021",
      kind: "incident",
      status: "RESOLVED",
      status_label: "Resolved",
      resolution_summary: "Replaced the faulty cable.",
      resolved_at: "2026-11-05T09:30:00Z",
      last_updated: "2026-11-05T09:30:00Z",
    };
    const patch = vi.spyOn(apiClient, "patch").mockResolvedValue({ data: result });

    await expect(
      resolveTicket("INC-20261104-0021", "Replaced the faulty cable.")
    ).resolves.toEqual(result);

    expect(patch).toHaveBeenCalledWith(
      "/technician/tickets/INC-20261104-0021/status/",
      { status: "RESOLVED", resolution_summary: "Replaced the faulty cable." }
    );
  });

  it("encodes the ticket number in the path", async () => {
    const patch = vi.spyOn(apiClient, "patch").mockResolvedValue({ data: {} });

    await resolveTicket("INC 1/2", "Done.");

    expect(patch).toHaveBeenCalledWith(
      "/technician/tickets/INC%201%2F2/status/",
      { status: "RESOLVED", resolution_summary: "Done." }
    );
  });

  it("lets backend validation errors reach the caller", async () => {
    const failure = new Error("Request failed with status code 400");
    vi.spyOn(apiClient, "patch").mockRejectedValue(failure);

    await expect(resolveTicket("INC-20261104-0021", "")).rejects.toBe(failure);
  });
});

describe("fetchIncidentTitleOptions", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("asks for the options of one subcategory", async () => {
    const get = vi
      .spyOn(apiClient, "get")
      .mockResolvedValue({ data: [{ id: 1, title: "Printer jam" }] } as never);

    const rows = await fetchIncidentTitleOptions(12);

    expect(get).toHaveBeenCalledWith("/incident-title-options/", {
      params: { subcategory: 12 },
    });
    expect(rows).toEqual([{ id: 1, title: "Printer jam" }]);
  });

  it("unwraps a paginated answer", async () => {
    vi.spyOn(apiClient, "get").mockResolvedValue({
      data: { results: [{ id: 2, name: "Sewer leak" }] },
    } as never);

    expect(await fetchIncidentTitleOptions("3")).toEqual([
      { id: 2, name: "Sewer leak" },
    ]);
  });

  it("reads the text from whichever field carries it", () => {
    expect(incidentTitleText({ id: 1, title: " A " })).toBe("A");
    expect(incidentTitleText({ id: 2, name: "B" })).toBe("B");
    expect(incidentTitleText({ id: 3, label: "C" })).toBe("C");
    expect(incidentTitleText({ id: 4 })).toBe("");
  });
});
