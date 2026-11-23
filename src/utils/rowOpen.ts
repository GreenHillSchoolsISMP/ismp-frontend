import type { KeyboardEvent, MouseEvent } from 'react';

/** Clicks on these keep their own meaning and never open the row. */
const OWN_CLICK = 'a, button, input, select, textarea, label, [role="button"], [data-no-row-open]';

/**
 * Makes a whole table row open its ticket. Spread it on the `<tr>`:
 *
 *     <tr {...rowOpen(() => open(id))}>
 *
 * A click on a button, link or field inside the row does what it always did.
 * The row can be focused and opened with Enter or Space, so it works without a
 * mouse. The `data-row-open` mark is what the stylesheet uses for the pointer
 * and the hover colour.
 */
export function rowOpen(onOpen: () => void) {
  return {
    'data-row-open': 'true',
    tabIndex: 0,
    onClick: (event: MouseEvent<HTMLElement>) => {
      const target = event.target as HTMLElement;
      if (target.closest(OWN_CLICK)) return;
      onOpen();
    },
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
      if (event.target !== event.currentTarget) return;
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        onOpen();
      }
    },
  } as const;
}
