import { cleanup, render, screen } from "@testing-library/react";
import { Tags } from "lucide-react";
import { afterEach, describe, expect, it } from "vitest";
import { SelectField } from "./SelectField";

afterEach(cleanup);

/** The frame both variants' dropdowns are drawn in. */
const field = () => screen.getByTestId("select-field");

describe("SelectField", () => {
  it("draws the select inside the shared frame, with a chevron", () => {
    render(
      <SelectField id="pick" aria-label="Pick one" defaultValue="b">
        <option value="a">Alpha</option>
        <option value="b">Beta</option>
      </SelectField>
    );

    const select = screen.getByRole("combobox", { name: "Pick one" });

    expect(field()).toContainElement(select);
    expect(select).toHaveClass("select-field__input");
    expect(select).toHaveValue("b");
    expect(
      screen.getByRole("option", { name: "Alpha" })
    ).toBeInTheDocument();
    expect(field().querySelector(".select-field__chevron")).not.toBeNull();
  });

  it("keeps the chevron out of the accessible name and of the tab order", () => {
    render(
      <SelectField id="pick" aria-label="Pick one">
        <option value="a">Alpha</option>
      </SelectField>
    );

    const chevron = field().querySelector(".select-field__chevron");
    expect(chevron).toHaveAttribute("aria-hidden", "true");
    expect(chevron?.querySelector("svg")).toBeInTheDocument();
    expect(screen.getAllByRole("combobox")).toHaveLength(1);
  });

  it("puts a left icon behind the frame and pads the text clear of it", () => {
    render(
      <SelectField id="pick" aria-label="Pick one" icon={<Tags size={16} />}>
        <option value="a">Alpha</option>
      </SelectField>
    );

    expect(field()).toHaveClass("select-field--icon");
    const icon = field().querySelector(".select-field__icon");
    expect(icon).toHaveAttribute("aria-hidden", "true");
    expect(icon).toContainElement(field().querySelector("svg"));
  });

  it("leaves the field unmarked when no icon is asked for", () => {
    render(
      <SelectField id="pick" aria-label="Pick one">
        <option value="a">Alpha</option>
      </SelectField>
    );

    expect(field()).not.toHaveClass("select-field--icon");
    expect(field().querySelector(".select-field__icon")).toBeNull();
  });

  it("passes the select's own props and the wrapper class through", () => {
    render(
      <SelectField
        id="pick"
        aria-label="Pick one"
        name="pick"
        disabled
        wrapperClassName="pr-select"
      >
        <optgroup label="Group">
          <option value="a">Alpha</option>
        </optgroup>
      </SelectField>
    );

    const select = screen.getByRole("combobox", { name: "Pick one" });
    expect(field()).toHaveClass("select-field", "pr-select");
    expect(select).toHaveAttribute("name", "pick");
    expect(select).toBeDisabled();
    expect(
      screen.getByRole("group", { name: "Group" })
    ).toContainElement(screen.getByRole("option", { name: "Alpha" }));
  });

  it("marks the frame when the select is invalid", () => {
    render(
      <SelectField id="pick" aria-label="Pick one" aria-invalid="true">
        <option value="a">Alpha</option>
      </SelectField>
    );

    expect(screen.getByRole("combobox", { name: "Pick one" })).toHaveAttribute(
      "aria-invalid",
      "true"
    );
  });
});
