
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { IncidentReportForm } from "./IncidentReportForm";

describe("Incident Report Form", () => {
  afterEach(() => {
    cleanup();
  });

  //  SUBCATEGORY OPTIONS 
  describe("Subcategory dropdown", () => {
    it("renders the ICT subcategory options in the dropdown", () => {
      render(<IncidentReportForm />);

      const subcategorySelect = screen.getByLabelText(/subcategory/i);
      expect(subcategorySelect).toBeInTheDocument();

      expect(
        screen.getByRole("option", { name: /^hardware$/i })
      ).toBeInTheDocument();
      expect(
        screen.getByRole("option", { name: /^software$/i })
      ).toBeInTheDocument();
      expect(
        screen.getByRole("option", { name: /^network$/i })
      ).toBeInTheDocument();
      expect(
        screen.getByRole("option", { name: /^power$/i })
      ).toBeInTheDocument();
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
      expect(
        screen.getByRole("option", { name: /wi-?fi/i })
      ).toBeInTheDocument();
      expect(
        screen.getByRole("option", { name: /phone.*communication/i })
      ).toBeInTheDocument();
      expect(
        screen.getByRole("option", { name: /other \(ict\)/i })
      ).toBeInTheDocument();
    });
  });

  //  SUBMIT BUTTON ACTION 
  describe("Submit button", () => {
    it("shows validation errors when submitting an empty form", async () => {
      const user = userEvent.setup();
      render(<IncidentReportForm />);

      await user.click(
        screen.getByRole("button", { name: /submit incident/i })
      );

      await waitFor(() => {
        expect(
          screen.getByText(/incident title is required/i)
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

    it("calls onSubmit with the form data when all fields are valid", async () => {
      const user = userEvent.setup();
      const handleSubmit = vi.fn();

      render(<IncidentReportForm onSubmit={handleSubmit} />);

      await user.type(
        screen.getByLabelText(/incident type/i),
        "Bullying in hallway"
      );
      await user.selectOptions(
        screen.getByLabelText(/subcategory/i),
        "hardware"
      );
      await user.type(screen.getByLabelText(/location/i), "Hallway B");
      await user.type(
        screen.getByLabelText(/description/i),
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
            subcategory: "hardware",
            campus: "GreenHill Kibuli Campus",
            location: "Hallway B",
            description: "Older student pushed younger student",
          })
        );
      });
    });

    it("does not call onSubmit when required fields are missing", async () => {
      const user = userEvent.setup();
      const handleSubmit = vi.fn();

      render(<IncidentReportForm onSubmit={handleSubmit} />);

      // Filling in only some of the required fields
      await user.type(
        screen.getByLabelText(/incident type/i),
        "Playground fight"
      );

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
    const fillRequiredFields = async (user: ReturnType<typeof userEvent.setup>) => {
      await user.type(
        screen.getByLabelText(/incident type/i),
        "Broken projector"
      );
      await user.selectOptions(
        screen.getByLabelText(/subcategory/i),
        "hardware"
      );
      await user.type(screen.getByLabelText(/location/i), "Room 12");
      await user.type(
        screen.getByLabelText(/description/i),
        "The projector will not turn on"
      );
    };

    it("lists every uploaded file with a remove button", async () => {
      const user = userEvent.setup();
      render(<IncidentReportForm />);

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

      await user.upload(screen.getByTestId("file-upload-input"), [
        new File(["photo"], "keep.png", { type: "image/png" }),
        new File(["receipt"], "drop.pdf", { type: "application/pdf" }),
      ]);

      await user.click(
        screen.getByRole("button", { name: /remove drop\.pdf/i })
      );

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