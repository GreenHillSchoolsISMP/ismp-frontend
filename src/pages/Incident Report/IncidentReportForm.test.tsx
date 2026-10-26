import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { IncidentReportForm } from "./IncidentReportForm";
import type { Ticket } from "../../context/AppDataContext";

type User = ReturnType<typeof userEvent.setup>;
type Mode = "incident" | "service";

interface JourneyOptions {
  mode?: Mode;
  title?: string;
  subcategory?: string;
  location?: string;
  description?: string;
}

const TITLE_TEXT = "Broken projector";
const DESCRIPTION_TEXT = "The projector will not turn on";

const counter = () => screen.getByTestId("wizard-counter");
const progressBar = () => screen.getByRole("progressbar");
const titleField = (mode: Mode = "incident") =>
  screen.getByLabelText(
    mode === "service" ? /service type or title/i : /incident type/i
  );

/** Answers the first four questions and stops on the attachments step. */
const goToAttachments = async (user: User, options: JourneyOptions = {}) => {
  const {
    mode = "incident",
    title = TITLE_TEXT,
    subcategory = "hardware",
    location = "Room 12",
    description = DESCRIPTION_TEXT,
  } = options;

  await user.type(titleField(mode), title);
  await user.keyboard("{Enter}");

  await user.selectOptions(screen.getByLabelText(/subcategory/i), subcategory);

  await user.type(screen.getByLabelText(/^location/i), location);
  await user.keyboard("{Enter}");

  await user.type(screen.getByLabelText(/^description/i), description);
  await user.keyboard("{Control>}{Enter}{/Control}");
};

/** Walks the whole journey through to the review screen. */
const goToReview = async (user: User, options: JourneyOptions = {}) => {
  await goToAttachments(user, options);
  await user.click(screen.getByRole("button", { name: /^review$/i }));
  return screen.findByTestId("review-panel");
};

