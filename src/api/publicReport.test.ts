import type { AxiosResponse } from "axios";
import { afterEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "./client";
import {
  failureMessage,
  newTrackingCode,
  submitPublicReport,
  type PublicReportFields,
} from "./publicReport";

const NAMED: PublicReportFields = {
  department: 7,
  subcategory: 12,
  campus: 3,
  title: "Theft at Block B",
  location: "Block B, Room 201",
  description: "A laptop went missing from the desk.",
  occurredAt: "2026-10-01T09:30:00.000Z",
  name: "Mary Nakimuli",
  phone: "+256772123456",
  email: "mary@example.com",
  role: "Parent/guardian",
  anonymous: false,
};

const ANONYMOUS: PublicReportFields = {
  ...NAMED,
  name: undefined,
  phone: undefined,
  email: undefined,
  role: undefined,
  anonymous: true,
};

function reply(data: unknown) {
  return { data } as unknown as AxiosResponse<unknown>;
}

function postReturns(data: unknown) {
  return vi.spyOn(apiClient, "post").mockResolvedValue(reply(data));
}

function sentForm(spy: ReturnType<typeof postReturns>) {
  return spy.mock.calls[0][1] as FormData;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("submitPublicReport", () => {
  it("posts the report to the incidents endpoint", async () => {
    const post = postReturns({ ticket_number: "INC-2026-0001" });

    await submitPublicReport(NAMED);

    expect(post).toHaveBeenCalledTimes(1);
    expect(post.mock.calls[0][0]).toBe("/incidents/");
    expect(post.mock.calls[0][2]).toEqual({
      headers: { "Content-Type": "multipart/form-data" },
    });

    const form = sentForm(post);
    expect(form.get("department")).toBe("7");
    expect(form.get("subcategory")).toBe("12");
    expect(form.get("campus")).toBe("3");
    expect(form.get("title")).toBe("Theft at Block B");
    expect(form.get("location")).toBe("Block B, Room 201");
    expect(form.get("description")).toBe("A laptop went missing from the desk.");
    expect(form.get("occurred_at")).toBe("2026-10-01T09:30:00.000Z");
    expect(form.get("anonymous")).toBe("false");
  });

  it("carries the contact details of a named report", async () => {
    const post = postReturns({ ticket_number: "INC-2026-0001" });

    await submitPublicReport(NAMED);

    const form = sentForm(post);
    expect(form.get("reporter_name")).toBe("Mary Nakimuli");
    expect(form.get("reporter_phone")).toBe("+256772123456");
    expect(form.get("reporter_email")).toBe("mary@example.com");
    expect(form.get("reporter_role")).toBe("Parent/guardian");
    expect(form.get("tracking_code")).toBeNull();
  });

  it("leaves every contact field out of an anonymous report", async () => {
    const post = postReturns({ ticket_number: "INC-2026-0002" });

    await submitPublicReport(ANONYMOUS);

    const form = sentForm(post);
    expect(form.get("anonymous")).toBe("true");
    expect(form.get("reporter_name")).toBeNull();
    expect(form.get("reporter_phone")).toBeNull();
    expect(form.get("reporter_email")).toBeNull();
    expect(form.get("reporter_role")).toBeNull();
    expect(form.get("tracking_code")).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
  });

  it("sends the GPS reading and any attachments", async () => {
    const post = postReturns({ ticket_number: "INC-2026-0001" });
    const photo = new File(["x"], "spark.png", { type: "image/png" });

    await submitPublicReport({
      ...NAMED,
      latitude: 0.3136,
      longitude: 32.5811,
      accuracy: 12,
      attachments: [photo],
    });

    const form = sentForm(post);
    expect(form.get("latitude")).toBe("0.3136");
    expect(form.get("longitude")).toBe("32.5811");
    expect(form.get("accuracy")).toBe("12");
    expect(form.getAll("attachments")).toEqual([photo]);
  });

  it("reads the reference out of the server reply", async () => {
    postReturns({
      ticket_number: "INC-2026-0007",
      department_name: "Security",
    });

    const receipt = await submitPublicReport(NAMED);

    expect(receipt).toEqual({
      ticketNumber: "INC-2026-0007",
      trackingCode: null,
      departmentName: "Security",
      anonymous: false,
    });
  });

  it("accepts a camelCase reply and the tracking code the server minted", async () => {
    postReturns({ ticketNumber: "INC-2026-0008", trackingCode: "K7M2QP" });

    const receipt = await submitPublicReport(ANONYMOUS);

    expect(receipt.ticketNumber).toBe("INC-2026-0008");
    expect(receipt.trackingCode).toBe("K7M2QP");
    expect(receipt.anonymous).toBe(true);
  });

  it("keeps the tracking code it generated when the server sends none", async () => {
    const post = postReturns({ ticket_number: "INC-2026-0009" });

    const receipt = await submitPublicReport(ANONYMOUS);

    expect(receipt.trackingCode).toBe(sentForm(post).get("tracking_code"));
    expect(receipt.trackingCode).not.toBeNull();
  });

  it("refuses a reply with no ticket number", async () => {
    postReturns({ detail: "Created" });

    await expect(submitPublicReport(NAMED)).rejects.toThrow(
      /no ticket number came back/
    );
  });

  it("passes the reason a send failed back to the caller", async () => {
    vi.spyOn(apiClient, "post").mockRejectedValue(
      new Error("Could not reach the server.")
    );

    await expect(submitPublicReport(NAMED)).rejects.toMatchObject({
      message: "Could not reach the server.",
    });
  });
});

describe("failureMessage", () => {
  it("uses the message the request failed with", () => {
    expect(failureMessage(new Error("Could not reach the server."))).toBe(
      "Could not reach the server."
    );
  });

  it("falls back to a sentence of its own", () => {
    expect(failureMessage(null)).toBe(
      "Your report could not be sent. Check your connection and try again."
    );
    expect(failureMessage({ message: "   " })).toBe(
      "Your report could not be sent. Check your connection and try again."
    );
  });
});

describe("newTrackingCode", () => {
  it("is six characters that cannot be misread", () => {
    expect(newTrackingCode()).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
  });

  it("does not repeat itself", () => {
    const codes = new Set(Array.from({ length: 40 }, () => newTrackingCode()));

    expect(codes.size).toBeGreaterThan(1);
  });
});
