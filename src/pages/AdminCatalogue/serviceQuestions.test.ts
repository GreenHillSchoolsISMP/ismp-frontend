import { describe, expect, it } from 'vitest';
import {
  collectServiceFieldErrors,
  getServiceFormFields,
} from '../../components/ReportForm/serviceFields';
import type { ServiceDto } from '../../api/types';
import {
  copyQuestions,
  formFieldsFromQuestions,
  hasProblems,
  kindOf,
  makeKey,
  newQuestion,
  questionsFromFormFields,
  validateQuestions,
  MAX_QUESTIONS,
  type Question,
} from './serviceQuestions';

/** Questions as the seed stores them: strings for choices, a minimum on numbers. */
const SEEDED = [
  { key: 'device_needed', label: 'Device needed', type: 'select', required: true,
    options: ['Laptop', 'Desktop', 'Tablet'] },
  { key: 'quantity', label: 'Quantity', type: 'number', required: true, min: 1 },
  { key: 'staff_start', label: 'Date the staff member starts', type: 'date', required: true },
  { key: 'event_start', label: 'Event start', type: 'datetime-local', required: true },
  { key: 'reason', label: 'Reason', type: 'textarea', required: false },
  { key: 'owned', label: 'Is a licence already owned', type: 'select', required: true,
    options: ['Yes', 'No'] },
  { key: 'name', label: 'Name', type: 'text', required: true },
];

describe('reading and saving questions already in the catalogue', () => {
  it('saves what it read without changing anything', () => {
    const questions = questionsFromFormFields(SEEDED);

    expect(formFieldsFromQuestions(questions)).toEqual(SEEDED);
  });

  it('keeps details the editor has no control for', () => {
    const odd = [
      { key: 'email', label: 'Email', type: 'email', required: true, max_length: 80 },
      { key: 'proof', label: 'Proof', type: 'file', required: false },
      { key: 'tools', label: 'Tools', type: 'multiselect', required: true, options: ['A', 'B'] },
      { key: 'cost', label: 'Cost', type: 'currency', required: true, min: 0, max: 900 },
      { key: 'pick', label: 'Pick', type: 'radio', required: true,
        options: [{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'Beta' }] },
    ];

    expect(formFieldsFromQuestions(questionsFromFormFields(odd))).toEqual(odd);
  });

  it('reads a question with no required flag as required, as the backend does', () => {
    const [question] = questionsFromFormFields([{ key: 'a', label: 'A', type: 'text' }]);

    expect(question.required).toBe(true);
  });

  it('skips anything that is not a usable question', () => {
    expect(questionsFromFormFields(null)).toEqual([]);
    expect(questionsFromFormFields('nope')).toEqual([]);
    expect(questionsFromFormFields([1, null, { label: 'No key' }, { key: 'ok', label: 'Ok' }])).toHaveLength(1);
  });

  it('knows which kind each saved type is', () => {
    expect(kindOf('text')).toBe('text');
    expect(kindOf('email')).toBe('text');
    expect(kindOf('textarea')).toBe('textarea');
    expect(kindOf('integer')).toBe('number');
    expect(kindOf('date')).toBe('date');
    expect(kindOf('datetime-local')).toBe('datetime');
    expect(kindOf('select', ['Hardcover', 'Paperback'])).toBe('dropdown');
    expect(kindOf('select', ['Yes', 'No'])).toBe('yesno');
    expect(kindOf('file')).toBe('other');
    expect(kindOf('multiselect')).toBe('other');
  });
});

