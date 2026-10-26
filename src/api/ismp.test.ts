import { afterEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "./client";
import { submitServiceRequest } from "./ismp";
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
