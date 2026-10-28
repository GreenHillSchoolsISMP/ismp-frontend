/**
 * How long the form waits after a dropdown answer before walking from part 1
 * to part 2 by itself. A choice is a whole answer, so the wait is short.
 */
export const PART_MOVE_DELAY_MS = 300;

/**
 * How long typing must pause before the form walks to part 2 by itself, so a
 * title only counts as finished once the person has stopped typing.
 */
export const PART_MOVE_TYPING_DELAY_MS = 800;

/** The wait before the automatic move, after an answer of the given kind. */
export function moveDelay(answered: "dropdown" | "typing"): number {
  return answered === "dropdown"
    ? PART_MOVE_DELAY_MS
    : PART_MOVE_TYPING_DELAY_MS;
}
