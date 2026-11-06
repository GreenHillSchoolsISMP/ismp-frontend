import type { ReactNode } from 'react';

interface ChipDropDownProps {
  /** Id the chip that opens it points at with aria-controls. */
  id: string;
  open: boolean;
  /** Extra class on the card, for panels with their own surface. */
  className?: string;
  children: ReactNode;
}

/**
 * A panel that opens in place under the start screen chips. Shut, it takes no
 * space and stays out of the tab order, so the chips read as a closed menu.
 */
export function ChipDropDown({ id, open, className, children }: ChipDropDownProps) {
  return (
    <div
      id={id}
      className={`pr-drop${open ? ' open' : ''}`}
      aria-hidden={!open}
      inert={!open}
    >
      <div className="pr-drop-clip">
        <div className={`pr-drop-card${className ? ` ${className}` : ''}`}>
          {children}
        </div>
      </div>
    </div>
  );
}
