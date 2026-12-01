import { describe, expect, it } from "vitest";
import type { ServiceFormField } from "./serviceFields";
import { placeholderFor } from "./serviceFieldHints";

const field = (
  label: string,
  type = "text",
  extra: Partial<ServiceFormField> = {}
): ServiceFormField => ({
  key: label.toLowerCase().replace(/\W+/g, "_"),
  label,
  type,
  required: true,
  options: [],
  ...extra,
});

describe("placeholderFor", () => {
  it("uses the hint the backend gives for a question", () => {
    expect(
      placeholderFor(field("Venue", "text", { placeholder: "e.g. Hall B" }))
    ).toBe("e.g. Hall B");
  });

  it("gives a worked example fitted to the question", () => {
    expect(placeholderFor(field("Software name"))).toMatch(/Microsoft Office/);
    expect(placeholderFor(field("Student's name and class"))).toMatch(
      /Senior 2/
    );
    expect(placeholderFor(field("Venue"))).toMatch(/Main Hall/);
    expect(placeholderFor(field("Event name"))).toMatch(/Prize-Giving/);
    expect(placeholderFor(field("Contact phone number"))).toMatch(/0772/);
    expect(placeholderFor(field("Reason for the upgrade", "textarea"))).toMatch(
      /why this is needed/i
    );
  });

  it("suggests a figure for number questions", () => {
    expect(placeholderFor(field("Quantity", "number"))).toBe("e.g. 5");
    expect(placeholderFor(field("Amount", "number"))).toMatch(/\d/);
  });

  it("falls back to the question's own words", () => {
    expect(placeholderFor(field("Department"))).toBe("Enter department");
    expect(placeholderFor(field("Anything else?", "textarea"))).toBe(
      "Type anything else here"
    );
  });

  it("gives nothing for answers that are picked, not typed", () => {
    expect(placeholderFor(field("Start date", "date"))).toBeUndefined();
    expect(placeholderFor(field("Event start", "datetime-local"))).toBeUndefined();
    expect(placeholderFor(field("What is needed", "select"))).toBeUndefined();
    expect(placeholderFor(field("Doctor's note", "checkbox"))).toBeUndefined();
  });
});
