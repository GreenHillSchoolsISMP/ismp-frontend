import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReportForm } from "./ReportForm";
import type { IncidentFormData } from "./types";
import type { Department } from "../../data/departments";
import { installApiMock } from "../../test/apiMock";
import { apiClient } from "../../api/client";
import { LOAD_ERROR_MESSAGE } from "../../hooks/useCatalogue";
import { OTHER_INCIDENT_TITLE } from "./incidentTitles";
import { Laptop } from "lucide-react";
import { AxiosError } from "axios";
import type { ServiceDto } from "../../api/types";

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
const titleInput = () =>
  screen.queryByRole("combobox", { name: /^incident title/i }) ??
  screen.getByRole("textbox", { name: /^service title/i });
const setTitle = async (
  user: ReturnType<typeof userEvent.setup>,
  title: string
) => {
  const field = titleInput();
  if (field instanceof HTMLSelectElement) {
    await waitFor(() =>
      expect(Array.from(field.options).some((option) => option.value)).toBe(true)
    );
    const option = Array.from(field.options).find(
      (candidate) => candidate.value
    );
    if (!option) throw new Error("No incident title option is available");
    await user.selectOptions(field, option.value);
    return;
  }
  await user.type(field, title);
};
const locationInput = () =>
  screen.getByRole("textbox", { name: /^location/i });
const descriptionInput = () =>
  screen.getByRole("textbox", { name: /^description/i });

function serviceWithFields(form_fields: unknown[]): ServiceDto {
  return {
    id: 20,
    name: "New ID Badge",
    description: "Replacement badges",
    category: 10,
    category_name: "Access Control",
    department: 2,
    department_name: "Facilities Management",
    approval_person: "Facilities Manager",
    fulfilment_target: "3 working days",
    requirements: "Photo",
    eligibility: "All staff",
    requires_purchase: false,
    form_fields,
  } as ServiceDto;
}

/**
 * Subcategories the API fixture exposes for the department, keyed by their id.
 * The parent category is the department; each row's own name is shown.
 */
const INCIDENT_CATEGORIES: Record<string, string> = {
  "100": "Campus Outage",
  "101": "Classroom Tech Failure",
  "102": "Critical Utility Breakdown",
};
const INCIDENT_TITLES: Record<string, string> = {
  "100":
    "Entire campus internet down, core switch failure, SIS/ERP down during exams/billing",
  "101":
    "Smartboard, projector, or teacher PC offline during scheduled classes",
  "102":
    "Total power outage, burst pipe flooding classrooms/labs, sewage backup",
};

