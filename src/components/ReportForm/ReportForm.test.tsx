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
const serviceSelect = () => screen.getByRole("combobox", { name: /^service(?!\s+title)/i });
const campusSelect = () => screen.getByRole("combobox", { name: /^campus/i });
const titleInput = () =>
  screen.queryByRole("combobox", { name: /^incident title/i }) ??
  screen.getByRole("combobox", { name: /^(incident|service) title/i });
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
    if (!option) throw new Error("No title option is available");
    await user.selectOptions(field, option.value);
    // With no listed title the first choice is "Others", which opens a text
    // box for the title.
    if (option.value === OTHER_INCIDENT_TITLE) {
      await user.type(
        screen.getByRole("textbox", { name: /^your (incident|service) title/i }),
        title
      );
    }
    return;
  }
  await user.type(field, title);
};

/** Picks a service once the services catalogue has loaded (the select is
 * disabled and shows "Loading…" until then). */
async function chooseService(
  user: ReturnType<typeof userEvent.setup>,
  serviceId = "20"
) {
  await waitFor(() =>
    expect(
      within(serviceSelect()).getByRole("option", {
        name: (_name, el) => (el as HTMLOptionElement).value === serviceId,
      })
    ).toBeInTheDocument()
  );
  await user.selectOptions(serviceSelect(), serviceId);
}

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
  const schoolSelect = screen.getByRole("combobox", { name: /^school/i });
  const schoolId = campusId === "1" ? "2" : "4";
  await waitFor(() =>
    expect(
      within(schoolSelect).getByRole("option", { name: /Greenhill Academy Primary - Kibuli|Greenhill International - Kansanga/i })
    ).toBeInTheDocument()
  );
  await user.selectOptions(schoolSelect, schoolId);
}

/** The Next button under the fields: the only way on. */
const nextPartButton = () => screen.getByRole("button", { name: /^next$/i });
/** The Back button under the fields. */
const prevPartButton = () => screen.getByRole("button", { name: /^back$/i });
/**
 * An incident or a service request is read back before it is sent: confirm it
 * from the review.
 */
async function confirmReview(user: ReturnType<typeof userEvent.setup>) {
  const review = await screen.findByRole("dialog", {
    name: /review your (report|request)/i,
  });
  await user.click(
    within(review).getByRole("button", { name: /submit (incident|request)/i })
  );
}

const submitButton = (label = /submit (incident|request)/i) =>
  screen.getByRole("button", { name: label });

/**
 * Answers steps 1 and 2 of an incident (subcategory and title, then campus and
 * location) and stops on step 2, ready for the last Next.
 */
async function answerPartOne(
  user: ReturnType<typeof userEvent.setup>,
  title = "Broken projector"
) {
  await chooseSubcategory(user, "101");
  await setTitle(user, title);
  await user.click(nextPartButton());
  await chooseCampus(user);
  await user.type(locationInput(), "Room 12");
}

/** Answers the description, the only required answer on step 3. */
async function answerPartTwo(user: ReturnType<typeof userEvent.setup>) {
  await user.type(descriptionInput(), "The projector will not turn on");
}

