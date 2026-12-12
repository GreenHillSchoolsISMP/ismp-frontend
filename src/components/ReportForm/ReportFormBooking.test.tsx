import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReportForm } from "./ReportForm";
import { installApiMock } from "../../test/apiMock";
import type { ServiceCategoryDto, ServiceDto, ServiceSubcategoryDto } from "../../api/types";

const checkBookingAvailability = vi.hoisted(() => vi.fn());
vi.mock("../../api/bookingAvailability", () => ({ checkBookingAvailability }));

/**
 * A bus booking asks which bus and when it leaves and returns. Once those are
 * known the form asks the server whether the bus is free: a bus that is booked
 * cannot be asked for, and other waiting requests are only a warning.
 */

const CATEGORIES: ServiceCategoryDto[] = [{ id: 71, name: "Transport", description: "", department: 1 }];
const SUBCATEGORIES: Record<number, ServiceSubcategoryDto[]> = {
  71: [{ id: 501, name: "Trips", service_category: 71 }],
};
const BUS_SERVICE = {
  id: 301,
  name: "School bus booking",
  description: "",
  category: 71,
  category_name: "Transport",
  department: 1,
  department_name: "Transport",
  approval_person: "",
  fulfilment_target: "",
  requirements: "",
  eligibility: "",
  requires_purchase: false,
  service_subcategory: 501,
  form_fields: [
    { key: "which_bus", label: "Which bus", type: "select", required: true, options: ["Large bus", "Coaster"] },
    { key: "departure", label: "Departure", type: "datetime-local", required: true },
    { key: "return", label: "Return", type: "datetime-local", required: true },
  ],
} as unknown as ServiceDto;

const TAKEN = {
  checked: true,
  status: "taken",
  message: "Large bus is already booked from Dec 4, 2099, 6:00 AM to Dec 4, 2099, 10:00 PM. It is next free from Dec 4, 2099, 10:30 PM. Please choose another time or option.",
};
const WAITING = {
  checked: true,
  status: "waiting",
  waiting: 2,
  message: "2 other requests are waiting for Large bus around those times.",
};
const FREE = { checked: true, status: "free" };

const nextButton = () => screen.getByRole("button", { name: /^next$/i });

async function reachBusQuestions(user: ReturnType<typeof userEvent.setup>) {
  const subcategory = await screen.findByRole("combobox", { name: /^subcategory/i });
  await waitFor(() => expect(within(subcategory).getByRole("option", { name: "Trips" })).toBeInTheDocument());
  await user.selectOptions(subcategory, "501");
  const service = screen.getByRole("combobox", { name: /^service(?!\s+title)/i });
  await waitFor(() => expect(within(service).getByRole("option", { name: "School bus booking" })).toBeInTheDocument());
  await user.selectOptions(service, "301");
  const title = (await screen.findByRole("combobox", { name: /^service title/i })) as HTMLSelectElement;
  await waitFor(() => expect(Array.from(title.options).some((o) => o.value)).toBe(true));
  const first = Array.from(title.options).find((o) => o.value)!;
  await user.selectOptions(title, first.value);
  if (first.value.startsWith("__")) {
    await user.type(screen.getByRole("textbox", { name: /^your service title/i }), "Class field trip");
  }
  await user.click(nextButton());
  await waitFor(() => expect(screen.getByRole("option", { name: /Greenhill Kibuli/i })).toBeInTheDocument());
  await user.selectOptions(screen.getByRole("combobox", { name: /^campus/i }), "1");
  await waitFor(() => expect(screen.getByRole("option", { name: "Greenhill Academy Primary - Kibuli" })).toBeInTheDocument());
  await user.selectOptions(screen.getByRole("combobox", { name: /^school/i }), "2");
  await user.click(nextButton());
}

async function fillBus(user: ReturnType<typeof userEvent.setup>) {
  await user.selectOptions(await screen.findByLabelText(/which bus/i), "Large bus");
  fireEvent.change(screen.getByLabelText("Departure: date"), { target: { value: "2099-12-04" } });
  fireEvent.change(screen.getByLabelText("Return: date"), { target: { value: "2099-12-05" } });
}

function renderService() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <ReportForm departmentId="1" mode="service" onSubmit={vi.fn()} />
    </QueryClientProvider>
  );
}

beforeEach(() => {
  installApiMock({ services: [BUS_SERVICE], serviceCategories: CATEGORIES, serviceSubcategories: SUBCATEGORIES });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  checkBookingAvailability.mockReset();
});

describe("Booking a bus on the request form", () => {
  it("says the bus is booked and when it is next free, and will not go on", async () => {
    checkBookingAvailability.mockResolvedValue(TAKEN);
    const user = userEvent.setup();
    renderService();
    await reachBusQuestions(user);

    await fillBus(user);

    const alert = await screen.findByTestId("booking-taken");
    expect(alert).toHaveTextContent(/Large bus is already booked from Dec 4, 2099, 6:00 AM/);
    expect(alert).toHaveTextContent(/next free from Dec 4, 2099, 10:30 PM/);
    expect(checkBookingAvailability).toHaveBeenCalledWith(
      expect.objectContaining({
        service: 301,
        campus: 1,
        details: expect.objectContaining({ which_bus: "Large bus", departure: "2099-12-04T09:00", return: "2099-12-05T09:00" }),
      }),
      expect.anything()
    );

    await user.click(nextButton());
    expect(screen.queryByRole("textbox", { name: /^description/i })).not.toBeInTheDocument();
    expect(screen.getByTestId("booking-taken")).toBeInTheDocument();
  });

  it("only warns when other requests are waiting, and lets the person go on", async () => {
    checkBookingAvailability.mockResolvedValue(WAITING);
    const user = userEvent.setup();
    renderService();
    await reachBusQuestions(user);

    await fillBus(user);

    expect(await screen.findByTestId("booking-waiting")).toHaveTextContent(/2 other requests are waiting/);
    await user.click(nextButton());
    expect(await screen.findByRole("textbox", { name: /^description/i })).toBeInTheDocument();
  });

  it("shows nothing when the bus is free, and lets the person go on", async () => {
    checkBookingAvailability.mockResolvedValue(FREE);
    const user = userEvent.setup();
    renderService();
    await reachBusQuestions(user);

    await fillBus(user);
    await waitFor(() => expect(checkBookingAvailability).toHaveBeenCalled());

    expect(screen.queryByTestId("booking-taken")).not.toBeInTheDocument();
    expect(screen.queryByTestId("booking-waiting")).not.toBeInTheDocument();
    await user.click(nextButton());
    expect(await screen.findByRole("textbox", { name: /^description/i })).toBeInTheDocument();
  });

  it("carries on as normal when the check cannot be made", async () => {
    checkBookingAvailability.mockRejectedValue(new Error("offline"));
    const user = userEvent.setup();
    renderService();
    await reachBusQuestions(user);

    await fillBus(user);
    await waitFor(() => expect(checkBookingAvailability).toHaveBeenCalled());

    await user.click(nextButton());
    expect(await screen.findByRole("textbox", { name: /^description/i })).toBeInTheDocument();
  });
});
