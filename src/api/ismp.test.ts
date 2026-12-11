import { afterEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "./client";
import {
  createGeneralFaq,
  deleteGeneralFaq,
  fetchAdminFaq,
  fetchIncidentTitleOptions,
  fetchSchools,
  fetchPopularFaqs,
  incidentTitleText,
  resolveTicket,
  submitIncident,
  submitPublicIncident,
  submitServiceRequest,
  updateGeneralFaq,
} from "./ismp";
import type { TicketDto } from "./types";

describe("fetchSchools", () => {
  afterEach(() => vi.restoreAllMocks());

  it("requests schools for the selected campus and forwards cancellation", async () => {
    const schools = [
      { id: 2, name: "Greenhill Academy Primary - Kibuli", campus: 1 },
    ];
    const get = vi
      .spyOn(apiClient, "get")
      .mockResolvedValue({ data: schools } as never);
    const controller = new AbortController();

    await expect(fetchSchools(1, controller.signal)).resolves.toEqual(schools);
    expect(get).toHaveBeenCalledWith("/campuses/1/schools/", {
      signal: controller.signal,
    });
  });
});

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
      reportedBy: "Grace Nabwire",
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
        school: 2,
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
    expect(formData.get("school")).toBe("2");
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
    expect(body.has("service_details")).toBe(false);
    expect(body.has("school")).toBe(false);
  });

  it("serializes service details as the backend JSONField object", async () => {
    vi.spyOn(apiClient, "post").mockResolvedValue({ data: {} } as never);
    const proof = new File(["receipt"], "receipt.pdf", {
      type: "application/pdf",
    });
    const serviceDetails = {
      quantity: 2,
      equipment: "Laptop",
      accessories: ["Dock", "Mouse"],
      confirmed: true,
      proof: proof.name,
    };

    await submitServiceRequest({
      service: 20,
      category: 10,
      campus: 1,
      title: "New staff ID badge",
      service_location: "Administration block",
      description: "Replacement for a damaged badge",
      attachments: [proof],
      service_details: serviceDetails,
    });

    const body = vi.mocked(apiClient.post).mock.calls[0][1] as FormData;
    expect(body.get("service_details")).toBe(JSON.stringify(serviceDetails));
    expect(body.get("attachments")).toBe(proof);
  });

  it("keeps the existing multipart body unchanged without service details", async () => {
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
    expect(Array.from(body.keys())).toEqual([
      "service",
      "category",
      "campus",
      "title",
      "service_location",
      "description",
    ]);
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

describe("submitPublicIncident", () => {
  afterEach(() => vi.restoreAllMocks());

  const NAMED_SUBMISSION = {
    department: 7,
    category: 3,
    subcategory: 12,
    campus: 3,
    school: 3,
    title: "Laptop missing",
    location: "Block B, Room 201",
    description: "A laptop went missing from the desk.",
    reporter_name: "Mary Nakimuli",
    reporter_email: "mary@example.com",
    reporter_phone: "+256772123456",
    reporter_role: "Parent/guardian",
    is_anonymous: false,
    consent_given: true,
    website: "",
    latitude: 0.3136,
    longitude: 32.5811,
  };

  it("posts the report through the public route the backend applies its rules to", async () => {
    const post = vi
      .spyOn(apiClient, "post")
      .mockResolvedValue({ data: {} } as never);

    await submitPublicIncident(NAMED_SUBMISSION);

    const [url, body, config] = post.mock.calls[0];
    expect(url).toBe("/public/incidents/");
    expect(body).toBeInstanceOf(FormData);
    expect(config?.headers).toMatchObject({
      "Content-Type": "multipart/form-data",
    });

    const formData = body as FormData;
    expect(formData.get("reporter_name")).toBe("Mary Nakimuli");
    expect(formData.get("school")).toBe("3");
    expect(formData.get("reporter_phone")).toBe("+256772123456");
    expect(formData.get("reporter_email")).toBe("mary@example.com");
    expect(formData.get("reporter_role")).toBe("Parent/guardian");
    expect(formData.get("is_anonymous")).toBe("false");
    expect(formData.get("consent_given")).toBe("true");
    expect(formData.get("website")).toBe("");
    expect(formData.get("latitude")).toBe("0.3136");
    expect(formData.get("longitude")).toBe("32.5811");
  });

  it("leaves the staff route to the staff app", async () => {
    const post = vi
      .spyOn(apiClient, "post")
      .mockResolvedValue({ data: {} } as never);

    await submitIncident(NAMED_SUBMISSION);

    expect(post.mock.calls[0][0]).toBe("/incidents/");
  });

  it("gives every report that carries photos far longer than a plain lookup", async () => {
    const post = vi
      .spyOn(apiClient, "post")
      .mockResolvedValue({ data: {} } as never);

    await submitIncident(NAMED_SUBMISSION);
    await submitPublicIncident(NAMED_SUBMISSION);
    await submitServiceRequest({
      service: 20,
      category: 10,
      campus: 1,
      title: "New staff ID badge",
      service_location: "Administration block",
      description: "Replacement for a damaged badge",
    });

    // The default 15 s cut a phone photo off mid-upload and showed
    // "Could not reach the server" to people whose report was fine.
    for (const call of post.mock.calls) {
      expect(call[2]?.timeout).toBe(120_000);
    }
    expect(post.mock.calls).toHaveLength(3);
  });

  it("sends no contact field and no consent flag for an anonymous report", async () => {
    const post = vi
      .spyOn(apiClient, "post")
      .mockResolvedValue({ data: {} } as never);

    await submitPublicIncident({
      department: 7,
      subcategory: 12,
      campus: 3,
      title: "Laptop missing",
      location: "Block B, Room 201",
      description: "A laptop went missing from the desk.",
      is_anonymous: true,
      website: "",
    });

    const formData = post.mock.calls[0][1] as FormData;
    expect(formData.get("is_anonymous")).toBe("true");
    expect(formData.has("reporter_name")).toBe(false);
    expect(formData.has("reporter_phone")).toBe(false);
    expect(formData.has("reporter_email")).toBe(false);
    expect(formData.has("reporter_role")).toBe(false);
    expect(formData.has("consent_given")).toBe(false);
  });

  it("sends a GPS reading only as a pair", async () => {
    const post = vi
      .spyOn(apiClient, "post")
      .mockResolvedValue({ data: {} } as never);

    await submitPublicIncident({
      department: 7,
      subcategory: 12,
      campus: 3,
      title: "Laptop missing",
      location: "Block B, Room 201",
      description: "A laptop went missing from the desk.",
      latitude: 0.3136,
    });

    const formData = post.mock.calls[0][1] as FormData;
    expect(formData.has("latitude")).toBe(false);
    expect(formData.has("longitude")).toBe(false);
  });

  it("posts the attachments under the field the backend reads", async () => {
    const post = vi
      .spyOn(apiClient, "post")
      .mockResolvedValue({ data: {} } as never);
    const photo = new File(["x"], "spark.png", { type: "image/png" });

    await submitPublicIncident({ ...NAMED_SUBMISSION, attachments: [photo] });

    const formData = post.mock.calls[0][1] as FormData;
    expect(formData.getAll("attachments")).toEqual([photo]);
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

describe("FAQ administration endpoints", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("creates a FAQ", async () => {
    const faq = { id: 8, question: "How do I get help?", answer: "Contact ISMP." };
    const post = vi
      .spyOn(apiClient, "post")
      .mockResolvedValue({ data: faq } as never);

    await expect(
      createGeneralFaq({
        question: faq.question,
        answer: faq.answer,
        department: 4,
      })
    ).resolves.toEqual(faq);
    expect(post).toHaveBeenCalledWith("/faq-admin/", {
      question: faq.question,
      answer: faq.answer,
      department: 4,
    });
  });

  it("loads and updates an FAQ by ID", async () => {
    const faq = { id: 8, question: "How do I get help?", answer: "Contact ISMP." };
    const get = vi
      .spyOn(apiClient, "get")
      .mockResolvedValue({ data: faq } as never);
    const patch = vi
      .spyOn(apiClient, "patch")
      .mockResolvedValue({ data: { ...faq, answer: "Call the help desk." } } as never);

    await expect(fetchAdminFaq(8)).resolves.toEqual(faq);
    await expect(
      updateGeneralFaq(8, { answer: "Call the help desk." })
    ).resolves.toMatchObject({ answer: "Call the help desk." });
    expect(get).toHaveBeenCalledWith("/faq-admin/8/");
    expect(patch).toHaveBeenCalledWith("/faq-admin/8/", {
      answer: "Call the help desk.",
    });
  });

  it("deletes an FAQ by ID", async () => {
    const remove = vi.spyOn(apiClient, "delete").mockResolvedValue({} as never);

    await expect(deleteGeneralFaq(8)).resolves.toBeUndefined();
    expect(remove).toHaveBeenCalledWith("/faq-admin/8/");
  });

  it("uses the existing public FAQs endpoint to list manageable FAQ IDs", async () => {
    const get = vi
      .spyOn(apiClient, "get")
      .mockResolvedValue({ data: [{ id: 8, question: "Q", answer: "A" }] } as never);

    await expect(fetchPopularFaqs()).resolves.toEqual([
      { id: 8, question: "Q", answer: "A" },
    ]);
    expect(get).toHaveBeenCalledWith("/faqs/popular/");
  });
});
