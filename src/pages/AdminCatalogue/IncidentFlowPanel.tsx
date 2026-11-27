import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { toApiError } from '../../api/client';
import { fetchCategories, fetchSubcategories, updateSubcategory } from '../../api/ismp';
import type { CategoryDto, SubcategoryDto } from '../../api/types';
import { invalidateCatalogue } from './catalogueInvalidation';
import type { EditorTarget } from './CatalogueEditor';
import { TitleManager } from './TitleManager';

interface IncidentFlowPanelProps {
  departmentId: number;
  departmentName: string;
  onEdit: (target: EditorTarget) => void;
}

/**
 * The incident side of one department: its categories, the subcategories under
 * each, and the titles people pick under each subcategory. The titles button
 * only exists once the subcategory has been created.
 */
export const IncidentFlowPanel: React.FC<IncidentFlowPanelProps> = ({
  departmentId,
  departmentName,
  onEdit,
}) => {
  const categoriesQuery = useQuery({
    queryKey: ['admin-catalogue', 'categories', departmentId],
    queryFn: () => fetchCategories(departmentId),
  });
  const categories = categoriesQuery.data ?? [];

  return (
    <div className="catalogue-flow">
      <div className="catalogue-toolbar">
        <p className="catalogue-toolbar__hint">
          Incident categories, their subcategories and the titles people can pick when they
          report an incident for {departmentName}.
        </p>
        <button
          type="button"
          className="catalogue-btn catalogue-btn--primary"
          onClick={() => onEdit({ kind: 'incident-category', departmentId, departmentName })}
        >
          <Plus size={16} aria-hidden="true" />
          Add a category
        </button>
      </div>

      {categoriesQuery.isLoading ? (
        <p className="catalogue-muted">Loading categories…</p>
      ) : categoriesQuery.isError ? (
        <p className="catalogue-error" role="alert">
          We couldn&apos;t load the categories for this department.
        </p>
      ) : categories.length === 0 ? (
        <p className="catalogue-muted">No incident categories yet. Add the first one.</p>
      ) : (
        <ul className="catalogue-list">
          {categories.map((category) => (
            <IncidentCategoryBlock
              key={category.id}
              category={category}
              departmentId={departmentId}
              departmentName={departmentName}
              onEdit={onEdit}
            />
          ))}
        </ul>
      )}
    </div>
  );
};

interface BlockProps {
  category: CategoryDto;
  departmentId: number;
  departmentName: string;
  onEdit: (target: EditorTarget) => void;
}

const IncidentCategoryBlock: React.FC<BlockProps> = ({
  category,
  departmentId,
  departmentName,
  onEdit,
}) => {
  const queryClient = useQueryClient();
  const [titlesFor, setTitlesFor] = useState<number | null>(null);
  const [error, setError] = useState('');

  const subcategoriesQuery = useQuery({
    queryKey: ['admin-catalogue', 'subcategories', category.id],
    queryFn: () => fetchSubcategories(category.id, { includeInactive: true }),
  });
  const subcategories = subcategoriesQuery.data ?? [];

  const toggleHidden = async (item: SubcategoryDto) => {
    setError('');
    try {
      await updateSubcategory(item.id, { is_active: item.is_active === false });
      await invalidateCatalogue(queryClient);
    } catch (cause) {
      setError(toApiError(cause).message);
    }
  };

  return (
    <li className="catalogue-item">
      <div className="catalogue-item__head">
        <div className="catalogue-item__toggle">
          <span className="catalogue-item__name">{category.name}</span>
          {category.description && (
            <span className="catalogue-item__desc">{category.description}</span>
          )}
        </div>
        <div className="catalogue-item__actions">
          <button
            type="button"
            className="catalogue-btn catalogue-btn--ghost"
            onClick={() =>
              onEdit({ kind: 'incident-category', departmentId, departmentName, row: category })
            }
          >
            Edit category
          </button>
          <button
            type="button"
            className="catalogue-btn catalogue-btn--primary"
            onClick={() => onEdit({ kind: 'incident-subcategory', category })}
          >
            Add subcategory
          </button>
        </div>
      </div>

      <div className="catalogue-subs">
        {error && (
          <p className="catalogue-error" role="alert">
            {error}
          </p>
        )}
        {subcategoriesQuery.isLoading ? (
          <p className="catalogue-muted">Loading subcategories…</p>
        ) : subcategoriesQuery.isError ? (
          <p className="catalogue-error" role="alert">
            We couldn&apos;t load the subcategories.
          </p>
        ) : subcategories.length === 0 ? (
          <p className="catalogue-muted">
            No subcategories yet. Add one, then you can give it titles.
          </p>
        ) : (
          <ul className="catalogue-sublist">
            {subcategories.map((item) => {
              const open = titlesFor === item.id;
              return (
                <li key={item.id} className={item.is_active === false ? 'is-hidden' : ''}>
                  <div className="catalogue-sublist__row">
                    <span className="catalogue-sublist__name">{item.name}</span>
                    <span className="catalogue-badge">{item.priority}</span>
                    {item.sla && <span className="catalogue-sublist__meta">{item.sla}</span>}
                    {item.is_active === false && (
                      <span className="catalogue-badge catalogue-badge--soft">Hidden</span>
                    )}
                    <button
                      type="button"
                      className="catalogue-btn catalogue-btn--ghost"
                      aria-label={`Edit subcategory ${item.name}`}
                      onClick={() => onEdit({ kind: 'incident-subcategory', category, row: item })}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="catalogue-btn catalogue-btn--ghost"
                      aria-label={`${item.is_active === false ? 'Show' : 'Hide'} subcategory ${item.name}`}
                      onClick={() => void toggleHidden(item)}
                    >
                      {item.is_active === false ? 'Show' : 'Hide'}
                    </button>
                    <button
                      type="button"
                      className="catalogue-btn catalogue-btn--primary"
                      aria-expanded={open}
                      aria-label={`${open ? 'Close' : 'Manage'} titles for ${item.name}`}
                      onClick={() => setTitlesFor(open ? null : item.id)}
                    >
                      {open ? 'Close titles' : 'Titles'}
                    </button>
                  </div>
                  {open && <TitleManager kind="incident" parentId={item.id} parentName={item.name} />}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </li>
  );
};

export default IncidentFlowPanel;
