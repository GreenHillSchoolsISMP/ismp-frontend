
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
        screen.getByLabelText(/incident type or title/i),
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
            campus: "GreenHill Main Campus",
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
        screen.getByLabelText(/incident type or title/i),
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
});