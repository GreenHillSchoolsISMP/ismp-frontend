import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { IncidentReportForm } from "./IncidentReportForm";
import type { IncidentFormData } from "./types";
import { installApiMock } from "../../test/apiMock";

type SubmitHandler = (data: IncidentFormData) => Promise<string | void>;

/**
 * The form reads categories, subcategories and campuses from the Django API, so
 * every test wraps it in a query client and installs the API mock.
 */
function renderForm(props: {
  onSubmit?: SubmitHandler;
  departmentId?: string;
  mode?: "incident" | "service";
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
 * The labels carry a required asterisk ("Category *"), so the fields are
 * queried by their accessible name instead of an exact label match.
 */
const categorySelect = () =>
  screen.getByRole("combobox", { name: /^category/i });
const subcategorySelect = () =>
  screen.getByRole("combobox", { name: /^subcategory/i });
const campusSelect = () => screen.getByRole("combobox", { name: /^campus/i });
const titleInput = () => screen.getByRole("textbox", { name: /title|type/i });
const locationInput = () =>
  screen.getByRole("textbox", { name: /^location/i });
const descriptionInput = () =>
  screen.getByRole("textbox", { name: /^description/i });

/** Category ids the API fixture exposes, keyed for readable assertions. */
const CATEGORY_NAMES: Record<string, string> = {
  "10": "Campus Outage",
  "11": "Classroom Tech Failure",
};

/** Picks a category once the API options have loaded. */
async function chooseCategory(
  user: ReturnType<typeof userEvent.setup>,
  categoryId = "11"
) {
  await waitFor(() =>
    expect(
      screen.getByRole("option", { name: CATEGORY_NAMES[categoryId] })
    ).toBeInTheDocument()
  );
  await user.selectOptions(categorySelect(), categoryId);
}

/** Fills in every required field with values the API mock accepts. */
async function fillRequiredFields(
  user: ReturnType<typeof userEvent.setup>,
  title = "Broken projector"
) {
  await user.type(titleInput(), title);
  await chooseCategory(user, "11");
  await waitFor(() =>
    expect(
      screen.getByRole("option", { name: "Projector Failure" })
    ).toBeInTheDocument()
  );
  await user.selectOptions(subcategorySelect(), "101");
  await user.type(locationInput(), "Room 12");
  await user.type(descriptionInput(), "The projector will not turn on");
}

describe("Incident Report Form", () => {
  beforeEach(() => {
    installApiMock();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  //  API-DRIVEN DROPDOWNS
  describe("Category dropdown", () => {
    it("lists the categories fetched from the API", async () => {
      renderForm();

      await waitFor(() => {
        expect(
          screen.getByRole("option", { name: "Campus Outage" })
        ).toBeInTheDocument();
      });
      expect(
        screen.getByRole("option", { name: "Classroom Tech Failure" })
      ).toBeInTheDocument();
    });

    it("keeps the subcategory disabled until a category is chosen", async () => {
      const user = userEvent.setup();
      renderForm();

      const subcategory = subcategorySelect();
      expect(subcategory).toBeDisabled();

      await chooseCategory(user);

      expect(subcategorySelect()).toBeEnabled();
    });
  });

  describe("Subcategory dropdown", () => {
    it("loads the subcategories that belong to the selected category", async () => {
      const user = userEvent.setup();
      renderForm();

      await chooseCategory(user, "10");

      await waitFor(() => {
        expect(
          screen.getByRole("option", { name: "Network Outage" })
        ).toBeInTheDocument();
      });
      // Subcategories from the other category must not leak in.
      expect(
        screen.queryByRole("option", { name: "Projector Failure" })
      ).not.toBeInTheDocument();
    });

    it("resets the subcategory when the category changes", async () => {
      const user = userEvent.setup();
      renderForm();

      await chooseCategory(user, "10");
      await waitFor(() =>
        expect(
          screen.getByRole("option", { name: "Network Outage" })
        ).toBeInTheDocument()
      );
      await user.selectOptions(subcategorySelect(), "100");
      expect(subcategorySelect()).toHaveValue("100");

      await chooseCategory(user, "11");

      expect(subcategorySelect()).toHaveValue("");
    });
  });

  //  CAMPUS DROPDOWN
  describe("Campus dropdown", () => {
    it("preselects the first campus returned by the API", async () => {
      renderForm();

      await waitFor(() => {
        expect(campusSelect()).toHaveValue("1");
      });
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

      await user.click(
        screen.getByRole("button", { name: /submit incident/i })
      );

      await waitFor(() => {
        expect(
          screen.getByText(/incident title is required/i)
        ).toBeInTheDocument();
        expect(
          screen.getByText(/please select a category/i)
        ).toBeInTheDocument();
        expect(
          screen.getByText(/please select a subcategory/i)
        ).toBeInTheDocument();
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

      await user.type(titleInput(), "Bullying in hallway");
      await chooseCategory(user, "11");
      await waitFor(() =>
        expect(
          screen.getByRole("option", { name: "Projector Failure" })
        ).toBeInTheDocument()
      );
      await user.selectOptions(subcategorySelect(), "101");
      await user.type(locationInput(), "Hallway B");
      await user.type(
        descriptionInput(),
        "Older student pushed younger student"
      );

      await user.click(
        screen.getByRole("button", { name: /submit incident/i })
      );

      await waitFor(() => {
        expect(handleSubmit).toHaveBeenCalledTimes(1);
        expect(handleSubmit).toHaveBeenCalledWith(
          expect.objectContaining({
            title: "Bullying in hallway",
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
      await fillRequiredFields(user);
      await user.click(
        screen.getByRole("button", { name: /submit incident/i })
      );

      expect(await screen.findByText("INC-TEST-1")).toBeInTheDocument();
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

      await user.click(
        screen.getByRole("button", { name: /submit incident/i })
      );

      await waitFor(() => {
        expect(handleSubmit).not.toHaveBeenCalled();
      });
    });
  });

  // Attachments
  describe("Attachment removal", () => {
    it("lists every uploaded file with a remove button", async () => {
      const user = userEvent.setup();
      renderForm();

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

      await user.upload(screen.getByTestId("file-upload-input"), [
        new File(["photo"], "keep.png", { type: "image/png" }),
        new File(["receipt"], "drop.pdf", { type: "application/pdf" }),
      ]);

      await user.click(screen.getByRole("button", { name: /remove drop\.pdf/i }));

      await fillRequiredFields(user);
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
});
