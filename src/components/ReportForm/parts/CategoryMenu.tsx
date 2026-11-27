import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { departmentsForFlow, type Department, type Flow } from '../../../data/departments';
import {
  LOAD_ERROR_MESSAGE,
  useDepartments,
} from '../../../hooks/useCatalogue';

export interface CategoryMenuProps {
  /**
   * Class names of the two variants' existing pill, so the chip keeps the look
   * it had before it became a button.
   */
  chipClassName: string;
  labelClassName: string;
  valueClassName: string;
  /** The department whose name fills the chip. */
  current?: Department | null;
  /** Called with the department the person picked. */
  onPick: (department: Department) => void;
  /** Accessible name of the list of departments. */
  listLabel?: string;
  /** Offer only the departments that are in this flow. */
  flow?: Flow;
}

/**
 * The "Category <department>" chip. Pressing it opens the same list of
 * departments the category screen offers, and the arrow keys, Home/End, Enter
 * and Escape work the list like any other listbox.
 */
export function CategoryMenu({
  chipClassName,
  labelClassName,
  valueClassName,
  current,
  onPick,
  listLabel = 'Departments',
  flow,
}: CategoryMenuProps) {
  // The ids are sent back to the API, so the display-only fallback catalogue is
  // never offered here.
  const {
    departments: allDepartments,
    isLoading,
    isError,
    refetch,
  } = useDepartments({
    allowFallback: false,
  });
  const departments = flow
    ? departmentsForFlow(allDepartments, flow)
    : allDepartments;
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const wrapRef = useRef<HTMLDivElement>(null);
  const chipRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const listId = `${useId()}-departments`;

  const selectedIndex = departments.findIndex(
    (department) => department.id === current?.id
  );

  const close = (returnFocus = true) => {
    setOpen(false);
    if (returnFocus) chipRef.current?.focus();
  };

  const openList = () => {
    setActiveIndex(selectedIndex >= 0 ? selectedIndex : 0);
    setOpen(true);
  };

  // The list takes the keyboard as soon as it opens.
  useEffect(() => {
    if (open) listRef.current?.focus();
  }, [open]);

  // A tap anywhere else puts the list away.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (wrapRef.current?.contains(event.target as Node)) return;
      setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  const pick = (department: Department | undefined) => {
    if (!department) return;
    close();
    if (department.id === current?.id) return;
    onPick(department);
  };

  const handleListKeyDown = (event: ReactKeyboardEvent<HTMLUListElement>) => {
    const last = departments.length - 1;
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        setActiveIndex((index) => Math.min(index + 1, Math.max(last, 0)));
        break;
      case 'ArrowUp':
        event.preventDefault();
        setActiveIndex((index) => Math.max(index - 1, 0));
        break;
      case 'Home':
        event.preventDefault();
        setActiveIndex(0);
        break;
      case 'End':
        event.preventDefault();
        setActiveIndex(Math.max(last, 0));
        break;
      case 'Enter':
      case ' ':
        event.preventDefault();
        pick(departments[activeIndex]);
        break;
      case 'Escape':
        event.preventDefault();
        event.stopPropagation();
        close();
        break;
      case 'Tab':
        setOpen(false);
        break;
      default:
        break;
    }
  };

  return (
    <div className="cat-pick" ref={wrapRef}>
      <button
        type="button"
        ref={chipRef}
        className={`cat-pick__chip ${chipClassName}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        title="Change category"
        onClick={() => (open ? close() : openList())}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
          event.preventDefault();
          openList();
        }}
      >
        <span className={labelClassName}>Category</span>{' '}
        <span className={valueClassName}>
          {current?.name ?? (isLoading ? 'Loading…' : 'Choose category')}
        </span>
        <ChevronDown className="cat-pick__chevron" size={14} aria-hidden="true" />
      </button>

      {open && (
        <ul
          className="cat-pick__list"
          id={listId}
          role="listbox"
          aria-label={listLabel}
          aria-activedescendant={
            departments.length > 0 ? `${listId}-${activeIndex}` : undefined
          }
          tabIndex={-1}
          ref={listRef}
          onKeyDown={handleListKeyDown}
        >
          {isError ? (
            <li className="cat-pick__error" role="alert">
              <p>{LOAD_ERROR_MESSAGE}</p>
              <button
                type="button"
                className="cat-pick__retry"
                onClick={() => refetch()}
              >
                Try again
              </button>
            </li>
          ) : null}
          {!isError && departments.length === 0 && (
            <li className="cat-pick__empty" role="presentation">
              {isLoading ? 'Loading…' : 'No departments available'}
            </li>
          )}
          {departments.map((department, index) => (
            <li
              key={department.id}
              id={`${listId}-${index}`}
              className="cat-pick__option"
              role="option"
              aria-selected={department.id === current?.id}
              data-active={index === activeIndex}
              onClick={() => pick(department)}
              onMouseEnter={() => setActiveIndex(index)}
            >
              <span>{department.name}</span>
              {department.id === current?.id && (
                <Check size={14} aria-hidden="true" />
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
