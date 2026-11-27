import type { ServiceFormField } from "./serviceFields";

/**
 * The grey hint inside a question's box, telling the person what to type.
 *
 * The backend's own `placeholder` for a question always wins, so a department
 * can word its own hints. Otherwise a hint is worked out from what the
 * question asks, so every question has one without the form holding a list of
 * services. The first matching rule below is used.
 */
const RULES: readonly [RegExp, string][] = [
  [/phone|contact number/, "e.g. 0772 123456"],
  [/username|e-?mail/, "e.g. name@greenhill.edu"],
  [/names of/, "e.g. Full names, separated by commas"],
  [/name and class|boarder.s name|student.s name/, "e.g. Jane Akello, Senior 2"],
  [/name and role/, "e.g. John Okello, Biology teacher"],
  [/dependant.s name|name of the swap partner|name as it should appear|whose document|person who|^name/, "e.g. Full name"],
  [/swap partner/, "e.g. Full name"],
  [/relationship/, "e.g. Spouse or child"],
  [/admission/, "e.g. 2024-0123"],
  [/^class|current role|job title|company/, "e.g. Senior 2 East, or the job title"],
  [/software name/, "e.g. Microsoft Office 2021"],
  [/device name|asset tag/, "e.g. Dell Latitude, tag GH-0231"],
  [/room or device/, "e.g. Computer Lab 2, or the device name"],
  [/folder or system/, "e.g. Finance shared drive"],
  [/camera/, "e.g. Main gate camera"],
  [/page or account/, "e.g. Admissions page, school Facebook page"],
  [/media outlets|channels/, "e.g. New Vision, Daily Monitor"],
  [/target audience|who receives|who it is for|audience/, "e.g. Parents of Primary 5 pupils"],
  [/dose|times/, "e.g. 5 ml twice a day, at 8 am and 6 pm"],
  [/event name|meeting name|trip or event|event or meeting|club or group|campaign goal/, "e.g. Annual Prize-Giving Day"],
  [/destination/, "e.g. Kampala Sports Club"],
  [/pickup|drop-off|where it goes|delivery/, "e.g. Main gate, or the full address"],
  [/room|building|venue|area|location|space|dormitory|where/, "e.g. Main Hall, or Science Block Room 2"],
  [/teacher|in charge|collecting|approved|addressed|staff member/, "e.g. Full name and role"],
  [/items and quantities|quantity of each|items needed|item needed|what will be stored|dietary|allerg|catering details/, "List each item or need, separated by commas"],
  [/reason|purpose|justification/, "Briefly explain why this is needed"],
  [/message|key messages|content to include|wording|topic|details|what is needed|what it is for|what the letter|what to change|work needed|what needs|what it relates/, "Describe it in a sentence or two"],
];

function lowerFirst(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1);
}

/** The hint for one question, or undefined when its input needs none. */
export function placeholderFor(field: ServiceFormField): string | undefined {
  if (field.placeholder) return field.placeholder;

  const type = field.type;
  // Dates, times, choices, files and ticks are picked, not typed.
  const typed = [
    "text",
    "textarea",
    "number",
    "integer",
    "decimal",
    "currency",
    "email",
    "tel",
    "phone",
    "url",
  ];
  if (!typed.includes(type)) return undefined;

  const label = field.label.trim().toLowerCase();
  if (["number", "integer", "decimal", "currency"].includes(type)) {
    if (/amount|cost|budget/.test(label)) return "e.g. 500000";
    if (/month/.test(label)) return "e.g. 6";
    return "e.g. 5";
  }
  if (type === "email") return "e.g. name@greenhill.edu";
  if (type === "tel" || type === "phone") return "e.g. 0772 123456";
  if (type === "url") return "e.g. https://";

  for (const [pattern, hint] of RULES) {
    if (pattern.test(label)) return hint;
  }
  const base = lowerFirst(field.label.trim().replace(/[?:.]+$/, ""));
  return type === "textarea"
    ? `Type ${base} here`
    : `Enter ${base}`;
}