/** Answers step 1 of an incident and presses Next, so step 2 is on screen. */
async function toStepTwo(user: ReturnType<typeof userEvent.setup>) {
  await chooseSubcategory(user, "101");
  await setTitle(user, "Broken projector");
  await user.click(nextPartButton());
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
      await setTitle(user, INCIDENT_TITLES["102"]);
      await user.click(nextPartButton());
      await chooseCampus(user);
      await user.type(locationInput(), "Room 12");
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
      const user = userEvent.setup();
      renderForm();
      await toStepTwo(user);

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
      expect(screen.getByRole("combobox", { name: /^school/i })).toBeDisabled();
    });

    it("changes the school choices and clears the old selection when campus changes", async () => {
      const user = userEvent.setup();
      renderForm();
      await toStepTwo(user);
      await chooseCampus(user);

      expect(screen.getByRole("combobox", { name: /^school/i })).toHaveValue("2");
      await user.selectOptions(campusSelect(), "2");

      const schoolSelect = screen.getByRole("combobox", { name: /^school/i });
      await waitFor(() => expect(schoolSelect).toHaveValue("4"));
      expect(
        within(schoolSelect).getByRole("option", { name: /Greenhill International - Kansanga/i })
      ).toBeInTheDocument();
      expect(
        within(schoolSelect).queryByRole("option", { name: /Primary Kibuli/i })
      ).not.toBeInTheDocument();
    });

    it("allows continuing without selecting an optional school", async () => {
      const user = userEvent.setup();
      renderForm();
      await toStepTwo(user);

      await user.selectOptions(campusSelect(), "1");
      await waitFor(() =>
        expect(
          screen.getByRole("option", {
            name: "Greenhill Academy Primary - Kibuli",
          })
        ).toBeInTheDocument()
      );
      await user.type(locationInput(), "Room 12");
      await user.click(nextPartButton());

      expect(await screen.findByRole("textbox", { name: /^description/i })).toBeInTheDocument();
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

      // Each step is checked on its own, so step 2 asks for the campus and
      // location and step 3 for the description.
      await toStepTwo(user);
      await user.click(nextPartButton());
      await waitFor(() => {
        expect(screen.getByText(/location is required/i)).toBeInTheDocument();
        expect(screen.getByText(/please select a campus/i)).toBeInTheDocument();
      });

      await chooseCampus(user);
      await user.type(locationInput(), "Room 12");
      await user.click(nextPartButton());
      await user.click(submitButton());

      await waitFor(() => {
        expect(
          screen.getByText(/description is required/i)
        ).toBeInTheDocument();
      });
    });

    it("calls onSubmit with the backend ids when all fields are valid", async () => {
      const user = userEvent.setup();
      const handleSubmit = vi.fn<SubmitHandler>().mockResolvedValue("INC-TEST-1");

      renderForm({ onSubmit: handleSubmit });

      await chooseSubcategory(user, "101");
      await setTitle(user, "Bullying in hallway");
      await user.click(nextPartButton());
      await chooseCampus(user);
      await user.type(locationInput(), "Hallway B");
      await user.click(nextPartButton());
      await user.type(
        descriptionInput(),
        "Older student pushed younger student"
      );

      await user.click(submitButton());
      await confirmReview(user);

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

      await chooseSubcategory(user, "101");
      await user.selectOptions(titleInput(), OTHER_INCIDENT_TITLE);

      const typed = screen.getByRole("textbox", {
        name: /^your incident title$/i,
      });
      await user.type(typed, "Flickering lights in the science lab");

      await user.click(nextPartButton());
      await chooseCampus(user);
      await user.type(locationInput(), "Science lab");
      await user.click(nextPartButton());
      await user.type(descriptionInput(), "The lights flicker every lesson");

      await user.click(submitButton());
      await confirmReview(user);

      await waitFor(() => {
        expect(handleSubmit).toHaveBeenCalledTimes(1);
        expect(handleSubmit).toHaveBeenCalledWith(
          expect.objectContaining({
            title: "Flickering lights in the science lab",
          })
        );
      });
    }, 15_000);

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
      await confirmReview(user);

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
      await confirmReview(user);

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

      await chooseSubcategory(user, "101");
      await user.click(nextPartButton());

      const title = await screen.findByLabelText(/incident title/i);
      expect(title).toHaveAttribute("aria-invalid", "true");
      const messageId = title.getAttribute("aria-describedby");
      expect(messageId).toBe("staff-e-title");
      expect(document.getElementById(messageId!)).toHaveTextContent(
        /incident title is required/i
      );

      // A field that is still fine stays out of the error state.
      expect(screen.getByLabelText(/subcategory/i)).not.toHaveAttribute(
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

      const picker = screen.getByLabelText(/^photos$/i);
      expect(picker).toHaveAttribute("type", "file");
      expect(
        document.getElementById(picker.getAttribute("aria-describedby")!)
      ).toHaveTextContent(/accepted photos/i);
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
      await confirmReview(user);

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
        /"setup\.exe" is not accepted\. Accepted files: JPG, JPEG, PNG\./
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
        new File([new Uint8Array(11 * 1024 * 1024)], "large.png", {
          type: "image/png",
        })
      );

      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
      expect(screen.getByText("large.png")).toBeInTheDocument();
    });

    it("lists every uploaded file with a remove button", async () => {
      const user = userEvent.setup();
      renderForm();

      await answerPartOne(user);
      await user.click(nextPartButton());

      await user.upload(screen.getByTestId("file-upload-input"), [
        new File(["photo"], "photo.png", { type: "image/png" }),
        new File(["receipt"], "receipt.jpg", { type: "image/jpeg" }),
      ]);

      expect(screen.getByText("photo.png")).toBeInTheDocument();
      expect(screen.getByText("receipt.jpg")).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: /remove photo\.png/i })
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: /remove receipt\.jpg/i })
      ).toBeInTheDocument();
    });

    it("removes only the file whose X icon is clicked", async () => {
      const user = userEvent.setup();
      renderForm();

      await answerPartOne(user);
      await user.click(nextPartButton());

      await user.upload(screen.getByTestId("file-upload-input"), [
        new File(["photo"], "photo.png", { type: "image/png" }),
        new File(["receipt"], "receipt.jpg", { type: "image/jpeg" }),
      ]);

      await user.click(
        screen.getByRole("button", { name: /remove photo\.png/i })
      );

      expect(screen.queryByText("photo.png")).not.toBeInTheDocument();
      expect(screen.getByText("receipt.jpg")).toBeInTheDocument();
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
        "1 photo attached successfully"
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
        new File(["receipt"], "drop.jpg", { type: "image/jpeg" }),
      ]);

      await user.click(screen.getByRole("button", { name: /remove drop\.jpg/i }));

      await answerPartTwo(user);
      await user.click(
        screen.getByRole("button", { name: /submit incident/i })
      );
      await confirmReview(user);

      await waitFor(() => {
        expect(handleSubmit).toHaveBeenCalledTimes(1);
      });

      const submitted = handleSubmit.mock.calls[0][0];
      expect(submitted.attachments).toHaveLength(1);
      expect(submitted.attachments[0].name).toBe("keep.png");
    });
  });

  // Review before sending
  describe("Review before sending", () => {
    it("reads the answers back and sends nothing until it is confirmed", async () => {
      const user = userEvent.setup();
      const handleSubmit = vi.fn<SubmitHandler>().mockResolvedValue("INC-TEST-1");
      renderForm({ onSubmit: handleSubmit });
      await fillRequiredFields(user);

      await user.click(submitButton());

      const review = await screen.findByRole("dialog", {
        name: /review your report/i,
      });
      expect(within(review).getByText("Room 12")).toBeInTheDocument();
      expect(within(review).getByText("Incident title")).toBeInTheDocument();
      expect(within(review).getByText("Photos")).toBeInTheDocument();
      expect(within(review).getByText("None")).toBeInTheDocument();
      expect(handleSubmit).not.toHaveBeenCalled();
    });

    it("offers Edit, Cancel and Submit, and Cancel sends nothing", async () => {
      const user = userEvent.setup();
      const handleSubmit = vi.fn<SubmitHandler>().mockResolvedValue("INC-TEST-1");
      const handleBack = vi.fn();
      render(
        <QueryClientProvider
          client={
            new QueryClient({ defaultOptions: { queries: { retry: false } } })
          }
        >
          <ReportForm
            departmentId="1"
            onSubmit={handleSubmit}
            onBack={handleBack}
          />
        </QueryClientProvider>
      );
      await fillRequiredFields(user);
      await user.click(submitButton());

      const review = await screen.findByRole("dialog", {
        name: /review your report/i,
      });
      for (const name of [/^edit$/i, /^cancel$/i, /submit incident/i]) {
        expect(within(review).getByRole("button", { name })).toBeInTheDocument();
      }
      await user.click(within(review).getByRole("button", { name: /^cancel$/i }));

      expect(handleBack).toHaveBeenCalledTimes(1);
      expect(handleSubmit).not.toHaveBeenCalled();
    });

    it("goes back to the form with Edit, keeping every answer", async () => {
      const user = userEvent.setup();
      const handleSubmit = vi.fn<SubmitHandler>().mockResolvedValue("INC-TEST-1");
      renderForm({ onSubmit: handleSubmit });
      await fillRequiredFields(user);
      await user.click(submitButton());

      const review = await screen.findByRole("dialog", {
        name: /review your report/i,
      });
      await user.click(within(review).getByRole("button", { name: /edit/i }));

      expect(
        screen.queryByRole("dialog", { name: /review your report/i })
      ).not.toBeInTheDocument();
      expect((descriptionInput() as HTMLTextAreaElement).value).not.toBe("");
      expect(handleSubmit).not.toHaveBeenCalled();
    });

    it("shows each photo as a thumbnail that opens full size with an X to come back", async () => {
      Object.assign(URL, {
        createObjectURL: vi.fn(() => "blob:staff-1"),
        revokeObjectURL: vi.fn(),
      });
      const user = userEvent.setup();
      renderForm();
      await answerPartOne(user);
      await user.click(nextPartButton());
      await user.upload(
        screen.getByTestId("file-upload-input"),
        new File(["photo"], "leak.png", { type: "image/png" })
      );
      await answerPartTwo(user);
      await user.click(submitButton());

      const review = await screen.findByRole("dialog", {
        name: /review your report/i,
      });
      await user.click(
        within(review).getByRole("button", { name: "View photo leak.png" })
      );

      const viewer = screen.getByRole("dialog", { name: "Photo: leak.png" });
      expect(within(viewer).getByRole("img", { name: "leak.png" })).toHaveAttribute(
        "src",
        "blob:staff-1"
      );

      await user.click(within(viewer).getByRole("button", { name: "Close photo" }));

      expect(
        screen.queryByRole("dialog", { name: "Photo: leak.png" })
      ).not.toBeInTheDocument();
      expect(
        screen.getByRole("dialog", { name: /review your report/i })
      ).toBeInTheDocument();
    });

    it("takes only photos on the incident form", async () => {
      const user = userEvent.setup({ applyAccept: false });
      renderForm();
      await answerPartOne(user);
      await user.click(nextPartButton());

      expect(screen.getByTestId("file-upload-input")).toHaveAttribute(
        "accept",
        ".jpg,.jpeg,.png"
      );

      await user.upload(screen.getByTestId("file-upload-input"), [
        new File(["%PDF-"], "notes.pdf", { type: "application/pdf" }),
      ]);

      expect(screen.getByRole("alert")).toHaveTextContent(
        /"notes\.pdf" is not accepted\./
      );
      expect(screen.queryByText("notes.pdf")).not.toBeInTheDocument();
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

      await chooseService(user, "20");
      await setTitle(user, "New staff ID badge");
      await user.click(nextPartButton());
      await chooseCampus(user);
      await user.click(nextPartButton());

      // The service's questions have a step of their own, before the description.
      expect(
        await screen.findByLabelText(/number of items/i)
      ).toBeInTheDocument();
      await user.click(nextPartButton());

      expect(
        await screen.findByText("Number of items is required.")
      ).toBeInTheDocument();
      expect(handleSubmit).not.toHaveBeenCalled();

      await user.type(screen.getByLabelText(/number of items/i), "2");
      await user.selectOptions(
        screen.getByLabelText(/equipment type/i),
        "laptop"
      );
      await user.click(nextPartButton());
      await user.type(descriptionInput(), "Replacement for a damaged badge");
      await user.click(submitButton(/submit request/i));
      await confirmReview(user);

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

      await chooseService(user, "20");
      await setTitle(user, "New staff ID badge");
      await user.click(nextPartButton());
      await chooseCampus(user);
      await user.click(nextPartButton());
      await user.type(screen.getByLabelText(/asset tag/i), "ASSET-12");

      await user.click(prevPartButton());
      await user.click(prevPartButton());
      await chooseService(user, "21");
      await setTitle(user, "Replacement badge");
      await user.click(nextPartButton());
      await user.click(nextPartButton());

      expect(screen.queryByLabelText(/asset tag/i)).not.toBeInTheDocument();
      expect(screen.getByLabelText(/start date/i)).toHaveValue("");
      await user.click(nextPartButton());
      await user.type(descriptionInput(), "Replacement for a damaged badge");
      await user.click(submitButton(/submit request/i));
      await confirmReview(user);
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

      await chooseService(user, "20");
      await setTitle(user, "New staff ID badge");
      await user.click(nextPartButton());
      await chooseCampus(user);
      await user.click(nextPartButton());
      const proof = new File(["proof"], "proof.png", { type: "image/png" });
      fireEvent.change(screen.getByLabelText(/proof/i), {
        target: { files: [proof] },
      });
      await user.click(nextPartButton());
      await user.type(descriptionInput(), "Replacement for a damaged badge");
      await user.click(submitButton(/submit request/i));
      await confirmReview(user);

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

      await chooseService(user, "20");
      await setTitle(user, "New staff ID badge");
      await user.click(nextPartButton());
      await chooseCampus(user);
      await user.click(nextPartButton());
      await user.type(screen.getByLabelText(/number of items/i), "2");
      await user.click(nextPartButton());
      await user.type(descriptionInput(), "Replacement for a damaged badge");
      await user.click(submitButton(/submit request/i));
      await confirmReview(user);

      // The rejected answer's page opens again, with the message beside it.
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
      // Only the placeholder and "Other" remain: no listed or bundled service.
      expect(
        within(serviceSelect())
          .getAllByRole("option")
          .map((option) => option.textContent)
      ).toEqual(["No services available", "Other"]);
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
      const user = userEvent.setup();
      renderForm({ mode: "service" });
      await chooseService(user, "20");
      await setTitle(user, "New staff ID badge");
      await user.click(nextPartButton());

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
      await chooseService(user, "20");
      await setTitle(user, "New staff ID badge");
      await user.click(nextPartButton());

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

      await waitFor(() =>
        expect(
          screen.getByRole("option", { name: "New ID Badge" })
        ).toBeInTheDocument()
      );
      await chooseService(user, "20");
      await setTitle(user, "New staff ID badge");
      await user.click(nextPartButton());

      await chooseCampus(user);

      // "Where & when": the date sits with the place on step 2. The time is
      // picked as hour, minute and AM/PM, so people can tell day from night.
      const requiredBy = screen.getByLabelText("Required by (optional)");
      const day = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
      const dayText = new Date(day.getTime() - day.getTimezoneOffset() * 60_000)
        .toISOString()
        .slice(0, 10);
      fireEvent.change(requiredBy, { target: { value: dayText } });
      // A date picked on its own starts at 9:00 AM, which the person can change.
      expect(screen.getByLabelText("Required by: hour")).toHaveValue("9");
      expect(screen.getByLabelText("Required by: AM or PM")).toHaveValue("AM");
      await user.selectOptions(screen.getByLabelText("Required by: hour"), "3");
      await user.selectOptions(screen.getByLabelText("Required by: minute"), "30");
      await user.selectOptions(
        screen.getByLabelText("Required by: AM or PM"),
        "PM"
      );
      const localRequestedTime = `${dayText}T15:30`;

      expect(requiredBy).toHaveAttribute("min");
      expect(requiredBy).not.toBeRequired();

      await user.click(nextPartButton());
      await user.type(descriptionInput(), "Replacement for a damaged badge");
      await user.click(screen.getByRole("button", { name: /submit request/i }));
      await confirmReview(user);

      await waitFor(() => expect(handleSubmit).toHaveBeenCalledTimes(1));
      expect(handleSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "New staff ID badge",
          category: "20",
          campus: "1",
          location: "",
          required_by: localRequestedTime,
          description: "Replacement for a damaged badge",
        })
      );
    });
  });

  describe("Service mode has no location", () => {
    it("does not ask for a location and submits without one", async () => {
      const user = userEvent.setup();
      const handleSubmit = vi
        .fn<SubmitHandler>()
        .mockResolvedValue("REQ-TEST-9");
      renderForm({ mode: "service", onSubmit: handleSubmit });

      await waitFor(() =>
        expect(
          screen.getByRole("option", { name: "New ID Badge" })
        ).toBeInTheDocument()
      );
      await chooseService(user, "20");
      await setTitle(user, "New staff ID badge");
      await user.click(nextPartButton());
      await chooseCampus(user);

      expect(
        screen.queryByRole("textbox", { name: /^location/i })
      ).not.toBeInTheDocument();

      await user.click(nextPartButton());
      await user.type(descriptionInput(), "Replacement for a damaged badge");
      await user.click(submitButton(/submit request/i));
      await confirmReview(user);

      await waitFor(() => expect(handleSubmit).toHaveBeenCalledTimes(1));
      expect(handleSubmit.mock.calls[0][0].location).toBe("");
    }, 15_000);
  });

  //  SHARED CARD CHROME
  describe("Steps", () => {
    const stepNumber = (n: number) => screen.getByText(`Step ${n} of 3`);

    it("opens on step 1 of 3 with only that step's fields", async () => {
      renderForm();

      expect(screen.getByRole("navigation", { name: /form steps/i })).toBeInTheDocument();
      expect(stepNumber(1)).toBeInTheDocument();
      expect(screen.getByRole("listitem", { current: "step" })).toHaveTextContent(
        /what happened/i
      );
      expect(subcategorySelect()).toBeInTheDocument();
      expect(titleInput()).toBeInTheDocument();
      expect(
        screen.queryByRole("combobox", { name: /^campus/i })
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole("textbox", { name: /^location/i })
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole("textbox", { name: /^description/i })
      ).not.toBeInTheDocument();
      expect(prevPartButton()).toBeDisabled();
      expect(nextPartButton()).toBeEnabled();
      expect(
        screen.queryByRole("progressbar", { name: /form progress/i })
      ).not.toBeInTheDocument();
    });

    it("refuses to leave step 1 while an answer is missing", async () => {
      const user = userEvent.setup();
      renderForm();

      await user.click(nextPartButton());

      expect(stepNumber(1)).toBeInTheDocument();
      expect(screen.getByText(/please select a subcategory/i)).toBeInTheDocument();
      expect(screen.getByText(/incident title is required/i)).toBeInTheDocument();
      // The campus is asked on step 2, so it is not complained about yet.
      expect(screen.queryByText(/please select a campus/i)).not.toBeInTheDocument();
      expect(subcategorySelect()).toHaveFocus();
    });

    it("moves to step 2 with the answers kept and the caret in the campus", async () => {
      const user = userEvent.setup();
      renderForm();

      await chooseSubcategory(user, "101");
      await setTitle(user, "Broken projector");
      await user.click(nextPartButton());

      expect(stepNumber(2)).toBeInTheDocument();
      expect(screen.getByTestId("step-announcement")).toHaveTextContent(
        "Step 2 of 3: Where"
      );
      expect(campusSelect()).toBeInTheDocument();
      expect(locationInput()).toBeInTheDocument();
      expect(prevPartButton()).toBeEnabled();

      await user.click(prevPartButton());
      expect(stepNumber(1)).toBeInTheDocument();
      expect(subcategorySelect()).toHaveValue("101");
      expect(subcategorySelect()).toHaveFocus();
    });

    it("refuses to leave step 2 until the campus and location are answered", async () => {
      const user = userEvent.setup();
      renderForm();
      await chooseSubcategory(user, "101");
      await setTitle(user, "Broken projector");
      await user.click(nextPartButton());

      await user.click(nextPartButton());

      expect(stepNumber(2)).toBeInTheDocument();
      expect(screen.getByText(/please select a campus/i)).toBeInTheDocument();
      expect(screen.getByText(/location is required/i)).toBeInTheDocument();
      expect(campusSelect()).toHaveFocus();
    });

    it("asks for the description and attachments on step 3 and sends from there", async () => {
      const user = userEvent.setup();
      renderForm();

      await answerPartOne(user);
      await user.click(nextPartButton());

      expect(stepNumber(3)).toBeInTheDocument();
      expect(descriptionInput()).toBeInTheDocument();
      expect(screen.getByLabelText(/^photos$/i)).toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: /^next$/i })
      ).not.toBeInTheDocument();
      expect(submitButton()).toHaveAttribute("type", "submit");
      expect(descriptionInput()).toHaveFocus();
    });

    it("jumps back to a finished step from the trail", async () => {
      const user = userEvent.setup();
      renderForm();
      await fillRequiredFields(user);

      await user.click(
        screen.getByRole("button", { name: /step 2: where, done/i })
      );

      expect(stepNumber(2)).toBeInTheDocument();
      expect(locationInput()).toHaveValue("Room 12");
      expect(
        screen.queryByRole("button", { name: /step 3/i })
      ).not.toBeInTheDocument();
    });

    it("marks finished steps as done in the trail", async () => {
      const user = userEvent.setup();
      renderForm();
      await fillRequiredFields(user);

      const items = screen.getAllByRole("listitem");
      expect(items[0]).toHaveClass("fs-done");
      expect(items[1]).toHaveClass("fs-done");
      expect(items[2]).toHaveClass("fs-current");
    });

    it("sends the person back to an earlier step that was emptied", async () => {
      const user = userEvent.setup();
      const onSubmit = vi.fn();
      renderForm({ onSubmit });
      await fillRequiredFields(user);

      await user.click(prevPartButton());
      await user.clear(locationInput());
      await user.click(nextPartButton());

      expect(stepNumber(2)).toBeInTheDocument();
      expect(locationInput()).toBeInTheDocument();
      expect(onSubmit).not.toHaveBeenCalled();
    });

    it("walks the service request in three steps", async () => {
      const user = userEvent.setup();
      renderForm({ mode: "service", departmentId: "2" });

      expect(
        screen.getByRole("listitem", { current: "step" })
      ).toHaveTextContent(/your request/i);
      expect(serviceSelect()).toBeInTheDocument();
      expect(screen.getByRole("combobox", { name: /^service title/i })).toBeInTheDocument();

      await user.click(nextPartButton());
      expect(screen.getByText(/request title is required/i)).toBeInTheDocument();
      expect(stepNumber(1)).toBeInTheDocument();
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
      await setTitle(user, "Broken projector");

      expect(subcategorySelect()).toHaveValue("101");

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

  it("draws an incident's subcategory, title and campus with the shared select", async () => {
    const user = userEvent.setup();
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

    // Step 1 reads the subcategory, then the incident title.
    const [subcategory, title] = expectSharedSelects(2);
    expect(title).toBe(titleInput());
    expect(title).toHaveAccessibleName(/^incident title/i);
    expect(subcategory).toBe(subcategorySelect());
    expect(subcategorySelect()).toHaveAccessibleName(/^subcategory/i);

    await toStepTwo(user);
    const [campus] =     expectSharedSelects(2);
    expect(campus).toBe(campusSelect());
  });

  it("draws a service request's service and campus with the shared select", async () => {
    const user = userEvent.setup();
    renderForm({ mode: "service" });

    await waitFor(() =>
      expect(screen.getAllByRole("option").length).toBeGreaterThan(1)
    );

    const [service] = expectSharedSelects(2);
    expect(service).toBe(serviceSelect());

    await chooseService(user, "20");
    await setTitle(user, "New staff ID badge");
    await user.click(nextPartButton());
    // Campus, then the hour, minute and AM/PM of the required-by time.
    const [campus] =     expectSharedSelects(5);
    expect(campus).toBe(campusSelect());
  });
});