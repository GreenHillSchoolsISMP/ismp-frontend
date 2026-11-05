import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReportForm } from "./ReportForm";
import type { IncidentFormData } from "./types";
import type { Department } from "../../data/departments";
import { installApiMock } from "../../test/apiMock";
import { Laptop, Shield as Security } from "lucide-react";
import { AxiosError } from "axios";

type SubmitHandler = (data: IncidentFormData) => Promise<string | void>;

/**
 * The form reads categories, subcategories and campuses from the Django API, so
 * every test wraps it in a query client and installs the API mock.
 */
function renderForm(props: {
  onSubmit?: SubmitHandler;
  onFinish?: () => void;
  departmentId?: string;
  mode?: "incident" | "service";
  department?: Department;
} = {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <ReportForm departmentId="1" {...props} />
    </QueryClientProvider>
  );
}

/*
 * The labels carry a required asterisk ("Subcategory *"), so the fields are
 * queried by their accessible name instead of an exact label match.
 */
const subcategorySelect = () =>
  screen.getByRole("combobox", { name: /^subcategory/i });
const serviceSelect = () => screen.getByRole("combobox", { name: /^service/i });
const campusSelect = () => screen.getByRole("combobox", { name: /^campus/i });
const titleInput = () => screen.getByRole("textbox", { name: /title|type/i });
const locationInput = () =>
  screen.getByRole("textbox", { name: /^location/i });
const descriptionInput = () =>
  screen.getByRole("textbox", { name: /^description/i });

/**
 * Subcategories the API fixture exposes for the department, keyed by the
 * category id the form must derive from the chosen row.
 */
const SUBCATEGORY_PARENT: Record<string, string> = {
  "100": "10",
  "101": "11",
};

const SUBCATEGORY_NAMES: Record<string, string> = {
  "100": "Network Outage",
  "101": "Projector Failure",
};

/** Picks a subcategory once the department catalogue has loaded. */
async function chooseSubcategory(
  user: ReturnType<typeof userEvent.setup>,
  subcategoryId = "101"
) {
  await waitFor(() =>
    expect(
      screen.getByRole("option", { name: SUBCATEGORY_NAMES[subcategoryId] })
    ).toBeInTheDocument()
  );
  await user.selectOptions(subcategorySelect(), subcategoryId);
}

/** Selects a campus once the API-backed options have loaded. */
async function chooseCampus(
  user: ReturnType<typeof userEvent.setup>,
  campusId = "1"
) {
  await waitFor(() =>
    expect(
      screen.getByRole("option", { name: /Greenhill Kibuli/i })
    ).toBeInTheDocument()
  );
  await user.selectOptions(campusSelect(), campusId);
  await waitFor(() => expect(campusSelect()).toHaveValue(campusId));
}

/** The "›" arrow at the bottom of the card: the staff flow's only way on. */
const nextPartButton = () =>
  screen.getByRole("button", { name: /^next part$/i });
/** The "‹" arrow at the bottom of the card. */
const prevPartButton = () =>
  screen.getByRole("button", { name: /^previous part$/i });
const submitButton = (label = /submit (incident|request)/i) =>
  screen.getByRole("button", { name: label });

/** Answers the required part-1 fields so the form can move on. */
async function answerPartOne(
  user: ReturnType<typeof userEvent.setup>,
  title = "Broken projector"
) {
  await chooseCampus(user);
  await user.type(titleInput(), title);
  await chooseSubcategory(user, "101");
}

/** Answers the required part-2 fields. */
async function answerPartTwo(user: ReturnType<typeof userEvent.setup>) {
  await user.type(locationInput(), "Room 12");
  await user.type(descriptionInput(), "The projector will not turn on");
}

/** Fills in every required field with values the API mock accepts. */
async function fillRequiredFields(
  user: ReturnType<typeof userEvent.setup>,
  title = "Broken projector"
) {
  await answerPartOne(user, title);
  await user.click(nextPartButton());
  await answerPartTwo(user);
}

