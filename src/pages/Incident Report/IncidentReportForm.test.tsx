import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { IncidentReportForm } from "./IncidentReportForm";
import type { IncidentFormData } from "./types";
import type { Department } from "../../data/departments";
import { installApiMock } from "../../test/apiMock";
import { Laptop, Shield as Security } from "lucide-react";
import { AxiosError } from "axios";

type SubmitHandler = (data: IncidentFormData) => Promise<string | void>;
type User = ReturnType<typeof userEvent.setup>;

const TITLE_TEXT = "Broken projector";
const LOCATION_TEXT = "Room 12";
const DESCRIPTION_TEXT = "The projector will not turn on";

/*
 * Every test here walks through five questions, so the whole journey can take
 * longer than the default 5s budget while the suite runs in parallel.
 */
vi.setConfig({ testTimeout: 20_000 });

/**
 * The form reads categories, subcategories and campuses from the Django API, so
 * every test wraps it in a query client and installs the API mock.
 */
function renderForm(props: {
  onSubmit?: SubmitHandler;
  departmentId?: string;
  mode?: "incident" | "service";
  department?: Department;
} = {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <IncidentReportForm departmentId="1" {...props} />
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

const counter = () => screen.getByTestId("wizard-counter");
const progressBar = () => screen.getByRole("progressbar");
const backButton = () => screen.getByTestId("wizard-back");
const reviewPanel = () => screen.getByTestId("review-panel");

const submitIncidentButton = () =>
  screen.getByRole("button", { name: /submit incident/i });
const submitRequestButton = () =>
  screen.getByRole("button", { name: /submit request/i });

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
async function chooseSubcategory(user: User, subcategoryId = "101") {
  await waitFor(() =>
    expect(
      screen.getByRole("option", { name: SUBCATEGORY_NAMES[subcategoryId] })
    ).toBeInTheDocument()
  );
  await user.selectOptions(subcategorySelect(), subcategoryId);
}

async function chooseCampus(user: User) {
  await waitFor(() =>
    expect(
      screen.getByRole("option", { name: /Greenhill Kibuli/i })
    ).toBeInTheDocument()
  );
  await user.selectOptions(campusSelect(), "1");
}

/* ------------------------------------------------- walking the questions --- */

/** Answers the title question; Enter moves on to the next question. */
async function answerTitle(user: User, title = TITLE_TEXT) {
  await user.type(titleInput(), title);
  await user.keyboard("{Enter}");
}

/** Answers the location question with Enter. */
async function answerLocation(user: User, location = LOCATION_TEXT) {
  await chooseCampus(user);
  await user.type(locationInput(), location);
  await user.keyboard("{Enter}");
}

/** Plain Enter keeps newlines, so Ctrl+Enter moves to the next question. */
async function answerDescription(user: User, description = DESCRIPTION_TEXT) {
  await user.type(descriptionInput(), description);
  await user.keyboard("{Control>}{Enter}{/Control}");
}

/** Answers every question up to (and including) the description. */
async function answerQuestionsBeforeAttachments(
  user: User,
  options: {
    mode?: "incident" | "service";
    title?: string;
    subcategoryId?: string;
    serviceId?: string;
    location?: string;
    description?: string;
  } = {}
) {
  const {
    mode = "incident",
    title = TITLE_TEXT,
    subcategoryId = "101",
    serviceId = "20",
    location = LOCATION_TEXT,
    description = DESCRIPTION_TEXT,
  } = options;

  await answerTitle(user, title);

  if (mode === "service") {
    await waitFor(() =>
      expect(
        screen.getByRole("option", { name: "New ID Badge" })
      ).toBeInTheDocument()
    );
    // Selecting an option advances on its own.
    await user.selectOptions(serviceSelect(), serviceId);
  } else {
    await chooseSubcategory(user, subcategoryId);
  }

  await answerLocation(user, location);
  await answerDescription(user, description);
}

/** Walks the whole form and stops on the review screen. */
async function goToReview(
  user: User,
  options: Parameters<typeof answerQuestionsBeforeAttachments>[1] = {}
) {
  await answerQuestionsBeforeAttachments(user, options);
  await user.click(screen.getByRole("button", { name: /^review$/i }));
}

describe("Incident Report Form", () => {
  beforeEach(() => {
    installApiMock();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  //  STEP BY STEP NAVIGATION
  describe("Step-by-step questions", () => {
    it("asks only the first question when the form opens", () => {
      renderForm();

      expect(titleInput()).toBeInTheDocument();
      expect(
        screen.queryByRole("combobox", { name: /^subcategory/i })
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole("textbox", { name: /^location/i })
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole("textbox", { name: /^description/i })
      ).not.toBeInTheDocument();
      expect(
        screen.queryByTestId("file-upload-input")
      ).not.toBeInTheDocument();
      expect(counter()).toHaveTextContent("Question 1 of 5");
    });

    it("moves to the next question when Enter is pressed in a text field", async () => {
      const user = userEvent.setup();
      renderForm();

      expect(progressBar()).toHaveAttribute("aria-valuenow", "0");

      await answerTitle(user, "Playground fight");

      expect(counter()).toHaveTextContent("Question 2 of 5");
      expect(progressBar()).toHaveAttribute("aria-valuenow", "20");
      await waitFor(() => expect(subcategorySelect()).toBeInTheDocument());
      expect(
        screen.queryByRole("textbox", { name: /title|type/i })
      ).not.toBeInTheDocument();
    });

    it("advances by itself as soon as a subcategory is picked", async () => {
      const user = userEvent.setup();
      renderForm();

      await answerTitle(user);
      await chooseSubcategory(user, "101");

      expect(counter()).toHaveTextContent("Question 3 of 5");
      expect(locationInput()).toBeInTheDocument();
      expect(campusSelect()).toBeInTheDocument();
    });

    it("keeps the campus on the location question instead of its own step", async () => {
      const user = userEvent.setup();
      renderForm();

      await answerTitle(user);
      await chooseSubcategory(user, "101");

      expect(counter()).toHaveTextContent("Question 3 of 5");
      expect(campusSelect()).toBeInTheDocument();
      expect(locationInput()).toBeInTheDocument();
    });

    it("advances from the description with Ctrl+Enter", async () => {
      const user = userEvent.setup();
      renderForm();

      await answerQuestionsBeforeAttachments(user);

      expect(counter()).toHaveTextContent("Question 5 of 5");
      expect(screen.getByTestId("file-upload-input")).toBeInTheDocument();
    });

    it("does not submit the form when Enter is used to move between questions", async () => {
      const user = userEvent.setup();
      const handleSubmit = vi.fn<SubmitHandler>();
      renderForm({ onSubmit: handleSubmit });

      await answerTitle(user);

      expect(handleSubmit).not.toHaveBeenCalled();
      expect(
        screen.queryByRole("button", { name: /submit incident/i })
      ).not.toBeInTheDocument();
    });
  });

  //  BACK BUTTON
  describe("Back button", () => {
    it("is not offered on the first question", () => {
      renderForm();

      expect(screen.queryByTestId("wizard-back")).not.toBeInTheDocument();
    });

    it("returns to the previous question with the answer still in place", async () => {
      const user = userEvent.setup();
      renderForm();

      await answerTitle(user, "Playground fight");
      expect(counter()).toHaveTextContent("Question 2 of 5");

      await user.click(backButton());

      expect(counter()).toHaveTextContent("Question 1 of 5");
      expect(titleInput()).toHaveValue("Playground fight");
    });

    it("keeps an edited answer when the user moves forward again", async () => {
      const user = userEvent.setup();
      renderForm();

      await answerQuestionsBeforeAttachments(user);
      await user.click(backButton()); // description
      await user.click(backButton()); // location

      const location = locationInput();
      await user.clear(location);
      await user.type(location, "Lab 3");
      await user.click(screen.getByRole("button", { name: /^continue$/i }));

      expect(descriptionInput()).toHaveValue(DESCRIPTION_TEXT);
      await user.click(backButton());

      expect(locationInput()).toHaveValue("Lab 3");
      expect(campusSelect()).toHaveValue("1");
    });
  });

  //  API-DRIVEN DROPDOWN
  describe("Subcategory dropdown", () => {
    it("lists every subcategory the department owns in one dropdown", async () => {
      const user = userEvent.setup();
      renderForm();

      await answerTitle(user);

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
      const user = userEvent.setup();
      renderForm();

      await answerTitle(user);
      await waitFor(() => expect(subcategorySelect()).toBeInTheDocument());

      expect(
        screen.queryByRole("combobox", { name: /^category/i })
      ).not.toBeInTheDocument();
    });

    it("groups the subcategories under the category they belong to", async () => {
      const user = userEvent.setup();
      renderForm();

      await answerTitle(user);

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

      expect(titleInput()).toHaveAttribute(
        "placeholder",
        "e.g. Campus outage, Classroom failure, Individual hardware"
      );

      await answerTitle(user);
      await chooseSubcategory(user, "100");
      await user.click(backButton()); // back to the subcategory question
      expect(subcategorySelect()).toHaveValue("100");

      await user.click(backButton()); // back to the title question
      expect(titleInput()).toHaveValue(TITLE_TEXT);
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

    /*
     * The description prompt does not depend on the department, so these two
     * tests use the ICT catalogue to reach the description question.
     */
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

      await answerTitle(user);
      await chooseSubcategory(user, "101");
      await answerLocation(user);

      expect(descriptionInput()).toHaveAttribute(
        "placeholder",
        "Please describe what happened, including relevant details..."
      );
    });

    it("uses the generic prompt in the description placeholder for Facilities", async () => {
      const user = userEvent.setup();
      renderForm({
        department: {
          id: "1",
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

      await answerTitle(user);
      await chooseSubcategory(user, "101");
      await answerLocation(user);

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
    it("prompts the user to select a campus", async () => {
      const user = userEvent.setup();
      renderForm();

      await answerTitle(user);
      await chooseSubcategory(user, "101");

      await waitFor(() => {
        expect(
          screen.getByRole("option", { name: /Greenhill Kibuli/i })
        ).toBeInTheDocument();
      });
      expect(campusSelect()).toHaveValue("");
      expect(
        screen.getByRole("option", { name: "Select a campus" })
      ).toBeInTheDocument();
    });
  });

  //  VALIDATION
  describe("Validation", () => {
    it("shows the title error and stays on the first question", async () => {
      const user = userEvent.setup();
      const handleSubmit = vi.fn<SubmitHandler>();
      renderForm({ onSubmit: handleSubmit });

      await user.click(titleInput());
      await user.keyboard("{Enter}");

      expect(
        await screen.findByText(/incident title is required/i)
      ).toBeInTheDocument();
      expect(counter()).toHaveTextContent("Question 1 of 5");
      expect(handleSubmit).not.toHaveBeenCalled();
    });

    it("shows the subcategory error when Enter is pressed without a choice", async () => {
      const user = userEvent.setup();
      renderForm();

      await answerTitle(user);
      await waitFor(() => expect(subcategorySelect()).toBeInTheDocument());
      await user.click(subcategorySelect());
      await user.keyboard("{Enter}");

      expect(
        await screen.findByText(/please select a subcategory/i)
      ).toBeInTheDocument();
      expect(counter()).toHaveTextContent("Question 2 of 5");
    });

    it("shows the campus and location errors on the location question", async () => {
      const user = userEvent.setup();
      renderForm();

      await answerTitle(user);
      await chooseSubcategory(user, "101");
      await user.click(screen.getByRole("button", { name: /^continue$/i }));

      expect(
        await screen.findByText(/please select a campus/i)
      ).toBeInTheDocument();
      expect(screen.getByText(/location is required/i)).toBeInTheDocument();
      expect(counter()).toHaveTextContent("Question 3 of 5");
    });

    it("clears an error as soon as the user answers the question", async () => {
      const user = userEvent.setup();
      renderForm();

      await user.click(titleInput());
      await user.keyboard("{Enter}");
      expect(
        await screen.findByText(/incident title is required/i)
      ).toBeInTheDocument();

      await user.type(titleInput(), "Playground fight");

      await waitFor(() =>
        expect(
          screen.queryByText(/incident title is required/i)
        ).not.toBeInTheDocument()
      );
    });

    it("only offers the submit button once every question is answered", async () => {
      const user = userEvent.setup();
      const handleSubmit = vi.fn<SubmitHandler>();
      renderForm({ onSubmit: handleSubmit });

      await answerQuestionsBeforeAttachments(user);

      expect(
        screen.queryByRole("button", { name: /submit incident/i })
      ).not.toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: /^review$/i }));

      expect(submitIncidentButton()).toBeInTheDocument();
      expect(handleSubmit).not.toHaveBeenCalled();
    });
  });

  //  REVIEW SCREEN
  describe("Review screen", () => {
    it("shows every answer, the campus and the attachments", async () => {
      const user = userEvent.setup();
      renderForm();

      await answerQuestionsBeforeAttachments(user);
      await user.upload(
        screen.getByTestId("file-upload-input"),
        new File(["photo"], "photo.png", { type: "image/png" })
      );
      await user.click(screen.getByRole("button", { name: /^review$/i }));

      expect(reviewPanel()).toBeInTheDocument();
      expect(screen.getByText("Review your incident")).toBeInTheDocument();
      expect(screen.getByText(TITLE_TEXT)).toBeInTheDocument();
      expect(screen.getByText("Projector Failure")).toBeInTheDocument();
      expect(screen.getByText(LOCATION_TEXT)).toBeInTheDocument();
      expect(screen.getByText(/Greenhill Kibuli/)).toBeInTheDocument();
      expect(screen.getByText(DESCRIPTION_TEXT)).toBeInTheDocument();
      expect(screen.getByText("photo.png")).toBeInTheDocument();
      expect(counter()).toHaveTextContent("Review Incident");
      expect(progressBar()).toHaveAttribute("aria-valuenow", "100");
    });

    it("says when no attachments were added", async () => {
      const user = userEvent.setup();
      renderForm();

      await goToReview(user);

      expect(screen.getByText(/no files attached/i)).toBeInTheDocument();
    });

    it("lets the user edit an answer and walks forward from that question", async () => {
      const user = userEvent.setup();
      renderForm();

      await goToReview(user);
      await user.click(
        screen.getByRole("button", { name: /edit incident title/i })
      );

      expect(counter()).toHaveTextContent("Question 1 of 5");
      const title = titleInput();
      await user.clear(title);
      await user.type(title, "Projector cable missing");
      await user.keyboard("{Enter}");

      // The answers given earlier are still there.
      expect(subcategorySelect()).toHaveValue("101");
      await user.click(screen.getByRole("button", { name: /^continue$/i }));
      expect(locationInput()).toHaveValue(LOCATION_TEXT);
    });

    it("returns to the review screen after an edit", async () => {
      const user = userEvent.setup();
      renderForm();

      await goToReview(user);
      await user.click(
        screen.getByRole("button", { name: /edit description/i })
      );

      expect(descriptionInput()).toHaveValue(DESCRIPTION_TEXT);

      await user.clear(descriptionInput());
      await user.type(descriptionInput(), "The lamp is dead");
      await user.click(screen.getByRole("button", { name: /^continue$/i }));
      await user.click(screen.getByRole("button", { name: /^review$/i }));

      expect(screen.getByText("The lamp is dead")).toBeInTheDocument();
    });

    it("steps back from the review screen to the attachments question", async () => {
      const user = userEvent.setup();
      renderForm();

      await goToReview(user);
      await user.click(
        screen.getByRole("button", { name: /edit attachments/i })
      );

      expect(counter()).toHaveTextContent("Question 5 of 5");
      expect(screen.getByTestId("file-upload-input")).toBeInTheDocument();
    });
  });

  //  ATTACHMENTS
  describe("Attachments", () => {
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

      await answerQuestionsBeforeAttachments(user);
      await user.upload(
        screen.getByTestId("file-upload-input"),
        new File(["photo"], "photo.png", { type: "image/png" })
      );
      await user.click(screen.getByRole("button", { name: /^review$/i }));
      await user.click(submitIncidentButton());

      expect(await screen.findByText(serverMessage)).toBeInTheDocument();
      expect(
        screen.getByText(/attachments could not be accepted/i)
      ).toBeInTheDocument();
      // The user is taken back to the attachments question to fix it.
      expect(counter()).toHaveTextContent("Question 5 of 5");
    });

    it("rejects unaccepted file types, lists the accepted ones, and keeps valid files", async () => {
      // applyAccept: false mimics a user choosing "All files" in the picker.
      const user = userEvent.setup({ applyAccept: false });
      renderForm();

      await answerQuestionsBeforeAttachments(user);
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

      await answerQuestionsBeforeAttachments(user);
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

      await answerQuestionsBeforeAttachments(user);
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

      await answerQuestionsBeforeAttachments(user);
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

      await answerQuestionsBeforeAttachments(user);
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

      await answerQuestionsBeforeAttachments(user);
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

      await answerQuestionsBeforeAttachments(user);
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

      await answerQuestionsBeforeAttachments(user);
      await user.upload(screen.getByTestId("file-upload-input"), [
        new File(["photo"], "keep.png", { type: "image/png" }),
        new File(["receipt"], "drop.pdf", { type: "application/pdf" }),
      ]);

      await user.click(screen.getByRole("button", { name: /remove drop\.pdf/i }));

      await user.click(screen.getByRole("button", { name: /^review$/i }));
      await user.click(submitIncidentButton());

      await waitFor(() => {
        expect(handleSubmit).toHaveBeenCalledTimes(1);
      });

      const submitted = handleSubmit.mock.calls[0][0];
      expect(submitted.attachments).toHaveLength(1);
      expect(submitted.attachments[0].name).toBe("keep.png");
    });
  });

  //  SUBMISSION
  describe("Submission", () => {
    it("calls onSubmit with the backend ids when all fields are valid", async () => {
      const user = userEvent.setup();
      const handleSubmit = vi.fn<SubmitHandler>().mockResolvedValue("INC-TEST-1");

      renderForm({ onSubmit: handleSubmit });

      await goToReview(user, {
        title: "Bullying in hallway",
        location: "Hallway B",
        description: "Older student pushed younger student",
      });
      await user.click(submitIncidentButton());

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
      const handleSubmit = vi
        .fn<SubmitHandler>()
        .mockResolvedValue("INC-TEST-1");

      renderForm({ onSubmit: handleSubmit });
      await goToReview(user);
      await user.click(submitIncidentButton());

      expect(await screen.findByText("INC-TEST-1")).toBeInTheDocument();
    });

    it("surfaces a submission failure returned by the API", async () => {
      const user = userEvent.setup();
      const handleSubmit = vi
        .fn<SubmitHandler>()
        .mockRejectedValue(new Error("Network down"));

      renderForm({ onSubmit: handleSubmit });
      await goToReview(user);
      await user.click(submitIncidentButton());

      expect(await screen.findByRole("alert")).toHaveTextContent(
        /network down/i
      );
    });

    it("starts again at the first question after the success popup is closed", async () => {
      const user = userEvent.setup();
      const handleSubmit = vi
        .fn<SubmitHandler>()
        .mockResolvedValue("INC-TEST-1");

      renderForm({ onSubmit: handleSubmit });
      await goToReview(user);
      await user.click(submitIncidentButton());

      await screen.findByText("INC-TEST-1");
      await user.click(screen.getByRole("button", { name: /^close$/i }));

      expect(counter()).toHaveTextContent("Question 1 of 5");
      expect(titleInput()).toHaveValue("");
    });
  });

  //  SERVICE MODE
  describe("Service mode", () => {
    it("keeps the service dropdown and drops the subcategory field", async () => {
      const user = userEvent.setup();
      renderForm({ mode: "service" });

      await answerTitle(user, "New staff ID badge");

      await waitFor(() => expect(serviceSelect()).toBeInTheDocument());
      expect(
        screen.queryByRole("combobox", { name: /^subcategory/i })
      ).not.toBeInTheDocument();
      expect(counter()).toHaveTextContent("Question 2 of 5");
    });

    it("uses the selected category in the service title placeholder", () => {
      renderForm({
        mode: "service",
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

      expect(titleInput()).toHaveAttribute(
        "placeholder",
        "e.g. New staff hardware provisioning, Software license / installation request, Shared folder / system access permission, Classroom A/V setup for an upcoming event"
      );
    });

    it.each([
      [
        "Facilities Management",
        "e.g. Event furniture arrangement (hall setup, extra chairs), Office or classroom painting / refurbishment, Room signage / notice board installation, Additional office furniture allocation",
      ],
      [
        "Security",
        "e.g. Access management: Visitor clearance pass, contractor badge provisioning, parking decal issuance; Event security detail reservation (date, location, amount of security); Extended campus access outside normal hours",
      ],
      [
        "Transport",
        "e.g. School bus booking for field trip or sport fixture, Special staff transit/transfer, Route adjustment for temporary student pickup",
      ],
      [
        "Student Affairs",
        "e.g. New student locker allocation, Student ID card replacement, Hostel / room swap request",
      ],
      [
        "Administration",
        "e.g. Business card / ID printing, Stationery and printer paper bulk order, Executive boardroom reservation & catering setup",
      ],
      [
        "Human Resources",
        "e.g. Employment / salary confirmation letter, Leave application adjustments, Medical insurance dependant addition",
      ],
      [
        "Marketing and Communication",
        "e.g. Graphic design for school events (posters, banners), Campus photographer / videographer booking",
      ],
      [
        "Boarding and Pastoral",
        "e.g. Boarding room swap request, Boarder weekend leave / exeat pass authorisation, Special dietary notice to boarding kitchen",
      ],
    ])(
      "uses the %s examples in the service title placeholder",
      (name, placeholder) => {
        renderForm({
          mode: "service",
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

    it("falls back to the service examples for an unknown category", () => {
      renderForm({
        mode: "service",
        department: {
          id: "9",
          name: "Library Services",
          description: "",
          shortName: "Library",
          image: "",
          tagline: "",
          about: "",
          faqs: [],
          icon: Laptop,
          allowAnonymous: false,
        },
      });

      expect(titleInput()).toHaveAttribute(
        "placeholder",
        "e.g. Extra chairs for assembly, new ID badge..."
      );
    });

    it("offers the services the API returns", async () => {
      const user = userEvent.setup();
      renderForm({ mode: "service" });

      await answerTitle(user, "New staff ID badge");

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

      await answerTitle(user, "New staff ID badge");
      await waitFor(() =>
        expect(
          screen.getByRole("option", { name: "New ID Badge" })
        ).toBeInTheDocument()
      );
      await user.selectOptions(serviceSelect(), "20");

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

      await chooseCampus(user);
      await user.type(locationInput(), "Administration block");
      await user.keyboard("{Enter}");
      await answerDescription(user, "Replacement for a damaged badge");
      await user.click(screen.getByRole("button", { name: /^review$/i }));

      expect(counter()).toHaveTextContent("Review Request");
      await user.click(submitRequestButton());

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
  });
});
