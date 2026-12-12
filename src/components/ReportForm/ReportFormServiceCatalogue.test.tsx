import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Laptop } from "lucide-react";
import { ReportForm } from "./ReportForm";
import type { Department } from "../../data/departments";
import type { IncidentFormData } from "./types";
import { installApiMock } from "../../test/apiMock";
import type {
  ServiceCategoryDto,
  ServiceDto,
  ServiceSubcategoryDto,
} from "../../api/types";
import {
  OTHER_SERVICE,
  OTHER_SUBCATEGORY,
} from "./serviceFields";

/**
 * The service request catalogue flow: department (the form's category chip),
 * subcategory, service (or "Other"), title (or typed), then the service's own
 * questions. The catalogue below is a small copy of the backend's shape.
 */

const SERVICE_CATEGORIES: ServiceCategoryDto[] = [
  { id: 71, name: "ICT Services", description: "", department: 1 },
];

const SUBCATEGORIES: Record<number, ServiceSubcategoryDto[]> = {
  71: [
    { id: 501, name: "Devices & Hardware", service_category: 71 },
    { id: 502, name: "Software & Access", service_category: 71 },
  ],
};

function service(
  id: number,
  name: string,
  subcategory: number | null,
  form_fields: unknown[] = []
): ServiceDto {
  return {
    id,
    name,
    description: "",
    category: 71,
    category_name: "ICT Services",
    department: 1,
    department_name: "ICT",
    approval_person: "",
    fulfilment_target: "",
    requirements: "",
    eligibility: "",
    requires_purchase: false,
    service_subcategory: subcategory,
    form_fields,
  } as ServiceDto;
}

const SERVICES: ServiceDto[] = [
  service(201, "New staff hardware provisioning", 501, [
    {
      key: "quantity",
      label: "Quantity",
      type: "number",
      required: true,
      min: 1,
    },
    { key: "notes", label: "Notes", type: "text", required: false },
  ]),
  service(202, "Computer systems and hardware upgrade", 501),
  service(203, "Software license / installation request", 502),
];

function install(
  overrides: Parameters<typeof installApiMock>[0] = {}
) {
  installApiMock({
    services: SERVICES,
    serviceCategories: SERVICE_CATEGORIES,
    serviceSubcategories: SUBCATEGORIES,
    ...overrides,
  });
}

function renderService(
  onSubmit?: (data: IncidentFormData) => Promise<string | void>
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <ReportForm departmentId="1" mode="service" onSubmit={onSubmit} />
    </QueryClientProvider>
  );
}

const subcategorySelect = () =>
  screen.getByRole("combobox", { name: /^subcategory/i });
const serviceSelect = () =>
  screen.getByRole("combobox", { name: /^service(?!\s+title)/i });
const nextButton = () => screen.getByRole("button", { name: /^next$/i });

function optionTexts(select: HTMLElement) {
  return within(select)
    .getAllByRole("option")
    .map((option) => option.textContent);
}

async function pickSubcategory(
  user: ReturnType<typeof userEvent.setup>,
  id: string
) {
  await waitFor(() =>
    expect(
      within(subcategorySelect()).getByRole("option", {
        name: (_name, el) => (el as HTMLOptionElement).value === id,
      })
    ).toBeInTheDocument()
  );
  await user.selectOptions(subcategorySelect(), id);
}

async function pickService(
  user: ReturnType<typeof userEvent.setup>,
  id: string
) {
  await waitFor(() =>
    expect(
      within(serviceSelect()).getByRole("option", {
        name: (_name, el) => (el as HTMLOptionElement).value === id,
      })
    ).toBeInTheDocument()
  );
  await user.selectOptions(serviceSelect(), id);
}

/** Picks the first listed title of the chosen service. */
async function pickFirstTitle(user: ReturnType<typeof userEvent.setup>) {
  const titleSelect = (await screen.findByRole("combobox", {
    name: /^service title/i,
  })) as HTMLSelectElement;
  await waitFor(() =>
    expect(Array.from(titleSelect.options).some((o) => o.value)).toBe(true)
  );
  const first = Array.from(titleSelect.options).find((o) => o.value)!;
  await user.selectOptions(titleSelect, first.value);
  if (first.value.startsWith("__")) {
    await user.type(
      screen.getByRole("textbox", { name: /^your service title/i }),
      "A typed title"
    );
  }
}

