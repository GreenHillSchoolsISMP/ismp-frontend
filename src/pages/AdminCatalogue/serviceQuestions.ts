/**
 * The questions a service asks, as an administrator edits them, and how they are
 * stored: the backend keeps them as a list of small objects on the service
 * (`form_fields`). The request form draws that list as it is, so what is saved
 * here is what people are asked.
 *
 * Questions already in the catalogue come from the seed and may carry details
 * this editor has no control for (a minimum, a longer type name). Those are kept
 * exactly as they were, so editing one question never changes another, and
 * opening a service and saving it again changes nothing.
 */

export type QuestionKind =
  | 'text'
  | 'textarea'
  | 'number'
  | 'date'
  | 'datetime'
  | 'dropdown'
  | 'yesno'
  /** A saved type this editor cannot change (file, tick-boxes...): kept as it is. */
  | 'other';

/** The kinds an administrator can choose, in the order they are offered. */
export const KIND_CHOICES: readonly { kind: Exclude<QuestionKind, 'other'>; label: string }[] = [
  { kind: 'text', label: 'Short answer' },
  { kind: 'textarea', label: 'Long answer' },
  { kind: 'number', label: 'Number' },
  { kind: 'date', label: 'Date' },
  { kind: 'datetime', label: 'Date and time' },
  { kind: 'dropdown', label: 'Dropdown (choose one)' },
  { kind: 'yesno', label: 'Yes or no' },
];

/** The most questions one service may ask (the backend refuses more). */
export const MAX_QUESTIONS = 30;
const MAX_LABEL_LENGTH = 200;
const MAX_HINT_LENGTH = 200;

export interface Question {
  /** Only for the editor, to tell questions apart while they are moved around. */
  uid: string;
  /** The name an answer is stored under; empty until a new question is saved. */
  key: string;
  label: string;
  kind: QuestionKind;
  required: boolean;
  /** The grey hint inside the box (typed answers only). */
  placeholder: string;
  /** The choices of a dropdown, one per entry. */
  options: string[];
  /** Everything else the saved question had (a minimum, a maximum...). */
  extras: Record<string, unknown>;
  /** The saved type, kept while the kind stays the one it maps to. */
  originalType?: string;
  /** The choices as saved, kept until the administrator edits them. */
  originalOptions?: unknown[];
  optionsEdited: boolean;
}

const TEXT_TYPES = ['text', 'string', 'email', 'tel', 'phone', 'url'];
const NUMBER_TYPES = ['number', 'integer', 'decimal', 'currency'];
const DATETIME_TYPES = ['datetime', 'datetime-local'];
const SELECT_TYPES = ['select', 'dropdown', 'radio'];

/** Properties this editor owns; the rest are kept as they were. */
const OWNED = new Set(['key', 'name', 'id', 'label', 'type', 'required', 'placeholder', 'options']);

let counter = 0;
const nextUid = () => `question-${(counter += 1)}`;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function optionText(option: unknown): string | null {
  if (typeof option === 'string') return option;
  if (typeof option === 'number') return String(option);
  return null;
}

/** The kind a saved type and choice list stand for. */
export function kindOf(type: string, options: unknown[] = []): QuestionKind {
  const lower = type.toLowerCase();
  if (TEXT_TYPES.includes(lower)) return 'text';
  if (lower === 'textarea') return 'textarea';
  if (NUMBER_TYPES.includes(lower)) return 'number';
  if (lower === 'date') return 'date';
  if (DATETIME_TYPES.includes(lower)) return 'datetime';
  if (SELECT_TYPES.includes(lower)) {
    const texts = options.map(optionText);
    return texts.length === 2 && texts[0] === 'Yes' && texts[1] === 'No' ? 'yesno' : 'dropdown';
  }
  return 'other';
}

/** A new, empty question of one kind. */
export function newQuestion(kind: Exclude<QuestionKind, 'other'> = 'text'): Question {
  return {
    uid: nextUid(),
    key: '',
    label: '',
    kind,
    required: true,
    placeholder: '',
    options: kind === 'dropdown' ? ['', ''] : [],
    // People cannot ask for fewer than none.
    extras: kind === 'number' ? { min: 0 } : {},
    optionsEdited: true,
  };
}

/** Reads a service's saved questions into the editor. Anything odd is kept. */
export function questionsFromFormFields(raw: unknown): Question[] {
  if (!Array.isArray(raw)) return [];

  return raw.flatMap((entry): Question[] => {
    if (!isRecord(entry)) return [];
    const key = [entry.key, entry.name, entry.id].find(
      (value): value is string => typeof value === 'string' && value.trim() !== ''
    );
    if (!key) return [];

    const type = typeof entry.type === 'string' && entry.type.trim() ? entry.type.trim() : 'text';
    const savedOptions = Array.isArray(entry.options) ? entry.options : [];
    const kind = kindOf(type, savedOptions);
    const extras = Object.fromEntries(
      Object.entries(entry).filter(([name]) => !OWNED.has(name))
    );

    return [
      {
        uid: nextUid(),
        key: key.trim(),
        label: typeof entry.label === 'string' ? entry.label : key,
        kind,
        // A question with no flag counts as required, as the backend reads it.
        required: entry.required === undefined ? true : Boolean(entry.required),
        placeholder: typeof entry.placeholder === 'string' ? entry.placeholder : '',
        options: savedOptions.map(optionText).filter((text): text is string => text !== null),
        extras,
        originalType: type,
        originalOptions: savedOptions,
        optionsEdited: false,
      },
    ];
  });
}

