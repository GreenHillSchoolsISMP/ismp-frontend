import type { ReactNode } from 'react';

interface ChipDropDownProps {
  id: string;
  open: boolean;
  className?: string;
  children: ReactNode;
}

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
