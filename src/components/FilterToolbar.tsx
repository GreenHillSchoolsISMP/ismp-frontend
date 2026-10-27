import { useId, useState } from 'react';
import { MAX_NAME_LENGTH } from '../utils/savedFilters';

export interface FilterSelect {
  key: string;
  label: string;
  /** Text for the "no filter" choice, e.g. "All priorities". */
  allLabel: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}

interface FilterToolbarProps {
  /** Prefix for test ids, so two toolbars can sit on one page. */
  scope: string;
  searchLabel: string;
  searchPlaceholder: string;
  search: string;
  onSearchChange: (value: string) => void;
  selects: FilterSelect[];
  escalatedOnly: boolean;
  onEscalatedChange: (value: boolean) => void;
  /** True when any filter is set; enables Clear and Save. */
  isFiltered: boolean;
  onClear: () => void;
  savedNames: string[];
  onApplySaved: (name: string) => void;
  onSaveFilter: (name: string) => void;
  onDeleteFilter: (name: string) => void;
  resultCount: number;
  onExport: () => void;
}

export const FilterToolbar = ({
  scope,
  searchLabel,
  searchPlaceholder,
  search,
  onSearchChange,
  selects,
  escalatedOnly,
  onEscalatedChange,
  isFiltered,
  onClear,
  savedNames,
  onApplySaved,
  onSaveFilter,
  onDeleteFilter,
  resultCount,
  onExport,
}: FilterToolbarProps) => {
  const uid = useId();
  const [saveName, setSaveName] = useState('');
  const [selectedSaved, setSelectedSaved] = useState('');

  return (
    <div className="gh-toolbar" data-testid={`${scope}-toolbar`}>
      <div className="gh-toolbar-row">
        <input
          type="search"
          className="gh-toolbar-search"
          data-testid={`${scope}-search`}
          aria-label={searchLabel}
          placeholder={searchPlaceholder}
          value={search}
          onChange={(event) => onSearchChange(event.currentTarget.value)}
        />
        <button
          type="button"
          className="gh-btn-primary"
          data-testid={`${scope}-export`}
          disabled={resultCount === 0}
          onClick={onExport}
        >
          Export CSV ({resultCount})
        </button>
      </div>

      <div className="gh-toolbar-row">
        {selects.map((select) => (
          <span key={select.key} className="gh-toolbar-field">
            <label className="gh-sr-only" htmlFor={`${uid}-${select.key}`}>{select.label}</label>
            <select
              id={`${uid}-${select.key}`}
              className="gh-select"
              data-testid={`${scope}-filter-${select.key}`}
              value={select.value}
              onChange={(event) => select.onChange(event.currentTarget.value)}
            >
              <option value="all">{select.allLabel}</option>
              {select.options.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </span>
        ))}

        <label className="gh-toolbar-check">
          <input
            type="checkbox"
            data-testid={`${scope}-escalated`}
            checked={escalatedOnly}
            onChange={(event) => onEscalatedChange(event.currentTarget.checked)}
          />
          Escalated only
        </label>

        <button
          type="button"
          className="gh-btn-outline"
          data-testid={`${scope}-clear`}
          disabled={!isFiltered}
          onClick={onClear}
        >
          Clear filters
        </button>
      </div>

      <div className="gh-toolbar-row">
        <label className="gh-sr-only" htmlFor={`${uid}-saved`}>Saved filters</label>
        <select
          id={`${uid}-saved`}
          className="gh-select"
          data-testid={`${scope}-saved`}
          value={selectedSaved}
          onChange={(event) => {
            setSelectedSaved(event.currentTarget.value);
            if (event.currentTarget.value) onApplySaved(event.currentTarget.value);
          }}
        >
          <option value="">Saved filters ({savedNames.length})</option>
          {savedNames.map((name) => (
            <option key={name} value={name}>{name}</option>
          ))}
        </select>
        <button
          type="button"
          className="gh-btn-outline danger"
          data-testid={`${scope}-saved-delete`}
          disabled={!selectedSaved}
          onClick={() => {
            onDeleteFilter(selectedSaved);
            setSelectedSaved('');
          }}
        >
          Delete
        </button>

        <label className="gh-sr-only" htmlFor={`${uid}-name`}>Name for this filter</label>
        <input
          id={`${uid}-name`}
          className="gh-toolbar-name"
          data-testid={`${scope}-saved-name`}
          maxLength={MAX_NAME_LENGTH}
          placeholder="Name this filter"
          value={saveName}
          onChange={(event) => setSaveName(event.currentTarget.value)}
        />
        <button
          type="button"
          className="gh-btn-outline"
          data-testid={`${scope}-saved-save`}
          disabled={!saveName.trim() || !isFiltered}
          onClick={() => {
            onSaveFilter(saveName);
            setSelectedSaved(saveName.trim().slice(0, MAX_NAME_LENGTH));
            setSaveName('');
          }}
        >
          Save filter
        </button>
      </div>
    </div>
  );
};
