import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { AppHeader } from '../../components/AppHeader';
import { BottomNav } from '../../components/BottomNav';
import {
  LOAD_ERROR_MESSAGE,
  useDepartments,
  usePopularDepartments,
  usePrefetchReportData,
} from '../../hooks/useCatalogue';
import { departmentsForFlow } from '../../data/departments';
import './IncidentCategories.css';

export type CategoryMode = 'incident' | 'service';

interface IncidentCategoriesProps {
  mode: CategoryMode;
}

const COPY = {
  incident: {
    title: 'Incident Categories',
    subtitle: 'Choose the category the issue belongs to.',
    searchPlaceholder: 'Search incident categories by department…',
    basePath: '/report-incident',
  },
  service: {
    title: 'Service Categories',
    subtitle: 'Select the department responsible for providing the service.',
    searchPlaceholder: 'Search service categories by department…',
    basePath: '/request-service',
  },
} as const;

export const IncidentCategories: React.FC<IncidentCategoriesProps> = ({
  mode,
}) => {
  const navigate = useNavigate();
  const params = useParams<{ categoryId?: string }>();
  const [query, setQuery] = useState('');
  const copy = COPY[mode];
  
  const {
    departments: allDepartments,
    isLoading,
    isError,
    refetch,
  } = useDepartments({
    allowFallback: false,
  });
  // A department kept only for its FAQs is not offered here.
  const departments = useMemo(
    () => departmentsForFlow(allDepartments, mode),
    [allDepartments, mode]
  );
  const {
    popular: popularEntries,
    isError: popularIsError,
    refetch: refetchPopular,
  } = usePopularDepartments({ allowFallback: false });
  const prefetchReportData = usePrefetchReportData(mode);

  const activeCategoryId = params.categoryId;
  const trimmedQuery = query.trim();

  const popular = useMemo(
    () =>
      popularEntries
        .map((entry) => {
          const department =
            departments.find((item) => item.id === String(entry.id)) ??
            departments.find(
              (item) =>
                item.shortName.toLowerCase() === entry.short_name.toLowerCase()
            );
          return department
            ? { ...department, label: entry.short_name || department.shortName }
            : undefined;
        })
        .filter(
          (department): department is (typeof departments)[number] & {
            label: string;
          } => Boolean(department)
        ),
    [popularEntries, departments]
  );

  const filtered = useMemo(() => {
    const needle = trimmedQuery.toLowerCase();
    if (!needle) return departments;
    return departments.filter(
      (department) =>
        department.name.toLowerCase().includes(needle) ||
        department.shortName.toLowerCase().includes(needle) ||
        department.tagline.toLowerCase().includes(needle) ||
        (department.description && department.description.toLowerCase().includes(needle))
    );
  }, [departments, trimmedQuery]);

  return (
    <div className="page-shell categories-page">
      <AppHeader showBack onBack={() => navigate('/staff')} />

      <header className="categories-head">
        <h1 className="page-title">{copy.title}</h1>
        <p className="page-subtitle">{copy.subtitle}</p>

        <form
          className="categories-search"
          role="search"
          onSubmit={(event) => event.preventDefault()}
        >
          <Search size={18} aria-hidden="true" />
          <input
            id="categories-search"
            type="search"
            value={query}
            placeholder={copy.searchPlaceholder}
            aria-label={copy.searchPlaceholder}
            autoComplete="off"
            enterKeyHint="search"
            onChange={(event) => setQuery(event.target.value)}
          />
          {query ? (
            <button
              type="button"
              className="categories-search__clear"
              aria-label="Clear search"
              onClick={() => setQuery('')}
            >
              <X size={16} />
            </button>
          ) : null}
        </form>

        {trimmedQuery ? (
          <p className="categories-search__hint" role="status">
            {filtered.length === 1
              ? '1 department matches'
              : `${filtered.length} departments match`}{' '}
            “{trimmedQuery}”.
          </p>
        ) : null}
      </header>

      {isLoading && (
        <div className="empty-state" role="status">
          <h3>Loading departments…</h3>
          <p>Fetching the latest catalogue from the ISMP service.</p>
        </div>
      )}

      {isError && (
        <div className="empty-state" role="alert">
          <h3>{LOAD_ERROR_MESSAGE}</h3>
          <button type="button" className="btn btn-ghost" onClick={refetch}>
            Try again
          </button>
        </div>
      )}

      {!isLoading && !isError && popularIsError && !trimmedQuery && (
        <div className="empty-state" role="alert">
          <h3>{LOAD_ERROR_MESSAGE}</h3>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={refetchPopular}
          >
            Try again
          </button>
        </div>
      )}

      {!isLoading && !isError && !trimmedQuery && popular.length > 0 && (
        <section className="categories-popular">
          <h2 className="categories-section-title">Popular Category</h2>
          <div className="categories-popular-grid">
            {popular.map((department) => (
              <button
                key={department.id}
                type="button"
                className={`popular-card${
                  activeCategoryId === department.id ? ' is-active' : ''
                }`}
                onClick={() => navigate(`${copy.basePath}/${department.id}`)}
                onPointerEnter={() => prefetchReportData(department.id)}
                onFocus={() => prefetchReportData(department.id)}
                onTouchStart={() => prefetchReportData(department.id)}
              >
                <img src={department.image} alt="" loading="lazy" />
                <span className="popular-card__label">{department.label}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {!isLoading && !isError && (
        <section>
          <h2 className="categories-section-title">
            {trimmedQuery ? `Results (${filtered.length})` : 'All Categories'}
          </h2>

          {filtered.length === 0 ? (
            <div className="empty-state">
              <h3>{trimmedQuery ? 'No categories found' : 'No categories yet'}</h3>
              <p>
                {trimmedQuery
                  ? `Nothing matched “${trimmedQuery}”. Try a different word, or clear the search to see every department.`
                  : 'The ISMP service did not return any departments.'}
              </p>
              {trimmedQuery ? (
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setQuery('')}
                >
                  Clear search
                </button>
              ) : null}
            </div>
          ) : (
            <div className="categories-grid">
              {filtered.map((department) => (
                <button
                  key={department.id}
                  type="button"
                  className={`category-card${
                    activeCategoryId === department.id ? ' is-active' : ''
                  }`}
                  onClick={() => navigate(`${copy.basePath}/${department.id}`)}
                  onPointerEnter={() => prefetchReportData(department.id)}
                  onFocus={() => prefetchReportData(department.id)}
                  onTouchStart={() => prefetchReportData(department.id)}
                >
                  <span className="category-card__media">
                    <img src={department.image} alt="" loading="lazy" />
                  </span>
                  <span className="category-card__body">
                    <span className="category-card__name">{department.name}</span>
                    <span className="category-card__tagline">
                      {department.description || department.tagline}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      <BottomNav />
    </div>
  );
};

export default IncidentCategories;