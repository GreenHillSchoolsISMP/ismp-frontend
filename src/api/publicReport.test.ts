import type { AxiosResponse } from "axios";
import { afterEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "./client";
import {
  failureMessage,
  getPublicNotificationSettings,
  lookupPublicReport,
  newTrackingCode,
  savePublicNotificationSettings,
  submitPublicReport,
  type NotificationPrefs,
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
  vi.unstubAllEnvs();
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

describe("lookupPublicReport", () => {
  it("sends the ticket with the name and phone in one request", async () => {
    const post = postReturns({ ticket_number: "INC-2026-0317" });

    await lookupPublicReport({
      ticketNumber: "INC-2026-0317",
      name: "Mary Nakimuli",
      phone: "+256772123456",
    });

    expect(post).toHaveBeenCalledTimes(1);
    expect(post.mock.calls[0][0]).toBe("/incidents/track/");
    expect(post.mock.calls[0][1]).toEqual({
      ticket_number: "INC-2026-0317",
      name: "Mary Nakimuli",
      phone: "+256772123456",
    });
  });

  it("sends the tracking code instead of a name for an anonymous report", async () => {
    const post = postReturns({ ticket_number: "INC-2026-0298" });

    await lookupPublicReport({
      ticketNumber: "INC-2026-0298",
      trackingCode: "K7P2QX",
    });

    expect(post.mock.calls[0][1]).toEqual({
      ticket_number: "INC-2026-0298",
      tracking_code: "K7P2QX",
    });
  });

  it("reads the report out of the answer", async () => {
    postReturns({
      ticket: {
        ticket_number: "INC-2026-0317",
        title: "Theft at Block B",
        status: "In Progress",
        times: ["2026-10-01T09:30:00Z", "2026-10-02T08:00:00Z"],
        category: "Security",
        campus_name: "Main — Kasoa",
        officer: { first_name: "Ivan", role: "ICT Technician" },
        updates: [
          { created_at: "2026-10-02T12:00:00Z", message: "Work started." },
        ],
      },
    });

    const outcome = await lookupPublicReport({ ticketNumber: "INC-2026-0317" });

    expect(outcome).toEqual({
      found: true,
      ticket: {
        ticketNumber: "INC-2026-0317",
        title: "Theft at Block B",
        status: "In Progress",
        times: [
          "2026-10-01T09:30:00Z",
          "2026-10-02T08:00:00Z",
          null,
          null,
        ],
        category: "Security",
        campus: "Main — Kasoa",
        officer: "Ivan, ICT Technician",
        updates: [{ at: "2026-10-02T12:00:00Z", message: "Work started." }],
      },
    });
  });

  it("puts the newest update first", async () => {
    postReturns({
      ticket_number: "INC-2026-0317",
      updates: [
        { at: "2026-10-01T09:00:00Z", message: "Received." },
        { at: "2026-10-04T09:00:00Z", message: "Resolved." },
      ],
    });

    const outcome = await lookupPublicReport({ ticketNumber: "INC-2026-0317" });

    expect(outcome.found && outcome.ticket.updates.map((u) => u.message)).toEqual([
      "Resolved.",
      "Received.",
    ]);
  });

  it("answers a wrong ticket and a wrong name the same way", async () => {
    vi.spyOn(apiClient, "post").mockRejectedValue({
      isAxiosError: true,
      response: { status: 404, data: {} },
    });

    await expect(
      lookupPublicReport({ ticketNumber: "INC-2026-0000", name: "Nobody" })
    ).resolves.toEqual({ found: false });
  });

  it("says nothing matched when the answer holds no report", async () => {
    postReturns({ found: false });

    await expect(
      lookupPublicReport({ ticketNumber: "INC-2026-0000" })
    ).resolves.toEqual({ found: false });
  });

  it("passes a server failure back to the caller", async () => {
    vi.spyOn(apiClient, "post").mockRejectedValue({
      isAxiosError: true,
      response: { status: 500, data: { detail: "Server error." } },
    });

    await expect(
      lookupPublicReport({ ticketNumber: "INC-2026-0317" })
    ).rejects.toMatchObject({ status: 500 });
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

const SWITCHES: NotificationPrefs = {
  sms: true,
  whatsapp: false,
  email: true,
  status: true,
  info: false,
  resolved: true,
};

describe("getPublicNotificationSettings", () => {
  it("asks for one report's settings with the confirmed details", async () => {
    vi.stubEnv("DEV", false);
    const post = postReturns({
      ticket_number: "INC-2026-0317",
      phone: "+256 772 ••• 456",
      email: "mary@example.com",
      prefs: SWITCHES,
    });

    const outcome = await getPublicNotificationSettings({
      ticketNumber: "INC-2026-0317",
      name: "Mary Nakimuli",
      phone: "+256772123456",
    });

    expect(post).toHaveBeenCalledTimes(1);
    expect(post.mock.calls[0][0]).toBe("/incidents/notification-settings/");
    expect(post.mock.calls[0][1]).toEqual({
      ticket_number: "INC-2026-0317",
      name: "Mary Nakimuli",
      phone: "+256772123456",
    });
    expect(outcome).toEqual({
      status: "found",
      settings: {
        phone: "+256 772 ••• 456",
        hasEmail: true,
        prefs: SWITCHES,
      },
    });
  });

  it("reads a reply that carries the switches on their own", async () => {
    vi.stubEnv("DEV", false);
    postReturns({ found: true, settings: { has_email: true, sms: false } });

    const outcome = await getPublicNotificationSettings({
      ticketNumber: "INC-2026-0317",
      trackingCode: "K7P2QX",
    });

    expect(outcome).toEqual({
      status: "found",
      settings: {
        phone: null,
        hasEmail: true,
        prefs: { ...SWITCHES, sms: false, info: true },
      },
    });
  });

  it("leaves email off when no address was given", async () => {
    vi.stubEnv("DEV", false);
    postReturns({ has_email: false, prefs: { email: true, sms: true } });

    const outcome = await getPublicNotificationSettings({
      ticketNumber: "INC-2026-0317",
      name: "Mary Nakimuli",
      phone: "+256772123456",
    });

    expect(outcome.status === "found" && outcome.settings.prefs).toEqual({
      ...SWITCHES,
      email: false,
      info: true,
    });
  });

  it("says nothing matched when the answer holds no settings", async () => {
    vi.stubEnv("DEV", false);
    postReturns({ found: true });

    await expect(
      getPublicNotificationSettings({ ticketNumber: "INC-2026-0000" })
    ).resolves.toEqual({ status: "not-found" });
  });

  it("says the feature is not available yet when the endpoint is missing", async () => {
    vi.stubEnv("DEV", false);
    vi.spyOn(apiClient, "post").mockRejectedValue({
      isAxiosError: true,
      response: { status: 404, data: {} },
    });

    await expect(
      getPublicNotificationSettings({ ticketNumber: "INC-2026-0317" })
    ).resolves.toEqual({ status: "unavailable" });
  });

  it("passes a server failure back to the caller", async () => {
    vi.stubEnv("DEV", false);
    vi.spyOn(apiClient, "post").mockRejectedValue({
      isAxiosError: true,
      response: { status: 500, data: { detail: "Server error." } },
    });

    await expect(
      getPublicNotificationSettings({ ticketNumber: "INC-2026-0317" })
    ).rejects.toMatchObject({ status: 500 });
  });

  it("uses made-up settings in development instead of calling the server", async () => {
    const post = postReturns({});

    const outcome = await getPublicNotificationSettings({
      ticketNumber: "INC-2026-0317",
      name: "Mary Nakimuli",
      phone: "+256772123456",
    });

    expect(post).not.toHaveBeenCalled();
    expect(outcome).toEqual({
      status: "found",
      settings: {
        phone: "+256 772 ••• 456",
        hasEmail: true,
        prefs: { ...SWITCHES, info: true },
      },
    });
  });
});

describe("savePublicNotificationSettings", () => {
  it("sends the whole set of switches in one request", async () => {
    vi.stubEnv("DEV", false);
    const post = postReturns({ saved: true });

    const outcome = await savePublicNotificationSettings(
      { ticketNumber: "INC-2026-0317", name: "Mary Nakimuli", phone: "+256772123456" },
      SWITCHES
    );

    expect(post.mock.calls[0][0]).toBe("/incidents/notification-settings/save/");
    expect(post.mock.calls[0][1]).toEqual({
      ticket_number: "INC-2026-0317",
      name: "Mary Nakimuli",
      phone: "+256772123456",
      prefs: SWITCHES,
    });
    expect(outcome).toEqual({ status: "saved", prefs: SWITCHES });
  });

  it("keeps what the server stored when it echoes the settings back", async () => {
    vi.stubEnv("DEV", false);
    postReturns({ has_email: true, prefs: { ...SWITCHES, whatsapp: true } });

    await expect(
      savePublicNotificationSettings(
        { ticketNumber: "INC-2026-0317", trackingCode: "K7P2QX" },
        SWITCHES
      )
    ).resolves.toEqual({
      status: "saved",
      prefs: { ...SWITCHES, whatsapp: true },
    });
  });

  it("says the feature is not available yet when the endpoint is missing", async () => {
    vi.stubEnv("DEV", false);
    vi.spyOn(apiClient, "post").mockRejectedValue({
      isAxiosError: true,
      response: { status: 404, data: {} },
    });

    await expect(
      savePublicNotificationSettings(
        { ticketNumber: "INC-2026-0317", trackingCode: "K7P2QX" },
        SWITCHES
      )
    ).resolves.toEqual({ status: "unavailable" });
  });

  it("says nothing matched when the report is not theirs", async () => {
    vi.stubEnv("DEV", false);
    vi.spyOn(apiClient, "post").mockRejectedValue({
      isAxiosError: true,
      response: { status: 403, data: {} },
    });

    await expect(
      savePublicNotificationSettings(
        { ticketNumber: "INC-2026-0317", name: "Nobody", phone: "+256772123456" },
        SWITCHES
      )
    ).resolves.toEqual({ status: "not-found" });
  });

  it("saves without a server in development", async () => {
    const post = postReturns({});

    await expect(
      savePublicNotificationSettings(
        { ticketNumber: "INC-2026-0317", trackingCode: "K7P2QX" },
        SWITCHES
      )
    ).resolves.toEqual({ status: "saved", prefs: SWITCHES });
    expect(post).not.toHaveBeenCalled();
  });
});