/** A copy of questions for another service, as new entries in the editor. */
export function copyQuestions(source: readonly Question[]): Question[] {
  return source.map((question) => ({
    ...question,
    uid: nextUid(),
    options: [...question.options],
    extras: { ...question.extras },
  }));
}

/** "Book title" becomes "book_title": the name an answer is saved under. */
export function makeKey(label: string, taken: ReadonlySet<string>): string {
  const base =
    label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 60) || 'question';
  let key = base;
  for (let n = 2; taken.has(key); n += 1) key = `${base}_${n}`;
  return key;
}

function savedType(question: Question): string {
  const original = question.originalType;
  const keeps = (list: string[]) => original && list.includes(original.toLowerCase());
  switch (question.kind) {
    case 'text':
      return keeps(TEXT_TYPES) ? (original as string) : 'text';
    case 'textarea':
      return 'textarea';
    case 'number':
      return keeps(NUMBER_TYPES) ? (original as string) : 'number';
    case 'date':
      return 'date';
    case 'datetime':
      return keeps(DATETIME_TYPES) ? (original as string) : 'datetime-local';
    case 'dropdown':
    case 'yesno':
      return keeps(SELECT_TYPES) ? (original as string) : 'select';
    case 'other':
      return original ?? 'text';
  }
}

/**
 * The questions as the backend stores them. New questions are given a key made
 * from their wording; existing ones keep theirs, so answers already given to a
 * question still belong to it after its wording is improved.
 */
export function formFieldsFromQuestions(questions: readonly Question[]): Record<string, unknown>[] {
  const taken = new Set(questions.map((question) => question.key).filter(Boolean));

  return questions.map((question) => {
    let key = question.key;
    if (!key) {
      key = makeKey(question.label, taken);
      taken.add(key);
    }

    const field: Record<string, unknown> = {
      key,
      label: question.label.trim(),
      type: savedType(question),
      required: question.required,
      ...question.extras,
    };

    if (question.kind === 'dropdown') {
      field.options =
        !question.optionsEdited && question.originalOptions
          ? question.originalOptions
          : question.options.map((text) => text.trim()).filter(Boolean);
    } else if (question.kind === 'yesno') {
      field.options = ['Yes', 'No'];
    } else if (question.kind === 'other' && question.originalOptions?.length) {
      field.options = question.originalOptions;
    }

    // A minimum or a maximum only means something for a number.
    if (question.kind !== 'number') {
      delete field.min;
      delete field.max;
    }

    const hint = question.placeholder.trim();
    if (hint && ['text', 'textarea', 'number'].includes(question.kind)) field.placeholder = hint;

    return field;
  });
}

export interface QuestionProblems {
  /** What is wrong with a particular question, by its uid. */
  byQuestion: Record<string, string>;
  /** What is wrong with the list as a whole. */
  overall: string;
}

/** Everything that must be put right before the questions can be saved. */
export function validateQuestions(questions: readonly Question[]): QuestionProblems {
  const byQuestion: Record<string, string> = {};

  for (const question of questions) {
    const label = question.label.trim();
    if (!label) {
      byQuestion[question.uid] = 'Write the question people will see.';
      continue;
    }
    if (label.length > MAX_LABEL_LENGTH) {
      byQuestion[question.uid] = `Keep the question under ${MAX_LABEL_LENGTH} characters.`;
      continue;
    }
    if (question.placeholder.trim().length > MAX_HINT_LENGTH) {
      byQuestion[question.uid] = `Keep the hint under ${MAX_HINT_LENGTH} characters.`;
      continue;
    }
    // Choices matter only when they are being written (a saved list is kept).
    if (question.kind === 'dropdown' && (question.optionsEdited || !question.originalOptions)) {
      const choices = question.options.map((text) => text.trim()).filter(Boolean);
      if (choices.length < 2) {
        byQuestion[question.uid] = 'Give at least two choices, one per line.';
      } else if (new Set(choices.map((text) => text.toLowerCase())).size !== choices.length) {
        byQuestion[question.uid] = 'Each choice must be different.';
      }
    }
  }

  const overall =
    questions.length > MAX_QUESTIONS
      ? `A service can ask at most ${MAX_QUESTIONS} questions.`
      : Object.keys(byQuestion).length > 0
        ? 'Put right the questions marked below, then save.'
        : '';

  return { byQuestion, overall };
}

/** True when something must be put right before the questions can be saved. */
export function hasProblems(problems: QuestionProblems): boolean {
  return problems.overall !== '' || Object.keys(problems.byQuestion).length > 0;
}