describe("Incident Report Form", () => {
  beforeEach(() => {
    installApiMock();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  //  API-DRIVEN DROPDOWN
  describe("Subcategory dropdown", () => {
    it("lists every subcategory the department owns in one dropdown", async () => {
      renderForm();

      await waitFor(() => {
        expect(
          screen.getByRole("option", { name: "Network Outage" })
        ).toBeInTheDocument();
      });
      expect(
        screen.getByRole("option", { name: "Projector Failure" })
      ).toBeInTheDocument();
    });

    it("has no separate category field any more", async () => {
      renderForm();

      await waitFor(() =>
        expect(subcategorySelect()).toBeInTheDocument()
      );
      expect(
        screen.queryByRole("combobox", { name: /^category/i })
      ).not.toBeInTheDocument();
    });

    it("groups the subcategories under the category they belong to", async () => {
      renderForm();

      await waitFor(() =>
        expect(
          screen.getByRole("group", { name: "Classroom Tech Failure" })
        ).toBeInTheDocument()
      );
      expect(
        screen.getByRole("group", { name: "Campus Outage" })
      ).toBeInTheDocument();
    });

    it("keeps the incident title placeholder based on the selected department", async () => {
      const user = userEvent.setup();
      renderForm({
        department: {
          id: "1",
          name: "Information and Communication Technology",
          description: "",
          shortName: "ICT",
          image: "",
          tagline: "",
          about: "",
          faqs: [],
          icon: Laptop,
          allowAnonymous: false,
        },
      });

      await chooseSubcategory(user, "100");

      expect(subcategorySelect()).toHaveValue("100");
      expect(titleInput()).toHaveAttribute(
        "placeholder",
        "e.g. Campus outage, Classroom failure, Individual hardware"
      );
      await chooseSubcategory(user, "101");
      expect(subcategorySelect()).toHaveValue("101");
      expect(titleInput()).toHaveAttribute(
        "placeholder",
        "e.g. Campus outage, Classroom failure, Individual hardware"
      );
      expect(SUBCATEGORY_PARENT["101"]).toBe("11");
    });

    it("uses the selected non-ICT department in the incident title placeholder", () => {
      renderForm({
        departmentId: "3",
        department: {
          id: "3",
          name: "Security",
          description: "",
          shortName: "Security",
          image: "",
          tagline: "",
          about: "",
          faqs: [],
          icon: Security,
          allowAnonymous: false
        },
      });

      expect(titleInput()).toHaveAttribute(
        "placeholder",
        "e.g. Active Safety Breach, Electronic Access Failure (usually caused by loss of electricity), Parking Management, Crime Scene Management"
      );
    });

    it("uses the generic prompt in the description placeholder for ICT", async () => {
      const user = userEvent.setup();
      renderForm({
        department: {
          id: "1",
          name: "Information and Communication Technology",
          description: "",
          shortName: "ICT",
          image: "",
          tagline: "",
          about: "",
          faqs: [],
          icon: Laptop,
          allowAnonymous: false,
        },
      });

      await answerPartOne(user);
      await user.click(nextPartButton());

      expect(descriptionInput()).toHaveAttribute(
        "placeholder",
        "Please describe what happened, including relevant details..."
      );
    });

    it("uses the generic prompt in the description placeholder for Facilities", async () => {
      const user = userEvent.setup();
      renderForm({
        // The API fixture has no subcategories for department 4, so part 1 can
        // never be completed there. The placeholder only depends on the
        // department name, which is what this test is about.
        departmentId: "1",
        department: {
          id: "4",
          name: "Facilities Management",
          description: "",
          shortName: "Facilities",
          image: "",
          tagline: "",
          about: "",
          faqs: [],
          icon: Laptop,
          allowAnonymous: false,
        },
      });

      await answerPartOne(user);
      await user.click(nextPartButton());

      expect(descriptionInput()).toHaveAttribute(
        "placeholder",
        "Please describe what happened, including relevant details..."
      );
    });

    it.each([
      [
        "Security",
        "e.g. Active Safety Breach, Electronic Access Failure (usually caused by loss of electricity), Parking Management, Crime Scene Management",
      ],
      [
        "Transport",
        "e.g. Active Transit Breakdown, Scheduled Run Unavailability, Fleet Maintenance/Repair, Route & Schedule Changes",
      ],
      [
        "Student Life",
        "e.g. Student Health / Crisis, Disciplinary & Behaviour Case, Welfare Inquiries & Requests",
      ],
      [
        "Administration",
        "e.g. Core Exam / Academic Blocker, Executive Meeting Logistics, Document Processing & Records, General Office Supplies",
      ],
      [
        "HR",
        "e.g. Payroll/ Contract Blocker, Physical altercation, Accidents (on/off campus), Onboarding/ Covering, Staff Disciplinary/ Grievance/ Lack of compliance, Routine Inquiries & Records",
      ],
      [
        "Marketing",
        "e.g. Severe Brand / PR Emergency, Escalated Parent Relations, Digital Platform Outage",
      ],
      [
        "Pastoral",
        "e.g. Residential Emergency, Living Condition Failure, Pastoral & Matron Care Issue",
      ],
    ])(
      "uses the %s examples in the incident title placeholder",
      (name, placeholder) => {
        renderForm({
          department: {
            id: "1",
            name,
            description: "",
            shortName: name,
            image: "",
            tagline: "",
            about: "",
            faqs: [],
            icon: Laptop,
            allowAnonymous: false,
          },
        });

        expect(titleInput()).toHaveAttribute("placeholder", placeholder);
      }
    );
  });

  //  CAMPUS DROPDOWN
  describe("Campus dropdown", () => {
    it("keeps the select-campus placeholder until the user chooses a campus", async () => {
      renderForm();

      await waitFor(() =>
        expect(
          screen.getByRole("option", { name: /Greenhill Kibuli/i })
        ).toBeInTheDocument()
      );
      expect(campusSelect()).toHaveValue("");
      expect(
        screen.getByRole("option", { name: "Select a campus" })
      ).toBeInTheDocument();
      expect(
        screen.getByRole("option", { name: /Greenhill Kibuli/i })
      ).toBeInTheDocument();
    });
  });

  //  SUBMIT BUTTON ACTION
  describe("Submit button", () => {
    it("shows validation errors when submitting an empty form", async () => {
      const user = userEvent.setup();
      renderForm();

      // Part 1 is checked on its own first: Next cannot leave it empty.
      await user.click(nextPartButton());

      await waitFor(() => {
        expect(
          screen.getByText(/incident title is required/i)
        ).toBeInTheDocument();
        expect(
          screen.getByText(/please select a subcategory/i)
        ).toBeInTheDocument();
      });
      expect(
        screen.queryByText(/location is required/i)
      ).not.toBeInTheDocument();

      // Completing part 1 reveals the part-2 fields and their own errors.
      await answerPartOne(user);
      await user.click(nextPartButton());
      await user.click(submitButton());

      await waitFor(() => {
        expect(screen.getByText(/location is required/i)).toBeInTheDocument();
        expect(
          screen.getByText(/description is required/i)
        ).toBeInTheDocument();
      });
    });

    it("calls onSubmit with the backend ids when all fields are valid", async () => {
      const user = userEvent.setup();
      const handleSubmit = vi.fn<SubmitHandler>().mockResolvedValue("INC-TEST-1");

      renderForm({ onSubmit: handleSubmit });

      await chooseCampus(user);
      await user.type(titleInput(), "Bullying in hallway");
      await chooseSubcategory(user, "101");
      await user.click(nextPartButton());

      await user.type(locationInput(), "Hallway B");
      await user.type(
        descriptionInput(),
        "Older student pushed younger student"
      );

      await user.click(submitButton());

      await waitFor(() => {
        expect(handleSubmit).toHaveBeenCalledTimes(1);
        expect(handleSubmit).toHaveBeenCalledWith(
          expect.objectContaining({
            title: "Bullying in hallway",
            // Derived from the subcategory the user picked.
            category: "11",
            subcategory: "101",
            campus: "1",
            location: "Hallway B",
            description: "Older student pushed younger student",
          })
        );
      });
    });

    it("shows the ticket number returned by the backend", async () => {
      const user = userEvent.setup();
      const onFinish = vi.fn();
      const handleSubmit = vi
        .fn<SubmitHandler>()
        .mockResolvedValue("INC-TEST-1");

      renderForm({ onSubmit: handleSubmit, onFinish });
      await fillRequiredFields(user);
      await user.click(
        screen.getByRole("button", { name: /submit incident/i })
      );

      const dialog = await screen.findByRole("dialog");
      expect(within(dialog).getByText("INC-TEST-1")).toBeInTheDocument();
      expect(
        within(dialog).getByRole("button", { name: "Close success message" })
      ).toBeInTheDocument();
      expect(
        within(dialog).queryByRole("button", { name: /^close$/i })
      ).not.toBeInTheDocument();
      const actions = dialog.querySelector(".form-success__actions");
      const actionButtons = actions?.querySelectorAll("button");
      expect(actionButtons).toHaveLength(1);
      expect(actionButtons?.[0]).toHaveAccessibleName("Done");
      expect(dialog.querySelector(".form-success__note")?.nextElementSibling).toBe(
        actions
      );

      await user.click(
        within(dialog).getByRole("button", { name: "Close success message" })
      );
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(onFinish).not.toHaveBeenCalled();
    });

    it("surfaces a submission failure returned by the API", async () => {
      const user = userEvent.setup();
      const handleSubmit = vi
        .fn<SubmitHandler>()
        .mockRejectedValue(new Error("Network down"));

      renderForm({ onSubmit: handleSubmit });
      await fillRequiredFields(user);
      await user.click(
        screen.getByRole("button", { name: /submit incident/i })
      );

      expect(await screen.findByRole("alert")).toHaveTextContent(
        /network down/i
      );
    });

    it("does not call onSubmit when required fields are missing", async () => {
      const user = userEvent.setup();
      const handleSubmit = vi.fn<SubmitHandler>();

      renderForm({ onSubmit: handleSubmit });

      // Filling in only some of the required fields
      await user.type(titleInput(), "Playground fight");

      await user.click(nextPartButton());

      // Part 1 is still incomplete, so the form refuses to move on and there
      // is nothing to submit yet.
      expect(
        await screen.findByText(/please select a subcategory/i)
      ).toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: /submit incident/i })
      ).not.toBeInTheDocument();
      expect(handleSubmit).not.toHaveBeenCalled();
    });
  });

  describe("Screen readers", () => {
    it("points each invalid field at its own message", async () => {
      const user = userEvent.setup();
      renderForm();

      await chooseCampus(user);
      await user.click(nextPartButton());

      const title = await screen.findByLabelText(/incident title/i);
      expect(title).toHaveAttribute("aria-invalid", "true");
      const messageId = title.getAttribute("aria-describedby");
      expect(messageId).toBe("staff-e-title");
      expect(document.getElementById(messageId!)).toHaveTextContent(
        /incident title is required/i
      );

      // A field that is still fine stays out of the error state.
      expect(screen.getByLabelText(/campus/i)).not.toHaveAttribute(
        "aria-invalid"
      );

      await user.type(title, "Broken window in Lab 2");
      expect(title).not.toHaveAttribute("aria-invalid");
    });

    it("names the phone's file picker and describes what it accepts", async () => {
      const user = userEvent.setup();
      renderForm();

      await answerPartOne(user);
      await user.click(nextPartButton());

      const picker = screen.getByLabelText(/photos \/ attachments/i);
      expect(picker).toHaveAttribute("type", "file");
      expect(
        document.getElementById(picker.getAttribute("aria-describedby")!)
      ).toHaveTextContent(/accepted files/i);
    });
  });

  // Attachments
  describe("Attachment removal", () => {
    it("shows the server's attachment message next to the upload field", async () => {
      const user = userEvent.setup();
      const serverMessage =
        "The file contents do not match the declared file type.";
      const handleSubmit = vi.fn<SubmitHandler>().mockRejectedValue(
        new AxiosError("Request failed", "ERR_BAD_REQUEST", undefined, undefined, {
          status: 400,
          statusText: "Bad Request",
          headers: {},
          config: {} as never,
          data: { attachments: [serverMessage] },
        })
      );

      renderForm({ onSubmit: handleSubmit });

      await answerPartOne(user);
      await user.click(nextPartButton());
      await user.upload(
        screen.getByTestId("file-upload-input"),
        new File(["photo"], "photo.png", { type: "image/png" })
      );
      await answerPartTwo(user);
      await user.click(screen.getByRole("button", { name: /submit incident/i }));

      expect(await screen.findByText(serverMessage)).toBeInTheDocument();
      expect(
        screen.getByText(/attachments could not be accepted/i)
      ).toBeInTheDocument();
    });

    it("rejects unaccepted file types, lists the accepted ones, and keeps valid files", async () => {
      // applyAccept: false mimics a user choosing "All files" in the picker.
      const user = userEvent.setup({ applyAccept: false });
      renderForm();

      await answerPartOne(user);
      await user.click(nextPartButton());

      await user.upload(screen.getByTestId("file-upload-input"), [
        new File(["small"], "small.png", { type: "image/png" }),
        new File(["MZ"], "setup.exe", { type: "application/octet-stream" }),
      ]);

      expect(screen.getByRole("alert")).toHaveTextContent(
        /"setup\.exe" is not accepted\. Accepted files: JPG, JPEG, PNG, PDF/
      );
      expect(screen.getByText("small.png")).toBeInTheDocument();
      expect(screen.queryByText("setup.exe")).not.toBeInTheDocument();
    });

    it("clears the file error after a valid file is selected", async () => {
      const user = userEvent.setup({ applyAccept: false });
      renderForm();

      await answerPartOne(user);
      await user.click(nextPartButton());

      await user.upload(
        screen.getByTestId("file-upload-input"),
        new File(["MZ"], "setup.exe", { type: "application/octet-stream" })
      );
      expect(screen.getByRole("alert")).toBeInTheDocument();

      await user.upload(
        screen.getByTestId("file-upload-input"),
        new File(["small"], "small.png", { type: "image/png" })
      );

      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
      expect(screen.getByText("small.png")).toBeInTheDocument();
    });

    it("accepts a file larger than the old 10 MB limit", async () => {
      const user = userEvent.setup();
      renderForm();

      await answerPartOne(user);
      await user.click(nextPartButton());

      await user.upload(
        screen.getByTestId("file-upload-input"),
        new File([new Uint8Array(11 * 1024 * 1024)], "large.pdf", {
          type: "application/pdf",
        })
      );

      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
      expect(screen.getByText("large.pdf")).toBeInTheDocument();
    });

    it("lists every uploaded file with a remove button", async () => {
      const user = userEvent.setup();
      renderForm();

      await answerPartOne(user);
      await user.click(nextPartButton());

      await user.upload(screen.getByTestId("file-upload-input"), [
        new File(["photo"], "photo.png", { type: "image/png" }),
        new File(["receipt"], "receipt.pdf", { type: "application/pdf" }),
      ]);

      expect(screen.getByText("photo.png")).toBeInTheDocument();
      expect(screen.getByText("receipt.pdf")).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: /remove photo\.png/i })
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: /remove receipt\.pdf/i })
      ).toBeInTheDocument();
    });

    it("removes only the file whose X icon is clicked", async () => {
      const user = userEvent.setup();
      renderForm();

      await answerPartOne(user);
      await user.click(nextPartButton());

      await user.upload(screen.getByTestId("file-upload-input"), [
        new File(["photo"], "photo.png", { type: "image/png" }),
        new File(["receipt"], "receipt.pdf", { type: "application/pdf" }),
      ]);

      await user.click(
        screen.getByRole("button", { name: /remove photo\.png/i })
      );

      expect(screen.queryByText("photo.png")).not.toBeInTheDocument();
      expect(screen.getByText("receipt.pdf")).toBeInTheDocument();
    });

    it("hides the file list once the last attachment is removed", async () => {
      const user = userEvent.setup();
      renderForm();

      await answerPartOne(user);
      await user.click(nextPartButton());

      await user.upload(
        screen.getByTestId("file-upload-input"),
        new File(["photo"], "photo.png", { type: "image/png" })
      );

      expect(screen.getByTestId("file-upload-list")).toBeInTheDocument();

      await user.click(
        screen.getByRole("button", { name: /remove photo\.png/i })
      );

      expect(screen.queryByTestId("file-upload-list")).not.toBeInTheDocument();
      expect(screen.queryByText(/file\(s\) selected/i)).not.toBeInTheDocument();
    });

    it("does not submit the form when a remove button is clicked", async () => {
      const user = userEvent.setup();
      const handleSubmit = vi.fn<SubmitHandler>();

      renderForm({ onSubmit: handleSubmit });

      await answerPartOne(user);
      await user.click(nextPartButton());

      await user.upload(
        screen.getByTestId("file-upload-input"),
        new File(["photo"], "photo.png", { type: "image/png" })
      );

      await user.click(
        screen.getByRole("button", { name: /remove photo\.png/i })
      );

      expect(handleSubmit).not.toHaveBeenCalled();
    });

    it("excludes removed attachments from the submitted data", async () => {
      const user = userEvent.setup();
      const handleSubmit = vi.fn<SubmitHandler>().mockResolvedValue("INC-TEST-1");

      renderForm({ onSubmit: handleSubmit });

      await answerPartOne(user);
      await user.click(nextPartButton());

      await user.upload(screen.getByTestId("file-upload-input"), [
        new File(["photo"], "keep.png", { type: "image/png" }),
        new File(["receipt"], "drop.pdf", { type: "application/pdf" }),
      ]);

      await user.click(screen.getByRole("button", { name: /remove drop\.pdf/i }));

      await answerPartTwo(user);
      await user.click(
        screen.getByRole("button", { name: /submit incident/i })
      );

      await waitFor(() => {
        expect(handleSubmit).toHaveBeenCalledTimes(1);
      });

      const submitted = handleSubmit.mock.calls[0][0];
      expect(submitted.attachments).toHaveLength(1);
      expect(submitted.attachments[0].name).toBe("keep.png");
    });
  });

  //  SERVICE MODE
  describe("Service mode", () => {
    it("keeps the service dropdown and drops the subcategory field", async () => {
      renderForm({ mode: "service" });

      await waitFor(() => expect(serviceSelect()).toBeInTheDocument());
      expect(
        screen.queryByRole("combobox", { name: /^subcategory/i })
      ).not.toBeInTheDocument();
    });

    it("offers the services the API returns", async () => {
      renderForm({ mode: "service" });

      await waitFor(() =>
        expect(
          screen.getByRole("option", { name: "New ID Badge" })
        ).toBeInTheDocument()
      );
    });

    it("submits the optional required-by date with service form data", async () => {
      const user = userEvent.setup();
      const handleSubmit = vi.fn<SubmitHandler>().mockResolvedValue("REQ-TEST-1");
      renderForm({ mode: "service", onSubmit: handleSubmit });

      await chooseCampus(user);
      await user.type(titleInput(), "New staff ID badge");
      await waitFor(() =>
        expect(
          screen.getByRole("option", { name: "New ID Badge" })
        ).toBeInTheDocument()
      );
      await user.selectOptions(serviceSelect(), "20");
      await user.click(nextPartButton());

      await user.type(locationInput(), "Administration block");
      await user.type(descriptionInput(), "Replacement for a damaged badge");

      const requiredBy = screen.getByLabelText(/required by/i);
      const requestedTime = new Date(Date.now() + 60 * 60 * 1000);
      const localRequestedTime = new Date(
        requestedTime.getTime() - requestedTime.getTimezoneOffset() * 60_000
      )
        .toISOString()
        .slice(0, 16);
      fireEvent.change(requiredBy, { target: { value: localRequestedTime } });

      expect(requiredBy).toHaveAttribute("min");
      expect(requiredBy).not.toBeRequired();

      await user.click(screen.getByRole("button", { name: /submit request/i }));

      await waitFor(() => expect(handleSubmit).toHaveBeenCalledTimes(1));
      expect(handleSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "New staff ID badge",
          category: "20",
          campus: "1",
          location: "Administration block",
          required_by: localRequestedTime,
          description: "Replacement for a damaged badge",
        })
      );
    });

    it("walks the service request in two parts with the arrows only", async () => {
      renderForm({ mode: "service" });

      await waitFor(() => expect(serviceSelect()).toBeInTheDocument());

      // Same chrome as the incident form: no Next and no Submit yet, and "‹"
      // leads nowhere from the first part.
      expect(
        screen.queryByRole("button", { name: /^next$/i })
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: /submit request/i })
      ).not.toBeInTheDocument();
      expect(prevPartButton()).toBeDisabled();
      expect(nextPartButton()).toBeInTheDocument();

      expect(
        screen.queryByRole("textbox", { name: /^location/i })
      ).not.toBeInTheDocument();
    });

    it("moves the service request on by itself and recaps part 1", async () => {
      const user = userEvent.setup();
      renderForm({ mode: "service" });

      await chooseCampus(user);
      await user.type(titleInput(), "New staff ID badge");
      await waitFor(() =>
        expect(
          screen.getByRole("option", { name: "New ID Badge" })
        ).toBeInTheDocument()
      );
      await user.selectOptions(serviceSelect(), "20");

      await waitFor(
        () =>
          expect(
            screen.getByRole("progressbar", { name: /form progress/i })
          ).toHaveTextContent(/part 2 of 2/i),
        { timeout: 3000 }
      );
      expect(locationInput()).toBeInTheDocument();
      expect(screen.getByTestId("part-one-summary")).toHaveTextContent(
        "Part 1: New staff ID badge · New ID Badge · Greenhill Kibuli"
      );
    });

    it("shows the completed pill for a finished service request", async () => {
      const user = userEvent.setup();
      renderForm({ mode: "service" });

      await chooseCampus(user);
      await user.type(titleInput(), "New staff ID badge");
      await waitFor(() =>
        expect(
          screen.getByRole("option", { name: "New ID Badge" })
        ).toBeInTheDocument()
      );
      await user.selectOptions(serviceSelect(), "20");

      await screen.findByRole("textbox", { name: /^location/i });
      await user.type(locationInput(), "Administration block");
      await user.type(descriptionInput(), "Replacement for a damaged badge");

      expect(screen.getByTestId("completed-pill")).toHaveTextContent(
        /completed/i
      );
      expect(
        screen.queryByRole("progressbar", { name: /form progress/i })
      ).not.toBeInTheDocument();
    });
  });

  //  SHARED CARD CHROME
  describe("Progress and submit", () => {
    const progress = () =>
      screen.getByRole("progressbar", { name: /form progress/i });

    it("counts a detail only once it would pass validation", async () => {
      const user = userEvent.setup();
      renderForm();

      // The campus placeholder is empty until the person chooses a campus.
      expect(progress()).toHaveAttribute("aria-valuenow", "0");

      // Whitespace alone is not a filled title.
      fireEvent.change(titleInput(), { target: { value: "   " } });
      expect(progress()).toHaveAttribute("aria-valuenow", "0");

      fireEvent.change(titleInput(), { target: { value: "Broken projector" } });
      expect(progress()).toHaveAttribute("aria-valuenow", "20");

      await chooseCampus(user);
      expect(progress()).toHaveAttribute("aria-valuenow", "40");

      await chooseSubcategory(user, "101");
      expect(progress()).toHaveAttribute("aria-valuenow", "60");

      await screen.findByRole("textbox", { name: /^location/i });
      fireEvent.change(locationInput(), { target: { value: "Room 12" } });
      expect(progress()).toHaveAttribute("aria-valuenow", "80");

      fireEvent.change(descriptionInput(), {
        target: { value: "The projector will not turn on" },
      });
      // Nothing is missing any more, so the line gives way to the green pill.
      expect(
        screen.queryByRole("progressbar", { name: /form progress/i })
      ).not.toBeInTheDocument();
      expect(screen.getByTestId("completed-pill")).toHaveTextContent(
        /completed/i
      );
    });

    it("keeps the staff submit label on the primary button", async () => {
      const user = userEvent.setup();
      renderForm();

      await waitFor(() =>
        expect(progress()).toHaveTextContent(/0 of 5 fields complete/i)
      );

      await answerPartOne(user);
      await user.click(nextPartButton());

      expect(
        screen.getByRole("button", { name: /submit incident/i })
      ).toHaveAttribute("type", "submit");
    });

    it("starts the bar at zero while the campus placeholder is selected", async () => {
      renderForm();

      await waitFor(() => expect(campusSelect()).toHaveValue(""));

      expect(progress()).toHaveAttribute("aria-valuenow", "0");
      expect(progress()).toHaveTextContent(
        /part 1 of 2 · 0 of 5 fields complete/i
      );
    });

    it("counts the campus after the user selects it", async () => {
      const user = userEvent.setup();
      renderForm();
      await waitFor(() => expect(campusSelect()).toHaveValue(""));

      await chooseCampus(user);
      expect(progress()).toHaveAttribute("aria-valuenow", "20");
      await user.type(titleInput(), "Broken projector");
      expect(progress()).toHaveAttribute("aria-valuenow", "40");

      await chooseSubcategory(user, "101");
      expect(progress()).toHaveAttribute("aria-valuenow", "60");
      expect(progress()).toHaveTextContent(/3 of 5 fields complete/i);
    });

    it("moves on a moment after the last dropdown is answered", async () => {
      const user = userEvent.setup();
      renderForm();
      await chooseCampus(user);
      await user.type(titleInput(), "Broken projector");

      await user.selectOptions(subcategorySelect(), "101");
      const answered = Date.now();

      expect(
        await screen.findByRole(
          "textbox",
          { name: /^location/i },
          { timeout: 3000 }
        )
      ).toBeInTheDocument();
      // A choice from a dropdown is complete at once: a third of a second,
      // not the pause typing gets.
      expect(Date.now() - answered).toBeLessThan(650);
    });

    it("waits for a pause in typing when the title is answered last", async () => {
      const user = userEvent.setup();
      renderForm();
      await chooseCampus(user);
      await chooseSubcategory(user, "101");

      // Without a title there is nothing to move on to yet.
      expect(progress()).toHaveTextContent(/part 1 of 2/i);

      fireEvent.change(titleInput(), { target: { value: "Broken projector" } });
      const answered = Date.now();

      const location = await screen.findByRole(
        "textbox",
        { name: /^location/i },
        { timeout: 3000 }
      );
      const waited = Date.now() - answered;

      expect(location).toBeInTheDocument();
      expect(waited).toBeGreaterThanOrEqual(600);
      expect(waited).toBeLessThan(2500);
    });

    it("opens on part 1 and only shows the part-1 fields", async () => {
      renderForm();

      expect(progress()).toHaveTextContent(/part 1 of 2/i);
      expect(titleInput()).toBeInTheDocument();
      expect(subcategorySelect()).toBeInTheDocument();
      expect(
        screen.queryByRole("textbox", { name: /^location/i })
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole("textbox", { name: /^description/i })
      ).not.toBeInTheDocument();
      expect(nextPartButton()).toBeInTheDocument();
    });

    it("moves to part 2 with the answers from part 1 kept", async () => {
      const user = userEvent.setup();
      renderForm();

      await answerPartOne(user);
      await user.click(nextPartButton());

      expect(progress()).toHaveTextContent(/part 2 of 2/i);
      expect(locationInput()).toBeInTheDocument();
      expect(descriptionInput()).toBeInTheDocument();
      expect(
        screen.queryByRole("textbox", { name: /title/i })
      ).not.toBeInTheDocument();

      await user.click(prevPartButton());

      expect(progress()).toHaveTextContent(/part 1 of 2/i);
      expect(titleInput()).toHaveValue("Broken projector");
      expect(subcategorySelect()).toHaveValue("101");
    });

    it("refuses to leave part 1 once a required answer is removed", async () => {
      const user = userEvent.setup();
      const handleSubmit = vi.fn<SubmitHandler>();
      renderForm({ onSubmit: handleSubmit });

      await fillRequiredFields(user);
      await user.click(prevPartButton());
      await user.clear(titleInput());
      await user.click(nextPartButton());

      expect(
        await screen.findByText(/incident title is required/i)
      ).toBeInTheDocument();
      expect(progress()).toHaveTextContent(/part 1 of 2/i);
      expect(handleSubmit).not.toHaveBeenCalled();
    });

    it("keeps the way forward out of part 1: no Next button, no countdown", async () => {
      renderForm();

      expect(
        screen.queryByRole("button", { name: /^next$/i })
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: /submit incident/i })
      ).not.toBeInTheDocument();
      expect(prevPartButton()).toBeDisabled();
    });

    it("walks both parts with the arrows and keeps the ends closed", async () => {
      const user = userEvent.setup();
      renderForm();

      // Part 1 is the first part, so "‹" leads nowhere yet, and "›" is shown
      // as unavailable while the answers are still missing.
      expect(prevPartButton()).toBeDisabled();
      expect(nextPartButton()).toHaveAttribute("aria-disabled", "true");

      // Reaching for "›" anyway points at what is still missing.
      await user.click(nextPartButton());
      expect(
        await screen.findByText(/incident title is required/i)
      ).toBeInTheDocument();
      expect(progress()).toHaveTextContent(/part 1 of 2/i);

      // /reported/ is written straight into the fields so the answers land in
      // one go and the assertions below read the same tick.
      await chooseCampus(user);
      await waitFor(() =>
        expect(
          screen.getByRole("option", { name: SUBCATEGORY_NAMES["101"] })
        ).toBeInTheDocument()
      );
      fireEvent.change(titleInput(), {
        target: { value: "Broken projector" },
      });
      fireEvent.change(subcategorySelect(), { target: { value: "101" } });
      expect(nextPartButton()).not.toHaveAttribute("aria-disabled");

      await user.click(nextPartButton());
      expect(progress()).toHaveTextContent(/part 2 of 2/i);
      expect(nextPartButton()).toBeDisabled();

      await user.click(prevPartButton());
      expect(progress()).toHaveTextContent(/part 1 of 2/i);
      expect(prevPartButton()).toBeDisabled();
      expect(titleInput()).toHaveValue("Broken projector");
    });

    it("moves to part 2 by itself once part 1 is answered and left alone", async () => {
      const user = userEvent.setup();
      renderForm();

      await answerPartOne(user);

      // Nothing jumps while the answers are still being typed.
      expect(progress()).toHaveTextContent(/part 1 of 2/i);

      await waitFor(
        () => expect(progress()).toHaveTextContent(/part 2 of 2/i),
        { timeout: 3000 }
      );
      expect(locationInput()).toBeInTheDocument();
      // Screen readers are told which part is on screen now.
      expect(screen.getByTestId("part-announcement")).toHaveTextContent(
        "Part 2 of 2"
      );
    });

    it("moves by itself only once and leaves the arrows in charge afterwards", async () => {
      const user = userEvent.setup();
      renderForm();

      await answerPartOne(user);
      await waitFor(
        () => expect(progress()).toHaveTextContent(/part 2 of 2/i),
        { timeout: 3000 }
      );

      await user.click(prevPartButton());
      await user.clear(titleInput());
      await user.type(titleInput(), "Broken projector again");

      // The second time round the form waits to be asked.
      await new Promise((resolve) => setTimeout(resolve, 1400));
      expect(progress()).toHaveTextContent(/part 1 of 2/i);

      await user.click(nextPartButton());
      expect(progress()).toHaveTextContent(/part 2 of 2/i);
    });

    it("opens part 2 with a one-line recap of part 1", async () => {
      const user = userEvent.setup();
      renderForm();

      await answerPartOne(user);
      await user.click(nextPartButton());

      expect(screen.getByTestId("part-one-summary")).toHaveTextContent(
        "Part 1: Broken projector · Projector Failure · Greenhill Kibuli"
      );
    });

    it("turns the progress line into a green completed pill and back", async () => {
      const user = userEvent.setup();
      renderForm();

      await fillRequiredFields(user);

      expect(screen.getByTestId("completed-pill")).toHaveTextContent(
        /completed/i
      );
      expect(
        screen.queryByRole("progressbar", { name: /form progress/i })
      ).not.toBeInTheDocument();

      // Emptying one of the required answers brings the line back.
      fireEvent.change(descriptionInput(), { target: { value: "" } });
      expect(progress()).toBeInTheDocument();
      expect(screen.queryByTestId("completed-pill")).not.toBeInTheDocument();
    });

    it("blinks the completed pill three times and holds still for reduced motion", async () => {
      const user = userEvent.setup();
      const matchMedia = vi
        .spyOn(window, "matchMedia")
        .mockReturnValue({
          matches: true,
          media: "(prefers-reduced-motion: reduce)",
          addEventListener: () => {},
          removeEventListener: () => {},
        } as unknown as MediaQueryList);

      renderForm();
      await fillRequiredFields(user);

      // Two seconds of gentle blinking replaced by a still pill.
      expect(matchMedia).toHaveBeenCalledWith(
        "(prefers-reduced-motion: reduce)"
      );
      expect(screen.getByTestId("completed-pill")).toHaveClass("is-still");
    });

    it("leaves the completed pill blinking when motion is welcome", async () => {
      const user = userEvent.setup();
      renderForm();

      await fillRequiredFields(user);

      expect(screen.getByTestId("completed-pill")).not.toHaveClass("is-still");
    });
  });

  //  PROGRESS COUNTS ONLY VALID REQUIRED ANSWERS
  describe("Progress counts only valid required answers", () => {
    const progress = () =>
      screen.getByRole("progressbar", { name: /form progress/i });

    /** A future "required by" value the datetime-local input accepts. */
    function futureLocalTime() {
      const requested = new Date(Date.now() + 60 * 60 * 1000);
      return new Date(
        requested.getTime() - requested.getTimezoneOffset() * 60_000
      )
        .toISOString()
        .slice(0, 16);
    }

    it("does not count a title that is still too short", async () => {
      const user = userEvent.setup();
      renderForm();
      await waitFor(() => expect(campusSelect()).toHaveValue(""));

      await user.type(titleInput(), "B");
      expect(progress()).toHaveAttribute("aria-valuenow", "0");
      expect(progress()).toHaveTextContent(/0 of 5 fields complete/i);
      // The field says why, in the same words the bar counts by.
      expect(screen.getByText("At least 5 characters")).toBeInTheDocument();

      await user.type(titleInput(), "roken");
      expect(progress()).toHaveAttribute("aria-valuenow", "20");
      expect(
        screen.queryByText("At least 5 characters")
      ).not.toBeInTheDocument();
    });

    it("counts the service the service form asks for instead of a subcategory", async () => {
      const user = userEvent.setup();
      renderForm({ mode: "service" });
      await waitFor(() => expect(campusSelect()).toHaveValue(""));

      await chooseCampus(user);
      await user.type(titleInput(), "New staff ID badge");
      expect(progress()).toHaveAttribute("aria-valuenow", "40");
      expect(progress()).toHaveTextContent(/2 of 5 fields complete/i);

      await waitFor(() =>
        expect(
          screen.getByRole("option", { name: "New ID Badge" })
        ).toBeInTheDocument()
      );
      await user.selectOptions(serviceSelect(), "20");

      // The slot the incident form fills with a subcategory is the service
      // here, and the form still asks for five details altogether.
      expect(
        screen.getByRole("progressbar", { name: /form progress/i })
      ).toHaveTextContent(/3 of 5 fields complete/i);
    });

    it("never counts the optional required-by date", async () => {
      const user = userEvent.setup();
      renderForm({ mode: "service" });

      await chooseCampus(user);
      await user.type(titleInput(), "New staff ID badge");
      await waitFor(() =>
        expect(
          screen.getByRole("option", { name: "New ID Badge" })
        ).toBeInTheDocument()
      );
      await user.selectOptions(serviceSelect(), "20");

      await screen.findByRole("textbox", { name: /^location/i });
      fireEvent.change(locationInput(), { target: { value: "Room 12" } });
      expect(progress()).toHaveAttribute("aria-valuenow", "80");

      fireEvent.change(screen.getByLabelText(/required by/i), {
        target: { value: futureLocalTime() },
      });

      expect(progress()).toHaveAttribute("aria-valuenow", "80");
      expect(progress()).toHaveTextContent(/4 of 5 fields complete/i);
    });

    it("reaches the end only once every required answer in both parts holds", async () => {
      const user = userEvent.setup();
      renderForm();

      await chooseCampus(user);
      await user.type(titleInput(), "Broken projector");
      await chooseSubcategory(user, "101");

      await screen.findByRole("textbox", { name: /^location/i });
      expect(progress()).toHaveAttribute("aria-valuenow", "60");

      fireEvent.change(locationInput(), { target: { value: "Room 12" } });
      expect(progress()).toHaveAttribute("aria-valuenow", "80");

      // A description that is too short leaves the form unfinished.
      fireEvent.change(descriptionInput(), { target: { value: "On" } });
      expect(progress()).toHaveAttribute("aria-valuenow", "80");
      expect(screen.getByText("At least 10 characters")).toBeInTheDocument();
      expect(screen.queryByTestId("completed-pill")).not.toBeInTheDocument();

      fireEvent.change(descriptionInput(), {
        target: { value: "The projector will not turn on" },
      });
      expect(screen.getByTestId("completed-pill")).toHaveTextContent(
        /completed/i
      );
    });
  });

  describe("Category chip", () => {
    const ICT: Department = {
      id: "1",
      name: "ICT",
      description: "",
      shortName: "ICT",
      image: "",
      tagline: "",
      about: "",
      faqs: [],
      icon: Laptop,
      allowAnonymous: false,
    };

    const chip = () => screen.getByRole("button", { name: /Category/ });
    const chipList = () =>
      screen.getByRole("listbox", {
        name: "Report under a different category",
      });

    it("opens the departments of the catalogue and marks the current one", async () => {
      renderForm({ department: ICT });

      fireEvent.click(chip());

      expect(chip()).toHaveAttribute("aria-expanded", "true");
      await waitFor(() => expect(chipList()).toHaveFocus());
      await waitFor(() =>
        expect(
          within(chipList()).getByRole("option", { name: "ICT" })
        ).toHaveAttribute("aria-selected", "true")
      );
      expect(
        within(chipList()).getByRole("option", { name: "Security" })
      ).toHaveAttribute("aria-selected", "false");
      expect(within(chipList()).getAllByRole("option")).toHaveLength(5);
    });

    it("reloads the subcategories and clears only the subcategory", async () => {
      const user = userEvent.setup();
      renderForm({ department: ICT });

      await chooseSubcategory(user);
      await user.selectOptions(campusSelect(), "2");
      await user.type(titleInput(), "Broken projector");

      expect(subcategorySelect()).toHaveValue("101");
      expect(
        screen.getByText(/3 of 5 fields complete/)
      ).toBeInTheDocument();

      fireEvent.click(chip());
      fireEvent.click(
        within(chipList()).getByRole("option", { name: "Security" })
      );

      // The new team has no subcategories of its own in the fixture, so the
      // old ones are gone.
      await waitFor(() =>
        expect(
          screen.queryByRole("option", { name: "Projector Failure" })
        ).not.toBeInTheDocument()
      );
      expect(subcategorySelect()).toHaveValue("");
      expect(titleInput()).toHaveValue("Broken projector");
      expect(campusSelect()).toHaveValue("2");
      expect(screen.getByText(/2 of 5 fields complete/)).toBeInTheDocument();
      expect(chip()).toHaveTextContent("Security");
    });

    it("closes the list with Escape and puts the caret back on the chip", () => {
      renderForm({ department: ICT });

      fireEvent.click(chip());
      expect(chipList()).toHaveFocus();

      fireEvent.keyDown(chipList(), { key: "Escape" });

      expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
      expect(chip()).toHaveFocus();
    });
  });
});