describe('making a new question', () => {
  it('names an answer after the wording of its question', () => {
    expect(makeKey('Book title', new Set())).toBe('book_title');
    expect(makeKey("Student's name and class", new Set())).toBe('student_s_name_and_class');
    expect(makeKey('  What? ', new Set())).toBe('what');
    expect(makeKey('???', new Set())).toBe('question');
  });

  it('never gives two questions the same name', () => {
    const questions = ['Venue', 'Venue', 'Venue'].map((label) => ({ ...newQuestion('text'), label }));

    const keys = formFieldsFromQuestions(questions).map((field) => field.key);

    expect(keys).toEqual(['venue', 'venue_2', 'venue_3']);
  });

  it('keeps a saved question\'s name when its wording changes', () => {
    const [question] = questionsFromFormFields([{ key: 'quantity', label: 'Quantity', type: 'number', required: true }]);

    const [saved] = formFieldsFromQuestions([{ ...question, label: 'How many copies?' }]);

    // Answers already given to this question still belong to it.
    expect(saved.key).toBe('quantity');
    expect(saved.label).toBe('How many copies?');
  });

  it('does not take a name already used by a saved question', () => {
    const [saved] = questionsFromFormFields([{ key: 'venue', label: 'Old', type: 'text', required: true }]);
    const fresh = { ...newQuestion('text'), label: 'Venue' };

    const keys = formFieldsFromQuestions([saved, fresh]).map((field) => field.key);

    expect(keys).toEqual(['venue', 'venue_2']);
  });

  it('starts a number at zero so nobody asks for fewer than none', () => {
    const [field] = formFieldsFromQuestions([{ ...newQuestion('number'), label: 'Copies' }]);

    expect(field).toMatchObject({ type: 'number', min: 0 });
  });

  it('saves each kind in the form the backend understands', () => {
    const make = (kind: Parameters<typeof newQuestion>[0], extra: Partial<Question> = {}) => ({
      ...newQuestion(kind),
      label: `A ${kind}`,
      ...extra,
    });

    const fields = formFieldsFromQuestions([
      make('text', { placeholder: 'e.g. Sozaboy' }),
      make('textarea'),
      make('date'),
      make('datetime'),
      make('dropdown', { options: [' Hardcover ', '', 'Paperback'] }),
      make('yesno'),
    ]);

    expect(fields[0]).toMatchObject({ type: 'text', placeholder: 'e.g. Sozaboy', required: true });
    expect(fields[1].type).toBe('textarea');
    expect(fields[2].type).toBe('date');
    expect(fields[3].type).toBe('datetime-local');
    expect(fields[4]).toMatchObject({ type: 'select', options: ['Hardcover', 'Paperback'] });
    expect(fields[5]).toMatchObject({ type: 'select', options: ['Yes', 'No'] });
  });

  it('drops what a kind cannot use when the kind is changed', () => {
    const [number] = questionsFromFormFields([{ key: 'n', label: 'N', type: 'number', required: true, min: 1, max: 9 }]);

    const [asText] = formFieldsFromQuestions([{ ...number, kind: 'text' }]);
    expect(asText).not.toHaveProperty('min');
    expect(asText).not.toHaveProperty('max');
    expect(asText.type).toBe('text');

    // A hint only belongs in a box people type into.
    const [asDate] = formFieldsFromQuestions([{ ...number, kind: 'date', placeholder: 'x' }]);
    expect(asDate).not.toHaveProperty('placeholder');
  });

  it('keeps a saved dropdown\'s choices until they are edited', () => {
    const odd = [{ key: 'pick', label: 'Pick', type: 'select', required: true,
      options: [{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'Beta' }] }];
    const [question] = questionsFromFormFields(odd);

    expect(formFieldsFromQuestions([question])[0].options).toEqual(odd[0].options);

    const edited = { ...question, options: ['One', 'Two'], optionsEdited: true };
    expect(formFieldsFromQuestions([edited])[0].options).toEqual(['One', 'Two']);
  });
});