/** Picks a subcategory once the department catalogue has loaded. */
async function chooseSubcategory(
  user: ReturnType<typeof userEvent.setup>,
  subcategoryId = "101"
) {
  await waitFor(() =>
    expect(
      within(subcategorySelect()).getByRole("option", {
        name: INCIDENT_CATEGORIES[subcategoryId],
      })
    ).toBeInTheDocument()
  );
  // The option's value is the backend subcategory id.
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
  await chooseSubcategory(user, "101");
  await chooseCampus(user);
  await setTitle(user, title);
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
          within(subcategorySelect()).getByRole("option", {
            name: "Campus Outage",
          })
        ).toBeInTheDocument();
      });
      expect(
        within(subcategorySelect()).getByRole("option", {
          name: "Classroom Tech Failure",
        })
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

    it("lists the document subcategories for the selected department", async () => {
      renderForm();

      await waitFor(() => {
        expect(
          within(subcategorySelect()).getByRole("option", {
            name: "Campus Outage",
          })
        ).toBeInTheDocument();
        expect(
          within(subcategorySelect()).getByRole("option", {
            name: "Classroom Tech Failure",
          })
        ).toBeInTheDocument();
      });
    });

    it("changes incident title options to match the selected subcategory", async () => {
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

      // Not disabled: until a subcategory is chosen it only offers the prompt.
      expect(titleInput()).toBeEnabled();
      expect(within(titleInput()).getAllByRole("option")).toHaveLength(1);
      await chooseSubcategory(user, "100");
      expect(titleInput()).toHaveValue("");
      expect(
        within(titleInput()).getByRole("option", {
          name: INCIDENT_TITLES["100"],
        })
      ).toBeInTheDocument();
      await chooseSubcategory(user, "101");
      expect(
        within(titleInput()).getByRole("option", {
          name: INCIDENT_TITLES["101"],
        })
      ).toBeInTheDocument();
      expect(
        within(titleInput()).queryByRole("option", {
          name: INCIDENT_TITLES["100"],
        })
      ).not.toBeInTheDocument();
      expect(titleInput()).toHaveAccessibleName(/incident title/i);
    });

    it("offers the incident titles the backend returns for the chosen subcategory", async () => {
      vi.restoreAllMocks();
      installApiMock({
        incidentTitleOptions: {
          "100": [
            { id: 1, title: "Entire campus internet down" },
            { id: 2, title: "Core switch failure" },
          ],
        },
      });
      const user = userEvent.setup();
      renderForm();

      await chooseSubcategory(user, "100");

      const title = titleInput();
      await waitFor(() =>
        expect(
          within(title).getByRole("option", { name: "Core switch failure" })
        ).toBeInTheDocument()
      );
      expect(
        within(title).getByRole("option", {
          name: "Entire campus internet down",
        })
      ).toBeInTheDocument();
      // The backend's titles replace the bundled one.
      expect(
        within(title).queryByRole("option", { name: INCIDENT_TITLES["100"] })
      ).not.toBeInTheDocument();

      await user.selectOptions(title, "Core switch failure");
      expect(title).toHaveValue("Core switch failure");
    });

    it("does not substitute a bundled title when the backend returns none", async () => {
      vi.restoreAllMocks();
      installApiMock({ incidentTitleOptions: { "100": [] } });
      const user = userEvent.setup();
      renderForm();

      await chooseSubcategory(user, "100");

      expect(
        screen.getByText(
          "No incident titles are available for this subcategory right now."
        )
      ).toBeInTheDocument();
      expect(
        within(titleInput()).queryByRole("option", {
          name: INCIDENT_TITLES["100"],
        })
      ).not.toBeInTheDocument();
    });

    it("shows a retry when the backend title request fails", async () => {
      vi.restoreAllMocks();
      installApiMock({
        failWith: { "/incident-title-options/": 403 },
      });
      const user = userEvent.setup();
      renderForm();

      await chooseSubcategory(user, "100");
      expect(screen.getByRole("alert")).toHaveTextContent(LOAD_ERROR_MESSAGE);

      const callsBeforeRetry = vi.mocked(apiClient.get).mock.calls.filter(
        ([url]) => url === "/incident-title-options/"
      ).length;
      await user.click(screen.getByRole("button", { name: "Try again" }));
      await waitFor(() =>
        expect(
          vi
            .mocked(apiClient.get)
            .mock.calls.filter(([url]) => url === "/incident-title-options/")
            .length
        ).toBeGreaterThan(callsBeforeRetry)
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

      await chooseSubcategory(user, "102");
      await chooseCampus(user);
      await setTitle(user, INCIDENT_TITLES["102"]);
      await user.click(nextPartButton());
      await user.click(nextPartButton());

      expect(descriptionInput()).toHaveAttribute(
        "placeholder",
        "Please describe what happened, including relevant details..."
      );
    });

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
      await chooseSubcategory(user, "101");
      await setTitle(user, "Bullying in hallway");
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
            title: INCIDENT_TITLES["101"],
            // Derived from the subcategory the user picked.
            category: "10",
            subcategory: "101",
            campus: "1",
            location: "Hallway B",
            description: "Older student pushed younger student",
          })
        );
      });
    });

    it("submits the title typed under the Others option", async () => {
      const user = userEvent.setup();
      const handleSubmit = vi.fn<SubmitHandler>().mockResolvedValue("INC-TEST-1");

      renderForm({ onSubmit: handleSubmit });

      await chooseCampus(user);
      await chooseSubcategory(user, "101");
      await user.selectOptions(titleInput(), OTHER_INCIDENT_TITLE);

      const typed = screen.getByRole("textbox", {
        name: /^your incident title$/i,
      });
      await user.type(typed, "Flickering lights in the science lab");

      await user.click(nextPartButton());
      await user.type(locationInput(), "Science lab");
      await user.type(descriptionInput(), "The lights flicker every lesson");

      await user.click(submitButton());

      await waitFor(() => {
        expect(handleSubmit).toHaveBeenCalledTimes(1);
        expect(handleSubmit).toHaveBeenCalledWith(
          expect.objectContaining({
            title: "Flickering lights in the science lab",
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

      // Selecting a category enables its title list, but the title is still
      // required before part 1 can be completed.
      await chooseSubcategory(user, "101");

      await user.click(nextPartButton());

      // Part 1 is still incomplete, so the form refuses to move on and there
      // is nothing to submit yet.
      expect(
        await screen.findByText(/incident title is required/i)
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

      await chooseSubcategory(user, "100");
      await setTitle(user, "Network Outage");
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
      // A success message confirms the evidence is attached.
      expect(screen.getByRole("status")).toHaveTextContent(
        "1 file attached successfully"
      );

      await user.click(
        screen.getByRole("button", { name: /remove photo\.png/i })
      );

      expect(screen.queryByTestId("file-upload-list")).not.toBeInTheDocument();
      expect(screen.queryByText(/attached successfully/i)).not.toBeInTheDocument();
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
    it("renders and validates the selected service fields and submits their values", async () => {
      vi.restoreAllMocks();
      installApiMock({
        services: [
          serviceWithFields([
            {
              key: "quantity",
              label: "Number of items",
              type: "integer",
              required: true,
              min: 1,
              max: 4,
            },
            {
              key: "equipment",
              label: "Equipment type",
              type: "select",
              required: true,
              options: [
                { value: "laptop", label: "Laptop" },
                { value: "monitor", label: "Monitor" },
              ],
            },
          ]),
        ],
      });
      const user = userEvent.setup();
      const handleSubmit = vi
        .fn<SubmitHandler>()
        .mockResolvedValue("REQ-TEST-1");
      renderForm({ mode: "service", onSubmit: handleSubmit });

      await chooseCampus(user);
      await setTitle(user, "New staff ID badge");
      await user.selectOptions(serviceSelect(), "20");
      await user.click(nextPartButton());

      expect(
        await screen.findByLabelText(/number of items/i)
      ).toBeInTheDocument();
      await user.type(locationInput(), "Administration block");
      await user.type(descriptionInput(), "Replacement for a damaged badge");
      await user.click(submitButton(/submit request/i));

      expect(
        await screen.findByText("Number of items is required.")
      ).toBeInTheDocument();
      expect(handleSubmit).not.toHaveBeenCalled();

      await user.type(screen.getByLabelText(/number of items/i), "2");
      await user.selectOptions(
        screen.getByLabelText(/equipment type/i),
        "laptop"
      );
      await user.click(submitButton(/submit request/i));

      await waitFor(() => expect(handleSubmit).toHaveBeenCalledTimes(1));
      expect(handleSubmit.mock.calls[0][0].service_details).toEqual({
        quantity: 2,
        equipment: "laptop",
      });
    }, 15_000);

    it("clears service-specific answers when another service is selected", async () => {
      vi.restoreAllMocks();
      installApiMock({
        services: [
          serviceWithFields([
            { key: "asset_tag", label: "Asset tag", type: "text" },
          ]),
          {
            ...serviceWithFields([
              {
                key: "start_date",
                label: "Start date",
                type: "date",
                required: false,
              },
            ]),
            id: 21,
            name: "Replacement Badge",
          },
        ],
      });
      const user = userEvent.setup();
      const handleSubmit = vi
        .fn<SubmitHandler>()
        .mockResolvedValue("REQ-TEST-2");
      renderForm({ mode: "service", onSubmit: handleSubmit });

      await chooseCampus(user);
      await setTitle(user, "New staff ID badge");
      await user.selectOptions(serviceSelect(), "20");
      await user.click(nextPartButton());
      await user.type(locationInput(), "Administration block");
      await user.type(descriptionInput(), "Replacement for a damaged badge");
      await user.type(screen.getByLabelText(/asset tag/i), "ASSET-12");

      await user.click(prevPartButton());
      await user.selectOptions(serviceSelect(), "21");
      await user.click(nextPartButton());

      expect(screen.queryByLabelText(/asset tag/i)).not.toBeInTheDocument();
      expect(screen.getByLabelText(/start date/i)).toHaveValue("");
      await user.click(submitButton(/submit request/i));
      await waitFor(() => expect(handleSubmit).toHaveBeenCalledTimes(1));
      expect(handleSubmit.mock.calls[0][0].service_details).toEqual({});
    }, 15_000);

    it("submits a required service file field through attachments and its filename", async () => {
      vi.restoreAllMocks();
      installApiMock({
        services: [
          serviceWithFields([
            { key: "proof", label: "Proof", type: "file" },
          ]),
        ],
      });
      const user = userEvent.setup();
      const handleSubmit = vi
        .fn<SubmitHandler>()
        .mockResolvedValue("REQ-TEST-3");
      renderForm({ mode: "service", onSubmit: handleSubmit });

      await chooseCampus(user);
      await setTitle(user, "New staff ID badge");
      await user.selectOptions(serviceSelect(), "20");
      await user.click(nextPartButton());
      const proof = new File(["proof"], "proof.png", { type: "image/png" });
      fireEvent.change(screen.getByLabelText(/proof/i), {
        target: { files: [proof] },
      });
      await user.type(locationInput(), "Administration block");
      await user.type(descriptionInput(), "Replacement for a damaged badge");
      await user.click(submitButton(/submit request/i));

      await waitFor(() => expect(handleSubmit).toHaveBeenCalledTimes(1));
      expect(handleSubmit.mock.calls[0][0].service_details).toEqual({
        proof: "proof.png",
      });
      expect(handleSubmit.mock.calls[0][0].attachments).toContain(proof);
    }, 15_000);

    it("shows service field errors returned by the backend next to the field", async () => {
      vi.restoreAllMocks();
      installApiMock({
        services: [
          serviceWithFields([
            {
              key: "quantity",
              label: "Number of items",
              type: "integer",
              required: true,
            },
          ]),
        ],
      });
      const user = userEvent.setup();
      const handleSubmit = vi.fn<SubmitHandler>().mockRejectedValue(
        new AxiosError(
          "Request failed",
          "ERR_BAD_REQUEST",
          undefined,
          undefined,
          {
            status: 400,
            statusText: "Bad Request",
            headers: {},
            config: {} as never,
            data: {
              service_details: {
                quantity: ["Number of items must be a whole number."],
              },
            },
          }
        )
      );
      renderForm({ mode: "service", onSubmit: handleSubmit });

      await chooseCampus(user);
      await setTitle(user, "New staff ID badge");
      await user.selectOptions(serviceSelect(), "20");
      await user.click(nextPartButton());
      await user.type(locationInput(), "Administration block");
      await user.type(descriptionInput(), "Replacement for a damaged badge");
      await user.type(screen.getByLabelText(/number of items/i), "2");
      await user.click(submitButton(/submit request/i));

      expect(
        await screen.findByText("Number of items must be a whole number.")
      ).toBeInTheDocument();
      expect(await screen.findByRole("alert")).toHaveTextContent(
        /correct the service-specific fields/i
      );
    }, 15_000);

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

    it("shows an empty state instead of bundled services when the API returns none", async () => {
      vi.restoreAllMocks();
      installApiMock({ services: [] });
      renderForm({ mode: "service" });

      expect(
        await screen.findByText(
          "No services are available for this team right now."
        )
      ).toBeInTheDocument();
      expect(
        within(serviceSelect()).getAllByRole("option")
      ).toHaveLength(1);
      expect(
        within(serviceSelect()).queryByRole("option", { name: "New ID Badge" })
      ).not.toBeInTheDocument();
    });

    it("offers retry when the backend service catalogue request fails", async () => {
      vi.restoreAllMocks();
      installApiMock({ failWith: { "/services/": 403 } });
      const user = userEvent.setup();
      renderForm({ mode: "service" });

      expect(await screen.findByRole("alert")).toHaveTextContent(
        LOAD_ERROR_MESSAGE
      );
      const callsBeforeRetry = vi.mocked(apiClient.get).mock.calls.filter(
        ([url]) => url === "/services/"
      ).length;
      await user.click(screen.getByRole("button", { name: "Try again" }));
      await waitFor(() =>
        expect(
          vi
            .mocked(apiClient.get)
            .mock.calls.filter(([url]) => url === "/services/").length
        ).toBeGreaterThan(callsBeforeRetry)
      );
    });

    it("shows an empty state when the campus catalogue returns no rows", async () => {
      vi.restoreAllMocks();
      installApiMock({ campuses: [] });
      renderForm({ mode: "service" });

      expect(
        await screen.findByText("No campuses are available right now.")
      ).toBeInTheDocument();
      expect(within(campusSelect()).getAllByRole("option")).toHaveLength(1);
    });

    it("offers retry when the backend campus catalogue request fails", async () => {
      vi.restoreAllMocks();
      installApiMock({ failWith: { "/campuses/": 403 } });
      const user = userEvent.setup();
      renderForm({ mode: "service" });

      expect(await screen.findByRole("alert")).toHaveTextContent(
        LOAD_ERROR_MESSAGE
      );
      const callsBeforeRetry = vi.mocked(apiClient.get).mock.calls.filter(
        ([url]) => url === "/campuses/"
      ).length;
      await user.click(screen.getByRole("button", { name: "Try again" }));
      await waitFor(() =>
        expect(
          vi
            .mocked(apiClient.get)
            .mock.calls.filter(([url]) => url === "/campuses/").length
        ).toBeGreaterThan(callsBeforeRetry)
      );
    });

    it("submits the optional required-by date with service form data", async () => {
      const user = userEvent.setup();
      const handleSubmit = vi.fn<SubmitHandler>().mockResolvedValue("REQ-TEST-1");
      renderForm({ mode: "service", onSubmit: handleSubmit });

      await chooseCampus(user);
      await setTitle(user, "New staff ID badge");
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
      await setTitle(user, "New staff ID badge");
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
      await setTitle(user, "New staff ID badge");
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
    }, 10_000);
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

      expect(titleInput()).toBeEnabled();
      expect(within(titleInput()).getAllByRole("option")).toHaveLength(1);
      expect(progress()).toHaveAttribute("aria-valuenow", "0");

      await chooseCampus(user);
      expect(progress()).toHaveAttribute("aria-valuenow", "20");

      await chooseSubcategory(user, "101");
      expect(progress()).toHaveAttribute("aria-valuenow", "40");
      await setTitle(user, "Broken projector");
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
      await chooseSubcategory(user, "101");
      expect(progress()).toHaveAttribute("aria-valuenow", "40");
      await setTitle(user, "Broken projector");
      expect(progress()).toHaveAttribute("aria-valuenow", "60");
      expect(progress()).toHaveTextContent(/3 of 5 fields complete/i);
    });

    it("moves on a moment after the last dropdown is answered", async () => {
      const user = userEvent.setup();
      renderForm();
      await chooseSubcategory(user, "101");
      await setTitle(user, "Broken projector");
      await chooseCampus(user);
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

    it("moves on shortly after the incident title is answered last", async () => {
      const user = userEvent.setup();
      renderForm();
      await chooseCampus(user);
      await chooseSubcategory(user, "101");

      // Without a title there is nothing to move on to yet.
      expect(progress()).toHaveTextContent(/part 1 of 2/i);

      const answered = Date.now();
      fireEvent.change(titleInput(), {
        target: { value: INCIDENT_TITLES["101"] },
      });

      const location = await screen.findByRole(
        "textbox",
        { name: /^location/i },
        { timeout: 3000 }
      );
      const waited = Date.now() - answered;

      expect(location).toBeInTheDocument();
      expect(waited).toBeGreaterThanOrEqual(250);
      expect(waited).toBeLessThan(1000);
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
      expect(titleInput()).toHaveValue(INCIDENT_TITLES["101"]);
      expect(subcategorySelect()).toHaveValue("101");
    });

    it("refuses to leave part 1 once a required answer is removed", async () => {
      const user = userEvent.setup();
      const handleSubmit = vi.fn<SubmitHandler>();
      renderForm({ onSubmit: handleSubmit });

      await fillRequiredFields(user);
      await user.click(prevPartButton());
      await user.selectOptions(titleInput(), "");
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
      // The subcategory is the first field to answer, so it takes the focus.
      expect(subcategorySelect()).toHaveFocus();
      expect(progress()).toHaveTextContent(/part 1 of 2/i);

      // /reported/ is written straight into the fields so the answers land in
      // one go and the assertions below read the same tick.
      await chooseCampus(user);
      await waitFor(() =>
        expect(
          within(subcategorySelect()).getByRole("option", {
            name: INCIDENT_CATEGORIES["101"],
          })
        ).toBeInTheDocument()
      );
      fireEvent.change(subcategorySelect(), {
        target: { value: "101" },
      });
      await waitFor(() =>
        expect(
          within(titleInput()).getByRole("option", {
            name: INCIDENT_TITLES["101"],
          })
        ).toBeInTheDocument()
      );
      fireEvent.change(titleInput(), {
        target: { value: INCIDENT_TITLES["101"] },
      });
      expect(nextPartButton()).not.toHaveAttribute("aria-disabled");

      await user.click(nextPartButton());
      expect(progress()).toHaveTextContent(/part 2 of 2/i);
      expect(nextPartButton()).toBeDisabled();

      await user.click(prevPartButton());
      expect(progress()).toHaveTextContent(/part 1 of 2/i);
      expect(prevPartButton()).toBeDisabled();
      expect(titleInput()).toHaveValue(INCIDENT_TITLES["101"]);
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
      await user.selectOptions(titleInput(), "");
      await setTitle(user, "Broken projector again");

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
        `Part 1: ${INCIDENT_TITLES["101"]} · Classroom Tech Failure · Greenhill Kibuli`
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

    it("counts the incident subcategory and title as complete fields", async () => {
      const user = userEvent.setup();
      renderForm();
      await waitFor(() => expect(campusSelect()).toHaveValue(""));

      await chooseSubcategory(user);
      await setTitle(user, "Broken projector");
      expect(progress()).toHaveAttribute("aria-valuenow", "40");
    });

    it("counts the service the service form asks for instead of a subcategory", async () => {
      const user = userEvent.setup();
      renderForm({ mode: "service" });
      await waitFor(() => expect(campusSelect()).toHaveValue(""));

      await chooseCampus(user);
      await setTitle(user, "New staff ID badge");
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
      await setTitle(user, "New staff ID badge");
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
      await chooseSubcategory(user, "101");
      await setTitle(user, "Broken projector");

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

    it("reloads the subcategories and clears department-specific choices", async () => {
      const user = userEvent.setup();
      renderForm({ department: ICT });

      await chooseSubcategory(user);
      await user.selectOptions(campusSelect(), "2");
      await setTitle(user, "Broken projector");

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
        expect(within(titleInput()).getAllByRole("option")).toHaveLength(1)
      );
      expect(subcategorySelect()).toHaveValue("");
      expect(titleInput()).toHaveValue("");
      expect(campusSelect()).toHaveValue("2");
      expect(screen.getByText(/1 of 5 fields complete/)).toBeInTheDocument();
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
        within(subcategorySelect()).getByRole("option", {
          name: "Classroom Tech Failure",
        })
      ).toBeInTheDocument()
    );

    // Read in this order: subcategory, campus, then the incident title.
    const [subcategory, campus, title] = expectSharedSelects(3);
    expect(title).toBe(titleInput());
    expect(title).toHaveAccessibleName(/^incident title/i);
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
