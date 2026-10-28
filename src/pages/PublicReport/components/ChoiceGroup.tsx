export interface ChoiceOption<T extends string> {
  value: T;
  label: string;
}

interface ChoiceGroupProps<T extends string> {
  /** The section name, announced with the group and shown above it. */
  legend: string;
  /** Shared by the radios in this group, so the browser treats them as one. */
  name: string;
  value: T;
  options: readonly ChoiceOption<T>[];
  onChange: (value: T) => void;
}

/**
 * One setting with a handful of answers, as real radios: the arrow keys move
 * between the answers and a screen reader reads the group by its legend.
 */
export function ChoiceGroup<T extends string>({
  legend,
  name,
  value,
  options,
  onChange,
}: ChoiceGroupProps<T>) {
  return (
    <fieldset className="pr-choice">
      <legend className="pr-set-h">{legend}</legend>
      <div className="pr-choice-opts">
        {options.map((option) => (
          <label key={option.value} className="pr-choice-opt">
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
            />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
