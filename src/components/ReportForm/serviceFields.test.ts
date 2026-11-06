import { describe, expect, it } from "vitest";
import type { ServiceDto } from "../../api/types";
import {
  collectServiceFieldErrors,
  getServiceFormFields,
  serviceFieldInputType,
  serviceFieldValue,
} from "./serviceFields";

function serviceWithFields(form_fields: unknown[]): ServiceDto {
  return {
    id: 1,
    name: "Test service",
    description: "",
    category: 1,
    category_name: "",
    department: 1,
    department_name: "",
    approval_person: "",
    fulfilment_target: "",
    requirements: "",
    eligibility: "",
    requires_purchase: false,
    form_fields,
  } as ServiceDto;
}

describe("service form fields", () => {
  it("maps backend keys, defaults, option labels, and validation constraints", () => {
    const fields = getServiceFormFields(
      serviceWithFields([
        { name: "asset_tag", type: "text", min_length: 2, maxLength: 12 },
        {
          id: "equipment",
          label: "Equipment",
          type: "select",
          required: false,
          options: [
            { value: "laptop", label: "Laptop" },
            { key: "monitor", name: "Monitor" },
          ],
        },
      ])
    );

    expect(fields).toEqual([
      {
        key: "asset_tag",
        label: "Asset tag",
        type: "text",
        required: true,
        options: [],
        min: undefined,
        max: undefined,
        minLength: 2,
        maxLength: 12,
      },
      {
        key: "equipment",
        label: "Equipment",
        type: "select",
        required: false,
        options: [
          { value: "laptop", label: "Laptop" },
          { value: "monitor", label: "Monitor" },
        ],
        min: undefined,
        max: undefined,
        minLength: undefined,
        maxLength: undefined,
      },
    ]);
  });

  it("validates backend-required fields, numeric bounds, options, and list values", () => {
    const fields = getServiceFormFields(
      serviceWithFields([
        {
          key: "quantity",
          label: "Quantity",
          type: "integer",
          min: 1,
          max: 5,
        },
        {
          key: "equipment",
          type: "select",
          options: ["Laptop", "Monitor"],
        },
        {
          key: "accessories",
          type: "multiselect",
          options: ["Dock", "Mouse"],
        },
      ])
    );

    expect(
      collectServiceFieldErrors(fields, {
        quantity: 6.5,
        equipment: "Printer",
        accessories: ["Dock", "Keyboard"],
      })
    ).toEqual({
      quantity: "Quantity must be at most 5.",
      equipment: "Equipment must be one of the available options.",
      accessories: "Accessories contains an unavailable option.",
    });
  });

  it("maps date/time and fallback option inputs to backend-ready values", () => {
    const [dateField, listField, multiField] = getServiceFormFields(
      serviceWithFields([
        { key: "needed_at", type: "datetime" },
        { key: "choice", type: "radio", options: [] },
        { key: "items", type: "multiselect", options: [] },
      ])
    );

    expect(serviceFieldInputType(dateField.type)).toBe("datetime-local");
    expect(serviceFieldValue(listField, "free entry")).toBe("free entry");
    expect(serviceFieldValue(multiField, "first, second")).toEqual([
      "first",
      "second",
    ]);
  });
});