describe('checking questions before they are saved', () => {
  const ok = (extra: Partial<Question> = {}) => ({ ...newQuestion('text'), label: 'Venue', ...extra });

  it('accepts good questions', () => {
    expect(hasProblems(validateQuestions([ok(), ok({ label: 'Date', kind: 'date' })]))).toBe(false);
    expect(hasProblems(validateQuestions([]))).toBe(false);
  });

  it('needs wording for every question', () => {
    const blank = ok({ label: '   ' });

    const problems = validateQuestions([ok(), blank]);

    expect(problems.byQuestion[blank.uid]).toMatch(/write the question/i);
    expect(problems.overall).toMatch(/marked below/i);
  });

  it('needs two different choices for a dropdown', () => {
    const one = ok({ kind: 'dropdown', options: ['Only', '', ''] });
    const same = ok({ kind: 'dropdown', options: ['Red', 'red'] });
    const fine = ok({ kind: 'dropdown', options: ['Red', 'Blue'] });

    const problems = validateQuestions([one, same, fine]);

    expect(problems.byQuestion[one.uid]).toMatch(/at least two/i);
    expect(problems.byQuestion[same.uid]).toMatch(/different/i);
    expect(problems.byQuestion[fine.uid]).toBeUndefined();
  });

  it('leaves a saved dropdown alone', () => {
    const [saved] = questionsFromFormFields([
      { key: 'pick', label: 'Pick', type: 'select', required: true, options: [{ value: 'a', label: 'A' }] },
    ]);

    expect(hasProblems(validateQuestions([saved]))).toBe(false);
  });

  it('refuses more questions than a service may ask', () => {
    const many = Array.from({ length: MAX_QUESTIONS + 1 }, (_, index) => ok({ label: `Q${index}` }));

    expect(validateQuestions(many).overall).toMatch(/at most 30/);
  });
});

describe('copying questions', () => {
  it('gives the copies their own identity but the same content', () => {
    const original = questionsFromFormFields(SEEDED);

    const copy = copyQuestions(original);

    expect(copy.map((q) => q.uid)).not.toEqual(original.map((q) => q.uid));
    expect(formFieldsFromQuestions(copy)).toEqual(SEEDED);
    // Changing a copy does not change the original.
    copy[0].options.push('Phone');
    expect(original[0].options).not.toContain('Phone');
  });
});

describe('what is saved is what the request form asks', () => {
  const asService = (fields: unknown[]) => ({ form_fields: fields }) as ServiceDto;

  it('is drawn with the types, labels and choices that were set', () => {
    const questions = [
      { ...newQuestion('text'), label: 'Book title', placeholder: 'e.g. Sozaboy' },
      { ...newQuestion('number'), label: 'Copies' },
      { ...newQuestion('dropdown'), label: 'Format', options: ['Hardcover', 'Paperback'] },
      { ...newQuestion('yesno'), label: 'Urgent', required: false },
      { ...newQuestion('datetime'), label: 'Needed by' },
    ];

    const fields = getServiceFormFields(asService(formFieldsFromQuestions(questions)));

    expect(fields.map((f) => [f.label, f.type, f.required])).toEqual([
      ['Book title', 'text', true],
      ['Copies', 'number', true],
      ['Format', 'select', true],
      ['Urgent', 'select', false],
      ['Needed by', 'datetime-local', true],
    ]);
    expect(fields[0].placeholder).toBe('e.g. Sozaboy');
    expect(fields[2].options.map((o) => o.label)).toEqual(['Hardcover', 'Paperback']);
    expect(fields[3].options.map((o) => o.label)).toEqual(['Yes', 'No']);
  });

  it('is enforced the way it was set up', () => {
    const questions = [
      { ...newQuestion('text'), label: 'Book title' },
      { ...newQuestion('number'), label: 'Copies' },
      { ...newQuestion('dropdown'), label: 'Format', options: ['Hardcover', 'Paperback'] },
      { ...newQuestion('text'), label: 'Notes', required: false },
    ];
    const fields = getServiceFormFields(asService(formFieldsFromQuestions(questions)));

    // Required questions must be answered; an optional one may be left out.
    expect(Object.keys(collectServiceFieldErrors(fields, {}))).toEqual(['book_title', 'copies', 'format']);
    expect(
      collectServiceFieldErrors(fields, { book_title: 'Sozaboy', copies: 2, format: 'Paperback' })
    ).toEqual({});
    // A choice that is not on the list is refused, and so is a negative number.
    expect(
      collectServiceFieldErrors(fields, { book_title: 'x', copies: 2, format: 'Leather' })
    ).toHaveProperty('format');
    expect(
      collectServiceFieldErrors(fields, { book_title: 'x', copies: -1, format: 'Paperback' })
    ).toHaveProperty('copies');
  });
});
