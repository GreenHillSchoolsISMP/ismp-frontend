import { afterEach, describe, expect, it, vi } from "vitest";
import { submitPublicIncident, trackTicket, verifyAndTrackTicket } from "./ismp";
import type { IncidentDto, TrackTicketDto } from "./types";
import {
  failureMessage,
  submitFailure,
  submitPublicReport,
  trackPublicReport,
  type PublicReportFields,
} from "./publicReport";

vi.mock("./ismp", () => ({
  submitPublicIncident: vi.fn(),
  trackTicket: vi.fn(),
  verifyAndTrackTicket: vi.fn(),
}));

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
  consent: true,
  anonymous: false,
};

const ANONYMOUS: PublicReportFields = {
  ...NAMED,
  name: undefined,
  phone: undefined,
  email: undefined,
  role: undefined,
  consent: undefined,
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

function incidentCreated() {
  return vi.mocked(submitPublicIncident).mockResolvedValue(CREATED);
}

/** The incident plus the tracking code the backend is expected to start sending. */
type IncidentWithCode = IncidentDto & { tracking_code?: string | null };

function incidentCreatedWithCode(code: string) {
  const created: IncidentWithCode = { ...CREATED, tracking_code: code };
  return vi.mocked(submitPublicIncident).mockResolvedValue(created);
}

/** The submission the API was handed on the one call it should have had. */
function sent() {
  return vi.mocked(submitPublicIncident).mock.calls[0][0];
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.mocked(submitPublicIncident).mockReset();
  vi.mocked(trackTicket).mockReset();
  vi.mocked(verifyAndTrackTicket).mockReset();
  vi.unstubAllEnvs();
});