/** The request is read back before it is sent: confirm it from the review. */
async function confirmReview(user: ReturnType<typeof userEvent.setup>) {
  const review = await screen.findByRole("dialog", {
    name: /review your request/i,
  });
  await user.click(
    within(review).getByRole("button", { name: /submit request/i })
  );
}

async function finishRequest(user: ReturnType<typeof userEvent.setup>) {
  await user.click(nextButton());
  await waitFor(() =>
    expect(
      screen.getByRole("option", { name: /Greenhill Kibuli/i })
    ).toBeInTheDocument()
  );
  await user.selectOptions(
    screen.getByRole("combobox", { name: /^campus/i }),
    "1"
  );
  await waitFor(() =>
    expect(
      screen.getByRole("option", {
        name: "Greenhill Academy Primary - Kibuli",
      })
    ).toBeInTheDocument()
  );
  await user.selectOptions(
    screen.getByRole("combobox", { name: /^school/i }),
    "2"
  );
  await user.click(nextButton());
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("Service request catalogue — subcategory step", () => {
  it("loads the subcategories and offers no services until one is chosen", async () => {
    install();
    renderService();

    await waitFor(() =>
      expect(optionTexts(subcategorySelect())).toEqual([
        "Select a subcategory",
        "Devices & Hardware",
        "Software & Access",
        "Other",
      ])
    );
    // No subcategory yet: the service list waits.
    expect(serviceSelect()).toBeDisabled();
    expect(optionTexts(serviceSelect())).toEqual(["Select a subcategory first"]);
  });

  it("lists only the services of the chosen subcategory, plus Other", async () => {
    install();
    const user = userEvent.setup();
    renderService();

    await pickSubcategory(user, "501");
    expect(optionTexts(serviceSelect())).toEqual([
      "Select a service",
      "New staff hardware provisioning",
      "Computer systems and hardware upgrade",
      "Other",
    ]);

    await pickSubcategory(user, "502");
    expect(optionTexts(serviceSelect())).toEqual([
      "Select a service",
      "Software license / installation request",
      "Other",
    ]);
  });

  it("skips the subcategory step when the department has none", async () => {
    install({ serviceSubcategories: {} });
    renderService();

    await waitFor(() =>
      expect(optionTexts(serviceSelect())).toContain(
        "New staff hardware provisioning"
      )
    );
    expect(
      screen.queryByRole("combobox", { name: /^subcategory/i })
    ).not.toBeInTheDocument();
    // Every service is offered at once.
    expect(optionTexts(serviceSelect())).toEqual([
      "Select a service",
      "New staff hardware provisioning",
      "Computer systems and hardware upgrade",
      "Software license / installation request",
      "Other",
    ]);
  });

  it("asks for a subcategory before the form can move on", async () => {
    install();
    const user = userEvent.setup();
    renderService();
    await waitFor(() =>
      expect(optionTexts(subcategorySelect())).toHaveLength(4)
    );

    await user.click(nextButton());
    expect(
      await screen.findByText("Please select a subcategory")
    ).toBeInTheDocument();
  });
});

describe("Service request catalogue — resetting downstream choices", () => {
  it("clears the service and title when the subcategory changes", async () => {
    install();
    const user = userEvent.setup();
    renderService();

    await pickSubcategory(user, "501");
    await pickService(user, "201");
    await pickFirstTitle(user);
    expect(serviceSelect()).toHaveValue("201");

    await pickSubcategory(user, "502");
    expect(serviceSelect()).toHaveValue("");
    // No service chosen, so the title list asks for one first.
    const titleSelect = screen.getByRole("combobox", { name: /^service title/i });
    expect(titleSelect).toHaveValue("");
    expect(
      within(titleSelect).getByRole("option", { name: "Select a service first" })
    ).toBeInTheDocument();
  });

  it("clears the title and answers when the service changes", async () => {
    install();
    const user = userEvent.setup();
    renderService();

    await pickSubcategory(user, "501");
    await pickService(user, "201");
    await pickFirstTitle(user);
    await pickService(user, "202");

    expect(
      screen.getByRole("combobox", { name: /^service title/i })
    ).toHaveValue("");
  });
});

describe("Service request catalogue — Other service", () => {
  it("shows a field for the service and requires it to be filled", async () => {
    install();
    const user = userEvent.setup();
    renderService();

    await pickSubcategory(user, "501");
    await user.selectOptions(serviceSelect(), OTHER_SERVICE);

    const typed = screen.getByRole("textbox", { name: /the service you need/i });
    expect(typed).toBeInTheDocument();

    // The title becomes a plain text box: a typed service has no listed titles.
    expect(
      screen.queryByRole("combobox", { name: /^service title/i })
    ).not.toBeInTheDocument();
    await user.type(
      screen.getByRole("textbox", { name: /^your service title/i }),
      "Projector for the hall"
    );

    await user.click(nextButton());
    expect(
      await screen.findByText("Enter the service you need")
    ).toBeInTheDocument();

    await user.type(typed, "Hall projector hire");
    await user.click(nextButton());
    expect(
      await screen.findByRole("combobox", { name: /^campus/i })
    ).toBeInTheDocument();
  });

  it("submits the typed service name and the department, with no listed service", async () => {
    install();
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue("SRV-1");
    renderService(onSubmit);

    await pickSubcategory(user, "502");
    await user.selectOptions(serviceSelect(), OTHER_SERVICE);
    await user.type(
      screen.getByRole("textbox", { name: /the service you need/i }),
      "  Hall projector hire  "
    );
    await user.type(
      screen.getByRole("textbox", { name: /^your service title/i }),
      "Projector for the hall"
    );
    await finishRequest(user);
    await user.type(
      screen.getByRole("textbox", { name: /^description/i }),
      "Needed for the prize-giving ceremony"
    );
    await user.click(screen.getByRole("button", { name: /submit request/i }));
    await confirmReview(user);

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    const sent = onSubmit.mock.calls[0][0] as IncidentFormData;
    expect(sent.category).toBe(OTHER_SERVICE);
    expect(sent.service_other).toBe("Hall projector hire");
    expect(sent.subcategory).toBe("502");
    expect(sent.department).toBe("1");
    expect(sent.title).toBe("Projector for the hall");
    expect(sent.school).toBe("2");
  });
});

describe("Service request catalogue — listed service", () => {
  it("submits the chosen subcategory, service, title and answers without a location", async () => {
    install();
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue("SRV-2");
    renderService(onSubmit);

    await pickSubcategory(user, "501");
    await pickService(user, "201");
    await pickFirstTitle(user);
    await finishRequest(user);

    // No step asks for a location.
    expect(
      screen.queryByRole("textbox", { name: /^location/i })
    ).not.toBeInTheDocument();

    // The service's questions come next; the required one blocks the step.
    await user.click(nextButton());
    expect(await screen.findByText("Quantity is required.")).toBeInTheDocument();

    // The optional question may stay empty.
    await user.type(screen.getByLabelText(/quantity/i), "3");
    await user.click(nextButton());

    await user.type(
      screen.getByRole("textbox", { name: /^description/i }),
      "Three laptops for the new teachers"
    );
    await user.click(screen.getByRole("button", { name: /submit request/i }));
    await confirmReview(user);
    expect(onSubmit).toHaveBeenCalledTimes(1);

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    const sent = onSubmit.mock.calls[0][0] as IncidentFormData;
    expect(sent.category).toBe("201");
    expect(sent.subcategory).toBe("501");
    expect(sent.department).toBe("1");
    expect(sent.service_other).toBe("");
    expect(sent.service_details).toEqual({ quantity: 3 });
    expect(sent.location).toBe("");
  });
});

const ICT_DEPARTMENT: Department = {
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

function renderServiceWith(props: {
  onSubmit?: (data: IncidentFormData) => Promise<string | void>;
  onBack?: () => void;
  department?: Department;
}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <ReportForm departmentId="1" mode="service" {...props} />
    </QueryClientProvider>
  );
}

/** A service with `count` required text questions, to make the form long. */
function manyQuestions(count: number) {
  return Array.from({ length: count }, (_, index) => ({
    key: `q${index + 1}`,
    label: `Question ${index + 1}`,
    type: "text",
    required: true,
  }));
}

async function reachDescription(
  user: ReturnType<typeof userEvent.setup>,
  serviceId = "202"
) {
  await pickSubcategory(user, "501");
  await pickService(user, serviceId);
  await pickFirstTitle(user);
  await finishRequest(user);
}

describe("Service request form — steps", () => {
  it("shows a service-specific hint in the description box", async () => {
    install();
    const user = userEvent.setup();
    renderService();
    await reachDescription(user);

    const description = screen.getByRole("textbox", { name: /^description/i });
    expect(description).toHaveAttribute(
      "placeholder",
      expect.stringMatching(/what you need/i)
    );
    expect(description.getAttribute("placeholder")).not.toMatch(
      /what happened/i
    );
  });

  it("keeps a short service to three steps", async () => {
    install();
    const user = userEvent.setup();
    renderService();
    await reachDescription(user, "202");

    const stepper = screen.getByRole("navigation", { name: /form steps/i });
    expect(within(stepper).getAllByRole("listitem")).toHaveLength(3);
  });

  it("gives a long list of questions pages of its own, a few at a time", async () => {
    install({
      services: [service(301, "Marketing campaign", 501, manyQuestions(7))],
    });
    const user = userEvent.setup();
    renderService();

    await pickSubcategory(user, "501");
    await pickService(user, "301");
    await pickFirstTitle(user);
    await finishRequest(user);

    // Request, Where & when, three pages of questions, Description.
    const stepper = screen.getByRole("navigation", { name: /form steps/i });
    expect(within(stepper).getAllByRole("listitem")).toHaveLength(6);

    // First page: questions 1 to 3 only, and no description yet.
    expect(screen.getByLabelText(/^question 1/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^question 3/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/^question 4/i)).not.toBeInTheDocument();
    expect(
      screen.queryByRole("textbox", { name: /^description/i })
    ).not.toBeInTheDocument();

    // A page cannot be left while one of its questions is unanswered.
    await user.click(nextButton());
    expect(await screen.findByText("Question 1 is required.")).toBeInTheDocument();
    expect(screen.queryByLabelText(/^question 4/i)).not.toBeInTheDocument();

    for (const label of [/^question 1/i, /^question 2/i, /^question 3/i]) {
      await user.type(screen.getByLabelText(label), "answer");
    }
    await user.click(nextButton());
    expect(await screen.findByLabelText(/^question 4/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/^question 1/i)).not.toBeInTheDocument();
  });
});

describe("Service request form — hints and times in the questions", () => {
  it("guides each question with a hint and asks for times with AM or PM", async () => {
    install({
      services: [
        service(401, "Software license / installation request", 502, [
          { key: "software_name", label: "Software name", type: "text", required: true },
          { key: "number_of_computers", label: "Number of computers", type: "number", required: true },
          { key: "why", label: "Reason", type: "textarea", required: true },
          { key: "start", label: "Event start", type: "datetime-local", required: true },
        ]),
      ],
    });
    const user = userEvent.setup();
    renderService();

    await pickSubcategory(user, "502");
    await pickService(user, "401");
    await pickFirstTitle(user);
    await finishRequest(user);

    // First page: software name and number of computers.
    expect(screen.getByLabelText(/^software name/i)).toHaveAttribute(
      "placeholder",
      expect.stringMatching(/Microsoft Office/)
    );
    expect(screen.getByLabelText(/^number of computers/i)).toHaveAttribute(
      "placeholder",
      "e.g. 5"
    );
    await user.type(screen.getByLabelText(/^software name/i), "Adobe Acrobat");
    await user.type(screen.getByLabelText(/^number of computers/i), "4");
    await user.click(nextButton());

    // Second page: the long answer box counts double, so it moves here.
    expect(await screen.findByLabelText(/^reason/i)).toHaveAttribute(
      "placeholder",
      expect.stringMatching(/why this is needed/i)
    );

    // The time question is a date plus hour, minute and AM/PM.
    expect(await screen.findByLabelText("Event start: AM or PM")).toBeInTheDocument();
    expect(screen.getByLabelText("Event start: hour")).toBeDisabled();
  });
});

describe("Service request form — review before sending", () => {
  async function fillShortRequest(user: ReturnType<typeof userEvent.setup>) {
    await reachDescription(user, "202");
    await user.type(
      screen.getByRole("textbox", { name: /^description/i }),
      "Upgrade the memory in the staff room computers"
    );
    await user.click(screen.getByRole("button", { name: /submit request/i }));
  }

  it("reads the request back with Edit, Cancel and Submit, and sends nothing yet", async () => {
    install();
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue("SRV-3");
    renderServiceWith({ onSubmit, department: ICT_DEPARTMENT });
    await fillShortRequest(user);

    const review = await screen.findByRole("dialog", {
      name: /review your request/i,
    });
    for (const name of [/^edit$/i, /^cancel$/i, /submit request/i]) {
      expect(within(review).getByRole("button", { name })).toBeInTheDocument();
    }
    expect(
      within(review).getByText("Computer systems and hardware upgrade")
    ).toBeInTheDocument();
    expect(within(review).getByText("Devices & Hardware")).toBeInTheDocument();
    // The team is called Category here; "Department" is a backend word.
    expect(within(review).getByText("Category")).toBeInTheDocument();
    expect(within(review).queryByText("Department")).not.toBeInTheDocument();
    expect(
      within(review).getByText("Upgrade the memory in the staff room computers")
    ).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("goes back to the form with every answer kept when Edit is pressed", async () => {
    install();
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue("SRV-4");
    renderServiceWith({ onSubmit });
    await fillShortRequest(user);

    const review = await screen.findByRole("dialog", {
      name: /review your request/i,
    });
    await user.click(within(review).getByRole("button", { name: /^edit$/i }));

    await waitFor(() =>
      expect(
        screen.queryByRole("dialog", { name: /review your request/i })
      ).not.toBeInTheDocument()
    );
    expect(screen.getByRole("textbox", { name: /^description/i })).toHaveValue(
      "Upgrade the memory in the staff room computers"
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("leaves the form without sending when Cancel is pressed", async () => {
    install();
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue("SRV-5");
    const onBack = vi.fn();
    renderServiceWith({ onSubmit, onBack });
    await fillShortRequest(user);

    const review = await screen.findByRole("dialog", {
      name: /review your request/i,
    });
    await user.click(within(review).getByRole("button", { name: /^cancel$/i }));

    expect(onBack).toHaveBeenCalledTimes(1);
    expect(onSubmit).not.toHaveBeenCalled();
  });
});


describe("Service request catalogue — Other subcategory", () => {
  it("goes straight to a typed service and a typed title", async () => {
    install();
    const user = userEvent.setup();
    renderService();

    await pickSubcategory(user, OTHER_SUBCATEGORY);

    // There are no listed services, so the service is typed in.
    expect(serviceSelect()).toBeDisabled();
    expect((serviceSelect() as HTMLSelectElement).value).toBe(OTHER_SERVICE);
    expect(
      screen.getByRole("textbox", { name: /the service you need/i })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("combobox", { name: /^service title/i })
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("textbox", { name: /^your service title/i })
    ).toBeInTheDocument();
  });

  it("sends the typed service with no subcategory", async () => {
    install();
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue("SRV-3");
    renderService(onSubmit);

    await pickSubcategory(user, OTHER_SUBCATEGORY);
    await user.type(
      screen.getByRole("textbox", { name: /the service you need/i }),
      "Sign language interpreter"
    );
    await user.type(
      screen.getByRole("textbox", { name: /^your service title/i }),
      "Interpreter for the assembly"
    );
    await finishRequest(user);
    await user.type(
      screen.getByRole("textbox", { name: /^description/i }),
      "A guest speaker who is deaf is visiting on Friday"
    );
    await user.click(screen.getByRole("button", { name: /submit request/i }));

    // The review says the subcategory is Other.
    const review = await screen.findByRole("dialog", { name: /review your request/i });
    expect(within(review).getByText("Subcategory")).toBeInTheDocument();
    expect(within(review).getByText("Other")).toBeInTheDocument();
    await user.click(within(review).getByRole("button", { name: /submit request/i }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    const sent = onSubmit.mock.calls[0][0] as IncidentFormData;
    expect(sent.category).toBe(OTHER_SERVICE);
    expect(sent.service_other).toBe("Sign language interpreter");
    expect(sent.subcategory).toBe("");
    expect(sent.department).toBe("1");
  });

  it("returns to the listed services when a real subcategory is chosen again", async () => {
    install();
    const user = userEvent.setup();
    renderService();

    await pickSubcategory(user, OTHER_SUBCATEGORY);
    await pickSubcategory(user, "501");

    expect(serviceSelect()).toBeEnabled();
    expect(optionTexts(serviceSelect())).toContain("New staff hardware provisioning");
    expect(
      screen.queryByRole("textbox", { name: /the service you need/i })
    ).not.toBeInTheDocument();
  });
});

const QUESTION_SERVICE = service(204, "Waste and recycling", 501, [
  {
    key: "waste_type",
    label: "Type of waste",
    type: "select",
    required: true,
    options: ["General", "Garden", "Other"],
  },
  {
    key: "items",
    label: "Items",
    type: "multiselect",
    required: true,
    options: ["Paper", "Plastic"],
  },
]);

async function reachQuestions(user: ReturnType<typeof userEvent.setup>) {
  await pickSubcategory(user, "501");
  await pickService(user, "204");
  await pickFirstTitle(user);
  await finishRequest(user);
}

describe("Service request catalogue — Other in a question", () => {
  const withQuestions = () =>
    install({ services: [...SERVICES, QUESTION_SERVICE] });

  it("adds one Other to a dropdown, even when the catalogue listed its own", async () => {
    withQuestions();
    const user = userEvent.setup();
    renderService();
    await reachQuestions(user);

    const select = await screen.findByLabelText(/type of waste/i);
    expect(optionTexts(select)).toEqual([
      "Select an option",
      "General",
      "Garden",
      "Other",
    ]);
  });

  it("opens a box for the person's own answer and requires it", async () => {
    withQuestions();
    const user = userEvent.setup();
    renderService();
    await reachQuestions(user);

    const select = await screen.findByLabelText(/type of waste/i);
    expect(screen.queryByLabelText(/type of waste: type your answer/i)).not.toBeInTheDocument();
    await user.selectOptions(select, "Other");
    const typed = screen.getByLabelText(/type of waste: type your answer/i);

    // The multi-choice is answered, so only the empty Other blocks the step.
    await user.click(screen.getByRole("checkbox", { name: "Paper" }));
    await user.click(nextButton());
    expect(
      await screen.findByText(/type your answer for "other" in type of waste/i)
    ).toBeInTheDocument();

    await user.type(typed, "Old chalkboards");
    await user.click(nextButton());
    expect(
      await screen.findByRole("textbox", { name: /^description/i })
    ).toBeInTheDocument();
  });

  it("sends the typed answers as Other: text, for a dropdown and a tick-list", async () => {
    withQuestions();
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue("SRV-4");
    renderService(onSubmit);
    await reachQuestions(user);

    await user.selectOptions(await screen.findByLabelText(/type of waste/i), "Other");
    await user.type(
      screen.getByLabelText(/type of waste: type your answer/i),
      "Old chalkboards"
    );
    await user.click(screen.getByRole("checkbox", { name: "Plastic" }));
    await user.click(screen.getByRole("checkbox", { name: "Other" }));
    await user.type(screen.getByLabelText(/items: type your answer/i), "Cardboard");
    await user.click(nextButton());

    await user.type(
      screen.getByRole("textbox", { name: /^description/i }),
      "Clearing out the old store room"
    );
    await user.click(screen.getByRole("button", { name: /submit request/i }));
    await confirmReview(user);

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    const sent = onSubmit.mock.calls[0][0] as IncidentFormData;
    expect(sent.service_details).toEqual({
      waste_type: "Other: Old chalkboards",
      items: ["Plastic", "Other: Cardboard"],
    });
  });
});
