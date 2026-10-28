import type { AxiosResponse } from "axios";
import { afterEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "./client";
import { submitIncident, trackTicket } from "./ismp";
import type { IncidentDto, TrackTicketDto } from "./types";
import {
  failureMessage,
  getPublicNotificationSettings,
  savePublicNotificationSettings,
  submitPublicReport,
  trackPublicReport,
  type NotificationPrefs,
  type PublicReportFields,
} from "./publicReport";

vi.mock("./ismp", () => ({ submitIncident: vi.fn(), trackTicket: vi.fn() }));

const NAMED: PublicReportFields = {
  department: 7,
  category: 3,
  subcategory: 12,
  campus: 3,
  title: "Laptop missing",
  location: "GPS 0.31360, 32.58110 · Block B, Room 201",
  description: "A laptop went missing from the desk.",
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
  title: "Laptop missing",
  location: "GPS 0.31360, 32.58110 · Block B, Room 201",
  required_by: null,
  description: "A laptop went missing from the desk.",
  priority: "P2",
  sla: "24 hours",
  ticket_number: "INC-20261028-0007",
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
  vi.mocked(trackTicket).mockReset();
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
      title: "Laptop missing",
      location: "GPS 0.31360, 32.58110 · Block B, Room 201",
      description: [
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

  it("keeps the title the reporter typed, in place of a generated one", async () => {
    incidentCreated();

    await submitPublicReport(NAMED);

    expect(sent().title).toBe("Laptop missing");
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
      ticketNumber: "INC-20261028-0007",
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
      ticketNumber: "INC-20261028-0007",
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

/** The tracked report the backend answers with. */
const TRACKED: TrackTicketDto = {
  ticket_number: "INC-20261028-0016",
  title: "Theft at Block B",
  status: "Pending Parts",
  progress_message: "Waiting for the new lock to arrive.",
  priority: "P2",
  sla: "4-8 hours",
  department_name: "Security",
  category_name: "Theft",
  campus_name: "Main — Kasoa",
  last_updated: "2026-10-04T09:00:00Z",
};

describe("trackPublicReport", () => {
  it("asks the tracking endpoint for the ticket number it was given", async () => {
    vi.mocked(trackTicket).mockResolvedValue(TRACKED);

    await trackPublicReport({ ticketNumber: "INC-20261028-0016" });

    expect(trackTicket).toHaveBeenCalledTimes(1);
    expect(trackTicket).toHaveBeenCalledWith("INC-20261028-0016");
  });

  it("reads out only the fields the public page shows", async () => {
    vi.mocked(trackTicket).mockResolvedValue(TRACKED);

    await expect(trackPublicReport({ ticketNumber: "INC-20261028-0016" })).resolves.toEqual({
      ticketNumber: "INC-20261028-0016",
      title: "Theft at Block B",
      status: "Pending Parts",
      progressMessage: "Waiting for the new lock to arrive.",
      department: "Security",
      category: "Theft",
      campus: "Main — Kasoa",
      lastUpdated: "2026-10-04T09:00:00Z",
    });
  });

  it("leaves priority and SLA behind", async () => {
    vi.mocked(trackTicket).mockResolvedValue(TRACKED);

    const ticket = await trackPublicReport({ ticketNumber: "INC-20261028-0016" });

    expect(ticket).not.toHaveProperty("priority");
    expect(ticket).not.toHaveProperty("sla");
  });

  it("sends only the ticket number until the backend can check the details", async () => {
    vi.mocked(trackTicket).mockResolvedValue(TRACKED);

    await trackPublicReport({
      ticketNumber: "INC-20261028-0016",
      name: "Mary Nakimuli",
      phone: "+256772123456",
    });

    expect(trackTicket).toHaveBeenCalledTimes(1);
    expect(trackTicket).toHaveBeenCalledWith("INC-20261028-0016");
  });

  it("says nothing matched when the ticket is not known", async () => {
    vi.mocked(trackTicket).mockRejectedValue({
      isAxiosError: true,
      response: { status: 404, data: {} },
    });

    await expect(trackPublicReport({ ticketNumber: "INC-20261028-0000" })).resolves.toBeNull();
  });

  it("passes a server failure back to the caller", async () => {
    vi.mocked(trackTicket).mockRejectedValue({
      isAxiosError: true,
      response: { status: 500, data: { detail: "Server error." } },
    });

    await expect(trackPublicReport({ ticketNumber: "INC-20261028-0016" })).rejects.toMatchObject({
      status: 500,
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
    const post = postReturns({
      ticket_number: "INC-20261028-0016",
      phone: "+256 772 ••• 456",
      email: "mary@example.com",
      prefs: SWITCHES,
    });

    const outcome = await getPublicNotificationSettings({
      ticketNumber: "INC-20261028-0016",
      name: "Mary Nakimuli",
      phone: "+256772123456",
    });

    expect(post).toHaveBeenCalledTimes(1);
    expect(post.mock.calls[0][0]).toBe("/incidents/notification-settings/");
    expect(post.mock.calls[0][1]).toEqual({
      ticket_number: "INC-20261028-0016",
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
    postReturns({ found: true, settings: { has_email: true, sms: false } });

    const outcome = await getPublicNotificationSettings({
      ticketNumber: "INC-20261028-0016",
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
    postReturns({ has_email: false, prefs: { email: true, sms: true } });

    const outcome = await getPublicNotificationSettings({
      ticketNumber: "INC-20261028-0016",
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
    postReturns({ found: true });

    await expect(
      getPublicNotificationSettings({ ticketNumber: "INC-20261028-0000" })
    ).resolves.toEqual({ status: "not-found" });
  });

  it("says the feature is not available yet when the endpoint is missing", async () => {
    vi.spyOn(apiClient, "post").mockRejectedValue({
      isAxiosError: true,
      response: { status: 404, data: {} },
    });

    await expect(
      getPublicNotificationSettings({ ticketNumber: "INC-20261028-0016" })
    ).resolves.toEqual({ status: "unavailable" });
  });

  it("passes a server failure back to the caller", async () => {
    vi.spyOn(apiClient, "post").mockRejectedValue({
      isAxiosError: true,
      response: { status: 500, data: { detail: "Server error." } },
    });

    await expect(
      getPublicNotificationSettings({ ticketNumber: "INC-20261028-0016" })
    ).rejects.toMatchObject({ status: 500 });
  });

  it("never invents settings, even in development", async () => {
    vi.stubEnv("DEV", true);
    const post = postReturns({
      has_email: true,
      prefs: { ...SWITCHES, whatsapp: true },
    });

    const outcome = await getPublicNotificationSettings({
      ticketNumber: "INC-20261028-0016",
      trackingCode: "K7P2QX",
    });

    expect(post).toHaveBeenCalledTimes(1);
    expect(post.mock.calls[0][1]).toEqual({
      ticket_number: "INC-20261028-0016",
      tracking_code: "K7P2QX",
    });
    expect(outcome.status === "found" && outcome.settings.prefs).toEqual({
      ...SWITCHES,
      whatsapp: true,
    });
  });
});

describe("savePublicNotificationSettings", () => {
  it("sends the whole set of switches in one request", async () => {
    const post = postReturns({ saved: true });

    const outcome = await savePublicNotificationSettings(
      { ticketNumber: "INC-20261028-0016", name: "Mary Nakimuli", phone: "+256772123456" },
      SWITCHES
    );

    expect(post.mock.calls[0][0]).toBe("/incidents/notification-settings/save/");
    expect(post.mock.calls[0][1]).toEqual({
      ticket_number: "INC-20261028-0016",
      name: "Mary Nakimuli",
      phone: "+256772123456",
      prefs: SWITCHES,
    });
    expect(outcome).toEqual({ status: "saved", prefs: SWITCHES });
  });

  it("keeps what the server stored when it echoes the settings back", async () => {
    postReturns({ has_email: true, prefs: { ...SWITCHES, whatsapp: true } });

    await expect(
      savePublicNotificationSettings(
        { ticketNumber: "INC-20261028-0016", trackingCode: "K7P2QX" },
        SWITCHES
      )
    ).resolves.toEqual({
      status: "saved",
      prefs: { ...SWITCHES, whatsapp: true },
    });
  });

  it("says the feature is not available yet when the endpoint is missing", async () => {
    vi.spyOn(apiClient, "post").mockRejectedValue({
      isAxiosError: true,
      response: { status: 404, data: {} },
    });

    await expect(
      savePublicNotificationSettings(
        { ticketNumber: "INC-20261028-0016", trackingCode: "K7P2QX" },
        SWITCHES
      )
    ).resolves.toEqual({ status: "unavailable" });
  });

  it("says nothing matched when the report is not theirs", async () => {
    vi.spyOn(apiClient, "post").mockRejectedValue({
      isAxiosError: true,
      response: { status: 403, data: {} },
    });

    await expect(
      savePublicNotificationSettings(
        { ticketNumber: "INC-20261028-0016", name: "Nobody", phone: "+256772123456" },
        SWITCHES
      )
    ).resolves.toEqual({ status: "not-found" });
  });

  it("saves through the server, even in development", async () => {
    vi.stubEnv("DEV", true);
    const post = postReturns({});

    await expect(
      savePublicNotificationSettings(
        { ticketNumber: "INC-20261028-0016", trackingCode: "K7P2QX" },
        SWITCHES
      )
    ).resolves.toEqual({ status: "saved", prefs: SWITCHES });
    expect(post).toHaveBeenCalledTimes(1);
  });
});
