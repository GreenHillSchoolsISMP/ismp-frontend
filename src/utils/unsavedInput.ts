/**
 * Whether the page holds input the user has typed and not handed in.
 *
 * A new version replaces the page with a reload, which would throw that input
 * away, so the update check asks this first and asks instead when the answer is
 * yes.
 *
 * The DOM alone cannot answer it. Every form in this app is controlled, so React
 * writes the state back into the field on each keystroke; that also moves the
 * starting value the field was built with, and a controlled field holding typed
 * text then looks untouched. So the edits are recorded as they happen: the
 * document-level listener installed by `trackUnsavedInput` remembers the fields
 * the user has edited, and forgets them once their form is submitted.
 */

const FIELD_SELECTOR = 'input, textarea, select';

/** Types the user cannot type into, so they never hold unsaved text. */
const UNTYPED_INPUT_TYPES = new Set([
  'button',
  'submit',
  'reset',
  'image',
  'hidden',
  'file',
]);

/** Fields the user has edited since the page was opened. */
const editedFields = new Set<Element>();

/**
 * Starts recording edits, and returns the function that stops it again.
 *
 * The listener sits on the document, in the capture phase, so every form in the
 * app is covered without any of them knowing about it, and so a form that stops
 * its own events still counts. Call it once, where the page starts asking
 * whether a reload is safe.
 */
export function trackUnsavedInput(scope: Document = document): () => void {
  const remember = (event: Event) => {
    const field = editableField(event.target);
    if (field) editedFields.add(field);
  };

  // A submitted form has been handed in: its fields are no longer at risk.
  const forget = (event: Event) => {
    const form = event.target;
    if (!(form instanceof Element)) return;
    for (const field of Array.from(editedFields)) {
      if (form.contains(field)) editedFields.delete(field);
    }
  };

  scope.addEventListener('input', remember, true);
  scope.addEventListener('change', remember, true);
  scope.addEventListener('submit', forget, true);

  return () => {
    scope.removeEventListener('input', remember, true);
    scope.removeEventListener('change', remember, true);
    scope.removeEventListener('submit', forget, true);
    editedFields.clear();
  };
}

/** Forgets every edit, for a route change that throws the open forms away. */
export function resetUnsavedInput(): void {
  editedFields.clear();
}

export function hasUnsavedInput(root: ParentNode = document): boolean {
  for (const field of Array.from(editedFields)) {
    // A field React has unmounted, or a form replaced by the next step, went
    // away with whatever was typed into it.
    if (!field.isConnected) {
      editedFields.delete(field);
      continue;
    }
    if (root instanceof Node && !root.contains(field)) continue;
    if (isTypeable(field)) return true;
  }

  // Fields no script controls are not recorded above, but their own value still
  // tells the story.
  for (const field of Array.from(root.querySelectorAll(FIELD_SELECTOR))) {
    if (isUnsaved(field)) return true;
  }

  return false;
}

function editableField(target: EventTarget | null): Element | null {
  if (!(target instanceof Element)) return null;
  const field = target.matches(FIELD_SELECTOR)
    ? target
    : target.closest(FIELD_SELECTOR);
  return field && isTypeable(field) ? field : null;
}

/** Whether the user can put text, or a tick, into this field at all. */
function isTypeable(field: Element): boolean {
  if (field.hasAttribute('disabled') || field.hasAttribute('readonly')) return false;

  if (field instanceof HTMLInputElement) {
    return !UNTYPED_INPUT_TYPES.has(field.type);
  }

  return field instanceof HTMLTextAreaElement || field instanceof HTMLSelectElement;
}

function isUnsaved(field: Element): boolean {
  if (!isTypeable(field)) return false;

  if (field instanceof HTMLInputElement) {
    // Ticking a box is a choice the user made, even though it holds no text.
    if (field.type === 'checkbox' || field.type === 'radio') {
      return field.checked !== field.defaultChecked;
    }
    return field.value !== field.defaultValue;
  }

  if (field instanceof HTMLTextAreaElement) {
    return field.value !== field.defaultValue;
  }

  if (field instanceof HTMLSelectElement) {
    // A select written in HTML marks the option it starts on; React writes its
    // choice as a value instead, leaving every option unmarked, so there is
    // nothing here to compare and only the recorded edit can tell.
    const defaults = Array.from(field.options).filter((option) => option.defaultSelected);
    if (defaults.length === 0) return false;
    // A multiple select has no single default index, so compare the choices.
    const chosen = Array.from(field.options).filter((option) => option.selected);
    return chosen.some((option) => !option.defaultSelected);
  }

  return false;
}