describe("submitPublicReport", () => {
  it("sends a named report with the reporter fields the backend stores", async () => {
    incidentCreated();

    await submitPublicReport(NAMED);

    expect(submitPublicIncident).toHaveBeenCalledTimes(1);
    expect(sent()).toEqual({
      department: 7,
      category: 3,
      subcategory: 12,
      campus: 3,
      title: "Laptop missing",
      location: "GPS 0.31360, 32.58110 · Block B, Room 201",
      description: "A laptop went missing from the desk.",
      is_anonymous: false,
      website: "",
      reporter_name: "Mary Nakimuli",
      reporter_phone: "+256772123456",
      reporter_email: "mary@example.com",
      reporter_role: "Parent/guardian",
      consent_given: true,
    });
  });

  it("sends an anonymous report with no contact details at all", async () => {
    incidentCreated();

    await submitPublicReport(ANONYMOUS);

    const submission = sent();
    expect(submission.is_anonymous).toBe(true);
    expect(submission.description).toBe("A laptop went missing from the desk.");
    expect(submission).not.toHaveProperty("reporter_name");
    expect(submission).not.toHaveProperty("reporter_phone");
    expect(submission).not.toHaveProperty("reporter_email");
    expect(submission).not.toHaveProperty("reporter_role");
    expect(submission).not.toHaveProperty("consent_given");
  });

  it("records a refused consent box as not given, never as missing", async () => {
    incidentCreated();

    await submitPublicReport({ ...NAMED, consent: false });

    expect(sent().consent_given).toBe(false);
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
      emailSent: false,
    });
  });

  it("passes on the email_sent flag only when it is true", async () => {
    vi.mocked(submitPublicIncident).mockResolvedValue({ ...CREATED, email_sent: true } as never);

    const receipt = await submitPublicReport(NAMED);

    expect(receipt.emailSent).toBe(true);
  });

  it("passes on the tracking code once the backend mints one", async () => {
    incidentCreatedWithCode(" K7M2-9QXA ");

    const receipt = await submitPublicReport(NAMED);

    expect(receipt.trackingCode).toBe("K7M2-9QXA");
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
    vi.mocked(submitPublicIncident).mockRejectedValue(
      new Error("Could not reach the server.")
    );

    await expect(submitPublicReport(NAMED)).rejects.toMatchObject({
      message: "Could not reach the server.",
    });
  });

  it("rounds a GPS reading to five decimals so the backend accepts it", async () => {
    incidentCreated();

    await submitPublicReport({
      ...NAMED,
      latitude: 0.34544123456789,
      longitude: 32.63549987654321,
    });

    expect(sent().latitude).toBe(0.34544);
    expect(sent().longitude).toBe(32.6355);
  });

  it("sends a GPS reading only when both numbers are known", async () => {
    incidentCreated();

    await submitPublicReport({
      ...NAMED,
      latitude: 0.3136,
      longitude: 32.5811,
    });

    expect(sent().latitude).toBe(0.3136);
    expect(sent().longitude).toBe(32.5811);
  });

  it("leaves a lone GPS number behind", async () => {
    incidentCreated();

    await submitPublicReport({ ...NAMED, latitude: 0.3136 });

    expect(sent()).not.toHaveProperty("latitude");
    expect(sent()).not.toHaveProperty("longitude");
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

  it("uses the plain lookup when there is no proof to check", async () => {
    vi.mocked(trackTicket).mockResolvedValue(TRACKED);

    await trackPublicReport({ ticketNumber: "INC-20261028-0016" });

    expect(verifyAndTrackTicket).not.toHaveBeenCalled();
    expect(trackTicket).toHaveBeenCalledWith("INC-20261028-0016");
  });

  it("sends the phone number as the proof and reads the ticket from the answer", async () => {
    vi.mocked(verifyAndTrackTicket).mockResolvedValue(TRACKED);

    const found = await trackPublicReport({
      ticketNumber: "INC-20261028-0016",
      phone: "+256772123456",
    });

    expect(verifyAndTrackTicket).toHaveBeenCalledWith("INC-20261028-0016", "+256772123456");
    expect(trackTicket).not.toHaveBeenCalled();
    expect(found?.ticketNumber).toBe(TRACKED.ticket_number);
  });

  it("sends an email address as the proof for a named report", async () => {
    vi.mocked(verifyAndTrackTicket).mockResolvedValue(TRACKED);

    await trackPublicReport({
      ticketNumber: "INC-20261028-0016",
      email: "mary@example.com",
    });

    expect(verifyAndTrackTicket).toHaveBeenCalledWith(
      "INC-20261028-0016",
      "mary@example.com"
    );
    expect(trackTicket).not.toHaveBeenCalled();
  });

  it("sends the tracking code as the proof for an anonymous report", async () => {
    vi.mocked(verifyAndTrackTicket).mockResolvedValue(TRACKED);

    await trackPublicReport({ ticketNumber: "INC-20261028-0016", trackingCode: "K7M2-9QXA" });

    expect(verifyAndTrackTicket).toHaveBeenCalledWith("INC-20261028-0016", "K7M2-9QXA");
  });

  it("says nothing matched when the proof is refused", async () => {
    vi.mocked(verifyAndTrackTicket).mockRejectedValue({
      isAxiosError: true,
      response: { status: 403, data: {} },
    });

    await expect(
      trackPublicReport({ ticketNumber: "INC-20261028-0016", trackingCode: "ZZZZ-ZZZZ" })
    ).resolves.toBeNull();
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

describe("submitFailure", () => {
  it("sends the person back to the consent box when that is what was refused", () => {
    const failure = submitFailure({
      status: 400,
      message: "Please agree to be contacted, or choose to report anonymously.",
      fields: {
        consent_given: ["Please agree to be contacted, or choose to report anonymously."],
      },
    });

    expect(failure).toEqual({
      message:
        "Please agree to be contacted, or choose to report anonymously.",
      target: "consent",
    });
  });

  it("keeps the review open for every other refusal", () => {
    expect(
      submitFailure({
        status: 400,
        message: "Send both latitude and longitude, or neither.",
        fields: { latitude: ["Send both latitude and longitude, or neither."] },
      }).target
    ).toBe("review");
    expect(submitFailure(new Error("Could not reach the server.")).target).toBe(
      "review"
    );
    expect(submitFailure(null).target).toBe("review");
  });
});
describe("a timed-out send", () => {
  it("says the server took too long, not that it could not be reached", async () => {
    vi.mocked(submitPublicIncident).mockRejectedValue({
      isAxiosError: true,
      code: "ECONNABORTED",
      message: "timeout of 120000ms exceeded",
    });

    await expect(submitPublicReport(NAMED)).rejects.toMatchObject({
      offline: true,
      message: expect.stringContaining("took too long"),
    });
  });
});
