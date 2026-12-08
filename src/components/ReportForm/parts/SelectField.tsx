import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { ChevronDown } from "lucide-react";

export type SelectFieldProps = Omit<
  ComponentPropsWithoutRef<"select">,
  "className" | "children"
> & {
  /** Sits inside the left edge of the field, if the field wants one. */
  icon?: ReactNode;
  /** The options and optgroups of the dropdown. */
  children: ReactNode;
  /** Lets a variant keep its own width or spacing around the field. */
  wrapperClassName?: string;
};

/**
 * The one dropdown the report forms use: the browser's own arrow is replaced
 * by a chevron inside the field, the text never runs under it, and an icon
 * keeps its distance from the left border. Both variants share it so the look
 * cannot drift apart on phone, tablet or desktop.
 */
export function SelectField({
  icon,
  children,
  wrapperClassName,
  ...selectProps
}: SelectFieldProps) {
  return (
    <span
      className={[
        "select-field",
        "field-box",
        icon ? "select-field--icon" : "",
        wrapperClassName ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
      data-testid="select-field"
    >
      {icon && (
        <span className="select-field__icon" aria-hidden="true">
          {icon}
        </span>
      )}
      <select className="select-field__input" {...selectProps}>
        {children}
      </select>
      <span className="select-field__chevron" aria-hidden="true">
        <ChevronDown size={16} />
      </span>
    </span>
  );
}
