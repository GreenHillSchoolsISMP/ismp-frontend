import { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DateTimeAmPm } from "./DateTimeAmPm";

function Harness({
  initial = "",
  onValue,
}: {
  initial?: string;
  onValue?: (value: string) => void;
}) {
  const [value, setValue] = useState(initial);
  return (
    <DateTimeAmPm
      id="when"
      groupLabel="Start"
      value={value}
      min="2026-11-27T10:00"
      clearable
      onChange={(next) => {
        setValue(next);
        onValue?.(next);
      }}
    />
  );
}

const dateBox = () => screen.getByLabelText("Start: date");
const hour = () => screen.getByLabelText("Start: hour");
const minute = () => screen.getByLabelText("Start: minute");
const period = () => screen.getByLabelText("Start: AM or PM");

afterEach(cleanup);

describe("DateTimeAmPm", () => {
  it("keeps the time boxes locked until a date is chosen", () => {
    render(<Harness />);

    expect(hour()).toBeDisabled();
    expect(minute()).toBeDisabled();
    expect(period()).toBeDisabled();
  });

  it("opens the date picker when the field area or date input is clicked", () => {
    render(<Harness />);
    const showPicker = vi.fn();
    Object.defineProperty(dateBox(), "showPicker", { value: showPicker });

    fireEvent.click(dateBox().parentElement!);
    fireEvent.click(dateBox());

    expect(showPicker).toHaveBeenCalledTimes(2);
  });

  it("starts a chosen date at 9:00 AM and shows it", () => {
    const seen = vi.fn();
    render(<Harness onValue={seen} />);

    fireEvent.change(dateBox(), { target: { value: "2026-12-01" } });

    expect(seen).toHaveBeenLastCalledWith("2026-12-01T09:00");
    expect(hour()).toHaveValue("9");
    expect(minute()).toHaveValue("00");
    expect(period()).toHaveValue("AM");
  });

  it("turns a 12-hour time with PM into the 24-hour value", async () => {
    const user = userEvent.setup();
    const seen = vi.fn();
    render(<Harness onValue={seen} />);
    fireEvent.change(dateBox(), { target: { value: "2026-12-01" } });

    await user.selectOptions(hour(), "3");
    await user.selectOptions(minute(), "45");
    await user.selectOptions(period(), "PM");

    expect(seen).toHaveBeenLastCalledWith("2026-12-01T15:45");
  });

  it("treats 12 PM as noon and 12 AM as midnight", async () => {
    const user = userEvent.setup();
    const seen = vi.fn();
    render(<Harness initial="2026-12-01T09:00" onValue={seen} />);

    await user.selectOptions(hour(), "12");
    await user.selectOptions(period(), "PM");
    expect(seen).toHaveBeenLastCalledWith("2026-12-01T12:00");

    await user.selectOptions(period(), "AM");
    expect(seen).toHaveBeenLastCalledWith("2026-12-01T00:00");
  });

  it("reads an afternoon value back as hour, minute and PM", () => {
    render(<Harness initial="2026-12-01T17:05" />);

    expect(dateBox()).toHaveValue("2026-12-01");
    expect(hour()).toHaveValue("5");
    expect(minute()).toHaveValue("05");
    expect(period()).toHaveValue("PM");
  });

  it("limits the date to today or later, and can be cleared", async () => {
    const user = userEvent.setup();
    const seen = vi.fn();
    render(<Harness initial="2026-12-01T17:05" onValue={seen} />);

    expect(dateBox()).toHaveAttribute("min", "2026-11-27");

    await user.click(screen.getByRole("button", { name: "Clear Start" }));
    expect(seen).toHaveBeenLastCalledWith("");
    expect(dateBox()).toHaveValue("");
    expect(hour()).toBeDisabled();
  });
});