describe("Report form dropdowns", () => {
  beforeEach(() => {
    installApiMock();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  /**
   * The shared select is the only thing that draws a dropdown: every combobox
   * on the page must sit inside its frame with its own chevron.
   */
  function expectSharedSelects(count: number) {
    const selects = screen.getAllByRole("combobox");
    expect(selects).toHaveLength(count);
    for (const select of selects) {
      expect(select).toHaveClass("select-field__input");
      const frame = select.closest('[data-testid="select-field"]');
      expect(frame).not.toBeNull();
      expect(
        frame?.querySelector(".select-field__chevron")
      ).not.toBeNull();
    }
    return selects;
  }

  it("draws an incident's subcategory and campus with the shared select", async () => {
    renderForm();

    // The departments arrive from the API, so the frame is checked once the
    // subcategory dropdown has its options.
    await waitFor(() =>
      expect(
        screen.getByRole("option", { name: "Projector Failure" })
      ).toBeInTheDocument()
    );

    const [subcategory, campus] = expectSharedSelects(2);
    expect(subcategory).toBe(subcategorySelect());
    expect(campus).toBe(campusSelect());
    expect(subcategorySelect()).toHaveAccessibleName(/^subcategory/i);
  });

  it("draws a service request's service and campus with the shared select", async () => {
    renderForm({ mode: "service" });

    await waitFor(() =>
      expect(screen.getAllByRole("option").length).toBeGreaterThan(1)
    );

    const [service, campus] = expectSharedSelects(2);
    expect(service).toBe(serviceSelect());
    expect(campus).toBe(campusSelect());
  });
});
