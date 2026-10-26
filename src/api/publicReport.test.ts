import type { AxiosResponse } from "axios";
import { afterEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "./client";
import { submitIncident } from "./ismp";
import type { IncidentDto } from "./types";
import {
  failureMessage,
  getPublicNotificationSettings,
  lookupPublicReport,
  savePublicNotificationSettings,
  submitPublicReport,
  type NotificationPrefs,
  type PublicReportFields,
} from "./publicReport";

vi.mock("./ismp", () => ({ submitIncident: vi.fn() }));

/** 23 Oct 2026, 09:30, however the machine reads its clocks. */
const OCCURRED_AT = new Date(2026, 9, 23, 9, 30).toISOString();

const NAMED: PublicReportFields = {
  department: 7,
  category: 3,
  subcategory: 12,
  subcategoryName: "Missing property",
  campus: 3,
  location: "GPS 0.31360, 32.58110 · Block B, Room 201",
  description: "A laptop went missing from the desk.",
  occurredAt: OCCURRED_AT,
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

/** The incident the backend creates out of a public report. */
const CREATED: IncidentDto = {
  id: 41,
  department: 7,
  department_name: "Security",
  category: 3,
  category_name: "Theft",
  subcategory: 12,
  subcategory_name: "Missing property",
  campus: 3,
  campus_name: "Main campus",
  reporter_name: "Mary Nakimuli",
  reporter_email: "mary@example.com",
  reporter_phone: "+256772123456",
  title: "Public report: Missing property",
  location: "GPS 0.31360, 32.58110 · Block B, Room 201",
  required_by: null,
  description: "When it happened: 23 Oct 2026, 09:30",
  priority: "P2",
  sla: "24 hours",
  ticket_number: "INC-2026-0007",
  status: "Pending",
  created_at: "2026-10-01T09:31:00.000Z",
  attachment_count: 0,
};

function reply(data: unknown) {
  return { data } as unknown as AxiosResponse<unknown>;
}

function postReturns(data: unknown) {
  return vi.spyOn(apiClient, "post").mockResolvedValue(reply(data));
}

function incidentCreated() {
  return vi.mocked(submitIncident).mockResolvedValue(CREATED);
}

/** The incident plus the tracking code the backend is expected to start sending. */
type IncidentWithCode = IncidentDto & { tracking_code?: string | null };

function incidentCreatedWithCode(code: string) {
  const created: IncidentWithCode = { ...CREATED, tracking_code: code };
  return vi.mocked(submitIncident).mockResolvedValue(created);
}

/** The submission the API was handed on the one call it should have had. */
function sent() {
  return vi.mocked(submitIncident).mock.calls[0][0];
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.mocked(submitIncident).mockReset();
  vi.unstubAllEnvs();
});

describe("submitPublicReport", () => {
  it("sends a named report as the incident the staff app reads", async () => {
    incidentCreated();

    await submitPublicReport(NAMED);

    expect(submitIncident).toHaveBeenCalledTimes(1);
    expect(sent()).toEqual({
      department: 7,
      category: 3,
      subcategory: 12,
      campus: 3,
      title: "Public report: Missing property",
      location: "GPS 0.31360, 32.58110 · Block B, Room 201",
      description: [
        "When it happened: 23 Oct 2026, 09:30",
        "",
        "A laptop went missing from the desk.",
        "",
        "---",
        "Reported through the public page.",
        "Reporter type: Parent/guardian",
        "Consent to be contacted: Yes",
      ].join("\n"),
      reporter_name: "Mary Nakimuli",
      reporter_phone: "+256772123456",
      reporter_email: "mary@example.com",
    });
  });

  it("sends an anonymous report with no contact details at all", async () => {
    incidentCreated();

    await submitPublicReport(ANONYMOUS);

    const submission = sent();
    expect(submission.description).toBe(
      [
        "When it happened: 23 Oct 2026, 09:30",
        "",
        "A laptop went missing from the desk.",
        "",
        "---",
        "Reported anonymously through the public page.",
      ].join("\n")
    );
    expect(submission).not.toHaveProperty("reporter_name");
    expect(submission).not.toHaveProperty("reporter_phone");
    expect(submission).not.toHaveProperty("reporter_email");
  });

  it("names the report after its subcategory and nothing else", async () => {
    incidentCreated();

    await submitPublicReport(NAMED);

    expect(sent().title).toBe("Public report: Missing property");
  });

  it("leaves the category out when the subcategory carries none", async () => {
    incidentCreated();

    await submitPublicReport({ ...NAMED, category: undefined });

    expect(sent()).not.toHaveProperty("category");
  });

  it("sends the selected attachments with the report", async () => {
    incidentCreated();
    const photo = new File(["x"], "spark.png", { type: "image/png" });

    await submitPublicReport({ ...NAMED, attachments: [photo] });

    expect(sent().attachments).toEqual([photo]);
  });

  it("returns the ticket number the backend minted", async () => {
    incidentCreated();

    const receipt = await submitPublicReport(NAMED);

    expect(receipt).toEqual({
      ticketNumber: "INC-2026-0007",
      trackingCode: null,
      departmentName: "Security",
      anonymous: false,
    });
  });

  it("passes on the tracking code once the backend mints one", async () => {
    incidentCreatedWithCode(" K7M2QP ");

    const receipt = await submitPublicReport(NAMED);

    expect(receipt.trackingCode).toBe("K7M2QP");
  });

  it("treats a blank tracking code as none at all", async () => {
    incidentCreatedWithCode(" ");

    const receipt = await submitPublicReport(NAMED);

    expect(receipt.trackingCode).toBeNull();
  });

  it("remembers that the report was anonymous", async () => {
    incidentCreated();

    const receipt = await submitPublicReport(ANONYMOUS);

    expect(receipt).toMatchObject({
      ticketNumber: "INC-2026-0007",
      anonymous: true,
    });
  });

  it("passes the reason a send failed back to the caller", async () => {
    vi.mocked(submitIncident).mockRejectedValue(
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
