import type { Department } from '../../../data/departments';

interface CategoryGridProps {
  departments: Department[];
  onPick: (department: Department) => void;
  /**
   * The person is looking at a team (pointer over it, keyboard on it, a touch
   * began): a chance to start loading what its form needs.
   */
  onPreview?: (department: Department) => void;
}

/**
 * The 3x3 choice of teams. Cards carry the department icon, name and its
 * one-line description; the anonymous option is offered later, in the form.
 */
export function CategoryGrid({ departments, onPick, onPreview }: CategoryGridProps) {
  return (
    <div className="pr-cats">
      {departments.map((department) => {
        const Icon = department.icon;
        return (
          <button
            key={department.id}
            type="button"
            className="pr-cat"
            onClick={() => onPick(department)}
            onPointerEnter={() => onPreview?.(department)}
            onFocus={() => onPreview?.(department)}
            onTouchStart={() => onPreview?.(department)}
          >
            <span className="pr-ci" aria-hidden="true">
              <Icon className="pr-ico" />
            </span>
            <span className="pr-cat-text">
              <b>{department.name}</b>
              <span>{department.description || department.tagline}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