describe("Incident Report Form", () => {
  afterEach(() => {
    cleanup();
  });

  //  STEP-BY-STEP NAVIGATION
  describe("Step-by-step navigation", () => {
    it("only asks the first question when the form opens", () => {
      render(<IncidentReportForm />);

      expect(titleField()).toBeInTheDocument();
      expect(screen.queryByLabelText(/subcategory/i)).not.toBeInTheDocument();
      expect(screen.queryByLabelText(/^location/i)).not.toBeInTheDocument();
      expect(screen.queryByLabelText(/^description/i)).not.toBeInTheDocument();
      expect(screen.queryByTestId("file-upload-input")).not.toBeInTheDocument();

      expect(counter()).toHaveTextContent("Question 1 of 5");
      expect(progressBar()).toHaveAttribute("aria-valuenow", "0");
    });

    it("moves to the subcategory question when Enter is pressed in the title", async () => {
      const user = userEvent.setup();
      render(<IncidentReportForm />);

      await user.type(titleField(), TITLE_TEXT);
      await user.keyboard("{Enter}");

      expect(screen.getByLabelText(/subcategory/i)).toBeInTheDocument();
      expect(screen.queryByLabelText(/incident type/i)).not.toBeInTheDocument();
      expect(counter()).toHaveTextContent("Question 2 of 5");
      expect(progressBar()).toHaveAttribute("aria-valuenow", "20");
    });

    it("advances by itself as soon as a subcategory is selected", async () => {
      const user = userEvent.setup();
      render(<IncidentReportForm />);

      await user.type(titleField(), TITLE_TEXT);
      await user.keyboard("{Enter}");
      await user.selectOptions(
        screen.getByLabelText(/subcategory/i),
        "hardware"
      );

      expect(screen.getByLabelText(/^location/i)).toBeInTheDocument();
      expect(counter()).toHaveTextContent("Question 3 of 5");
    });

    it("keeps the campus on the location question without asking for it", async () => {
      const user = userEvent.setup();
      render(<IncidentReportForm />);

      await goToAttachments(user, { location: "Room 12" });

      // Reached the attachments step, so let's step back to the location one.
      await user.click(screen.getByRole("button", { name: /^back$/i }));
      await user.click(screen.getByRole("button", { name: /^back$/i }));

      expect(screen.getByLabelText(/^location/i)).toHaveValue("Room 12");
      expect(screen.getByDisplayValue("GreenHill Main Campus")).toBeDisabled();
    });

    it("advances from the description with Ctrl+Enter", async () => {
      const user = userEvent.setup();
      render(<IncidentReportForm />);

      await goToAttachments(user);

      expect(screen.getByTestId("file-upload-input")).toBeInTheDocument();
      expect(counter()).toHaveTextContent("Question 5 of 5");
    });

    it("does not submit the form when Enter is used to move between questions", async () => {
      const user = userEvent.setup();
      const handleSubmit = vi.fn();
      render(<IncidentReportForm onSubmit={handleSubmit} />);

      await goToAttachments(user);

      expect(handleSubmit).not.toHaveBeenCalled();
    });
  });

  //  SUBCATEGORY OPTIONS
  describe("Subcategory dropdown", () => {
    it("renders the ICT subcategory options in the dropdown", async () => {
      const user = userEvent.setup();
      render(<IncidentReportForm />);

      await user.type(titleField(), TITLE_TEXT);
      await user.keyboard("{Enter}");

      expect(screen.getByLabelText(/subcategory/i)).toBeInTheDocument();
      expect(screen.getByRole("option", { name: /^hardware$/i })).toBeInTheDocument();
      expect(screen.getByRole("option", { name: /^software$/i })).toBeInTheDocument();
      expect(screen.getByRole("option", { name: /^network$/i })).toBeInTheDocument();
      expect(screen.getByRole("option", { name: /^power$/i })).toBeInTheDocument();
      expect(
        screen.getByRole("option", { name: /classroom tech/i })
      ).toBeInTheDocument();
      expect(
        screen.getByRole("option", { name: /email.*account access/i })
      ).toBeInTheDocument();
      expect(
        screen.getByRole("option", { name: /printer.*copier/i })
      ).toBeInTheDocument();
      expect(
        screen.getByRole("option", { name: /internet connectivity/i })
      ).toBeInTheDocument();
      expect(screen.getByRole("option", { name: /wi-?fi/i })).toBeInTheDocument();
      expect(
        screen.getByRole("option", { name: /phone.*communication/i })
      ).toBeInTheDocument();
      expect(
        screen.getByRole("option", { name: /other \(ict\)/i })
      ).toBeInTheDocument();
    });
  });

  //  VALIDATION
  describe("Validation", () => {
    it("shows the incident title error and stays on the first question", async () => {
      const user = userEvent.setup();
      render(<IncidentReportForm />);

      await user.click(titleField());
      await user.keyboard("{Enter}");

      expect(screen.getByText(/incident title is required/i)).toBeInTheDocument();
      expect(counter()).toHaveTextContent("Question 1 of 5");
    });

    it("shows the subcategory error when Enter is pressed without a choice", async () => {
      const user = userEvent.setup();
      render(<IncidentReportForm />);

      await user.type(titleField(), TITLE_TEXT);
      await user.keyboard("{Enter}");

      screen.getByLabelText(/subcategory/i).focus();
      await user.keyboard("{Enter}");

      expect(
        screen.getByText(/please select a subcategory/i)
      ).toBeInTheDocument();
      expect(counter()).toHaveTextContent("Question 2 of 5");
    });

    it("shows the location error and does not advance", async () => {
      const user = userEvent.setup();
      render(<IncidentReportForm />);

      await user.type(titleField(), TITLE_TEXT);
      await user.keyboard("{Enter}");
      await user.selectOptions(
        screen.getByLabelText(/subcategory/i),
        "hardware"
      );

      await user.click(screen.getByLabelText(/^location/i));
      await user.keyboard("{Enter}");

      expect(screen.getByText(/location is required/i)).toBeInTheDocument();
      expect(counter()).toHaveTextContent("Question 3 of 5");
    });

    it("shows the description error and does not advance", async () => {
      const user = userEvent.setup();
      render(<IncidentReportForm />);

      await user.type(titleField(), TITLE_TEXT);
      await user.keyboard("{Enter}");
      await user.selectOptions(
        screen.getByLabelText(/subcategory/i),
        "hardware"
      );
      await user.type(screen.getByLabelText(/^location/i), "Room 12");
      await user.keyboard("{Enter}");

      await user.click(screen.getByLabelText(/^description/i));
      await user.keyboard("{Control>}{Enter}{/Control}");

      expect(screen.getByText(/description is required/i)).toBeInTheDocument();
      expect(counter()).toHaveTextContent("Question 4 of 5");
    });

    it("clears the error as soon as the answer is typed", async () => {
      const user = userEvent.setup();
      render(<IncidentReportForm />);

      await user.click(titleField());
      await user.keyboard("{Enter}");
      expect(screen.getByText(/incident title is required/i)).toBeInTheDocument();

      await user.type(titleField(), TITLE_TEXT);
      expect(
        screen.queryByText(/incident title is required/i)
      ).not.toBeInTheDocument();
    });

    it("uses the request wording for the title error in service mode", async () => {
      const user = userEvent.setup();
      render(<IncidentReportForm mode="service" />);

      expect(titleField("service")).toBeInTheDocument();

      await user.click(titleField("service"));
      await user.keyboard("{Enter}");

      expect(screen.getByText(/request title is required/i)).toBeInTheDocument();
    });
  });

  //  BACK BUTTON
  describe("Back button", () => {
    it("is not offered on the first question", () => {
      render(<IncidentReportForm />);

      expect(
        screen.queryByRole("button", { name: /^back$/i })
      ).not.toBeInTheDocument();
    });

    it("returns to the previous question with the answer still in place", async () => {
      const user = userEvent.setup();
      render(<IncidentReportForm />);

      await user.type(titleField(), TITLE_TEXT);
      await user.keyboard("{Enter}");
      await user.selectOptions(
        screen.getByLabelText(/subcategory/i),
        "hardware"
      );

      await user.click(screen.getByRole("button", { name: /^back$/i }));
      expect(screen.getByLabelText(/subcategory/i)).toHaveValue("hardware");

      await user.click(screen.getByRole("button", { name: /^back$/i }));
      expect(titleField()).toHaveValue(TITLE_TEXT);
      expect(counter()).toHaveTextContent("Question 1 of 5");
    });

    it("keeps the edited answer after moving forward again", async () => {
      const user = userEvent.setup();
      render(<IncidentReportForm />);

      await user.type(titleField(), "Original title");
      await user.keyboard("{Enter}");

      await user.click(screen.getByRole("button", { name: /^back$/i }));

      const title = titleField();
      expect(title).toHaveValue("Original title");

      await user.clear(title);
      await user.type(title, "Updated title");
      await user.keyboard("{Enter}");

      await user.selectOptions(
        screen.getByLabelText(/subcategory/i),
        "hardware"
      );
      await user.type(screen.getByLabelText(/^location/i), "Room 12");
      await user.keyboard("{Enter}");
      await user.type(screen.getByLabelText(/^description/i), DESCRIPTION_TEXT);
      await user.keyboard("{Control>}{Enter}{/Control}");
      await user.click(screen.getByRole("button", { name: /^review$/i }));

      const panel = screen.getByTestId("review-panel");
      expect(within(panel).getByText("Updated title")).toBeInTheDocument();
    });
  });

  //  ATTACHMENTS
  describe("Attachments", () => {
    it("lists every uploaded file with a remove button", async () => {
      const user = userEvent.setup();
      render(<IncidentReportForm />);

      await goToAttachments(user);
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
      render(<IncidentReportForm />);

      await goToAttachments(user);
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
      render(<IncidentReportForm />);

      await goToAttachments(user);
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
      const handleSubmit = vi.fn();
      render(<IncidentReportForm onSubmit={handleSubmit} />);

      await goToAttachments(user);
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
      const handleSubmit = vi.fn();
      render(<IncidentReportForm onSubmit={handleSubmit} />);

      await goToAttachments(user);
      await user.upload(screen.getByTestId("file-upload-input"), [
        new File(["photo"], "keep.png", { type: "image/png" }),
        new File(["receipt"], "drop.pdf", { type: "application/pdf" }),
      ]);
      await user.click(screen.getByRole("button", { name: /remove drop\.pdf/i }));

      await user.click(screen.getByRole("button", { name: /^review$/i }));
      await user.click(
        screen.getByRole("button", { name: /submit incident/i })
      );

      await waitFor(() => {
        expect(handleSubmit).toHaveBeenCalledTimes(1);
      });

      const submitted = handleSubmit.mock.calls[0][0] as {
        attachments: File[];
      };
      expect(submitted.attachments).toHaveLength(1);
      expect(submitted.attachments[0].name).toBe("keep.png");
    });
  });

  //  REVIEW SCREEN
  describe("Review screen", () => {
    it("shows every answer, the campus and the attachments", async () => {
      const user = userEvent.setup();
      render(<IncidentReportForm />);

      await goToAttachments(user);
      await user.upload(
        screen.getByTestId("file-upload-input"),
        new File(["photo"], "photo.png", { type: "image/png" })
      );
      await user.click(screen.getByRole("button", { name: /^review$/i }));

      const panel = await screen.findByTestId("review-panel");
      expect(within(panel).getByText(TITLE_TEXT)).toBeInTheDocument();
      expect(within(panel).getByText(/^hardware$/i)).toBeInTheDocument();
      expect(within(panel).getByText("Room 12")).toBeInTheDocument();
      expect(within(panel).getByText(DESCRIPTION_TEXT)).toBeInTheDocument();
      expect(
        within(panel).getByText("GreenHill Main Campus")
      ).toBeInTheDocument();
      expect(within(panel).getByText("photo.png")).toBeInTheDocument();

      expect(counter()).toHaveTextContent("Review Incident");
      expect(progressBar()).toHaveAttribute("aria-valuenow", "100");
    });

    it("says when no attachments were added", async () => {
      const user = userEvent.setup();
      render(<IncidentReportForm />);

      const panel = await goToReview(user);

      expect(within(panel).getByText(/no files attached/i)).toBeInTheDocument();
    });

    it("lets the user edit an answer and shows the update on review", async () => {
      const user = userEvent.setup();
      render(<IncidentReportForm />);

      await goToReview(user);

      await user.click(screen.getByRole("button", { name: /edit location/i }));
      const location = screen.getByLabelText(/^location/i);
      expect(location).toHaveValue("Room 12");

      await user.clear(location);
      await user.type(location, "Room 15");
      await user.keyboard("{Enter}");
      await user.keyboard("{Control>}{Enter}{/Control}");
      await user.click(screen.getByRole("button", { name: /^review$/i }));

      const panel = screen.getByTestId("review-panel");
      expect(within(panel).getByText("Room 15")).toBeInTheDocument();
      expect(within(panel).queryByText("Room 12")).not.toBeInTheDocument();
    });

    it("can step back from the review screen to the attachments question", async () => {
      const user = userEvent.setup();
      render(<IncidentReportForm />);

      await goToReview(user);
      await user.click(screen.getByRole("button", { name: /^back$/i }));

      expect(screen.getByTestId("file-upload-input")).toBeInTheDocument();
      expect(counter()).toHaveTextContent("Question 5 of 5");
    });
  });

  //  SUBMISSION
  describe("Submission", () => {
    it("submits the answers and shows the success popup", async () => {
      const user = userEvent.setup();
      const handleSubmit = vi.fn(
        () => ({ id: "GH-1001" } as unknown as Ticket)
      );
      render(<IncidentReportForm onSubmit={handleSubmit} />);

      await goToReview(user);
      await user.click(
        screen.getByRole("button", { name: /submit incident/i })
      );

      await waitFor(() => {
        expect(handleSubmit).toHaveBeenCalledTimes(1);
      });

      expect(handleSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          title: TITLE_TEXT,
          subcategory: "hardware",
          campus: "GreenHill Main Campus",
          location: "Room 12",
          description: DESCRIPTION_TEXT,
        })
      );

      expect(
        screen.getByText(/incident submitted successfully/i)
      ).toBeInTheDocument();
      expect(screen.getByText("GH-1001")).toBeInTheDocument();
    });

    it("submits with the request wording in service mode", async () => {
      const user = userEvent.setup();
      const handleSubmit = vi.fn();
      render(<IncidentReportForm mode="service" onSubmit={handleSubmit} />);

      const panel = await goToReview(user, {
        mode: "service",
        title: "Loan a laptop",
        subcategory: "device-loan",
        location: "Staff room",
        description: "Need a laptop for the week",
      });

      expect(counter()).toHaveTextContent("Review Request");
      expect(within(panel).getByText(/review your request/i)).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: /submit request/i }));

      await waitFor(() => {
        expect(handleSubmit).toHaveBeenCalledTimes(1);
      });
      expect(handleSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "Loan a laptop",
          subcategory: "device-loan",
        })
      );
    });

    it("resets to the first question after the success popup is closed", async () => {
      const user = userEvent.setup();
      render(<IncidentReportForm onSubmit={() => undefined} />);

      await goToReview(user);
      await user.click(
        screen.getByRole("button", { name: /submit incident/i })
      );

      await user.click(await screen.findByRole("button", { name: /^close$/i }));

      expect(counter()).toHaveTextContent("Question 1 of 5");
      expect(titleField()).toHaveValue("");
      expect(progressBar()).toHaveAttribute("aria-valuenow", "0");
    });
  });
});
