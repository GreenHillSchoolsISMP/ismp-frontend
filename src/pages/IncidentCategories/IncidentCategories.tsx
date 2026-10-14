import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { AppHeader } from '../../components/AppHeader';
import { BottomNav } from '../../components/BottomNav';
import { useDepartments } from '../../hooks/useCatalogue';
import './IncidentCategories.css';

export type CategoryMode = 'incident' | 'service';

interface IncidentCategoriesProps {
  mode: CategoryMode;
}

const COPY = {
  incident: {
    title: 'Incident Categories',
    subtitle: 'Choose the department the issue belongs to.',
    searchPlaceholder: 'Search incident categories...',
    basePath: '/report-incident',
  },
  service: {
    title: 'Service Categories',
    subtitle: 'Select the department responsible for providing the service.',
    searchPlaceholder: 'Search service categories...',
    basePath: '/request-service',
  },
} as const;

const POPULAR_SHORT_NAMES = ['ICT', 'Facilities'];

export const IncidentCategories: React.FC<IncidentCategoriesProps> = ({
  mode,
}) => {
  const navigate = useNavigate();
  const params = useParams<{ categoryId?: string }>();
  const [query, setQuery] = useState('');
  const copy = COPY[mode];
  const { departments, isLoading, isError, refetch } = useDepartments();

  const activeCategoryId = params.categoryId;

  const popular = useMemo(
    () =>
      POPULAR_SHORT_NAMES.map((shortName) =>
        departments.find((department) => department.shortName === shortName)
      ).filter((department): department is (typeof departments)[number] =>
        Boolean(department)
      ),
    [departments]
  );

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return departments;
    return departments.filter(
      (department) =>
        department.name.toLowerCase().includes(needle) ||
        department.shortName.toLowerCase().includes(needle) ||
        department.tagline.toLowerCase().includes(needle)
    );
  }, [departments, query]);

  return (
    <div className="page-shell categories-page">
      <AppHeader showBack onBack={() => navigate('/')} />

      <header className="categories-head">
        <h1 className="page-title">{copy.title}</h1>
        <p className="page-subtitle">{copy.subtitle}</p>

        <div className="search-Categories">
          <Search size={18} aria-hidden="true" />
          <input
            type="search"
            value={query}
            placeholder={copy.searchPlaceholder}
            aria-label={copy.searchPlaceholder}
            onChange={(event) => setQuery(event.target.value)}
          />
          {query && (
            <button
              type="button"
              className="categories-search__clear"
              aria-label="Clear search"
              onClick={() => setQuery('')}
            >
              <X size={16} />
            </button>
          )}
        </div>
      </header>

      {isLoading && (
        <div className="empty-state" role="status">
          <h3>Loading departments…</h3>
          <p>Fetching the latest catalogue from the ISMP service.</p>
        </div>
      )}

      {isError && (
        <div className="empty-state" role="alert">
          <h3>We couldn't load the departments</h3>
          <p>Check that the ISMP service is running, then try again.</p>
          <button type="button" className="btn btn-ghost" onClick={refetch}>
            Try again
          </button>
        </div>
      )}

      {!isLoading && !isError && !query && (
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
              >
                <img src={department.image} alt="" loading="lazy" />
                <span className="popular-card__label">
                  {department.shortName}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {!isLoading && !isError && (
      <section>
        <h2 className="categories-section-title">
          {query ? `Results (${filtered.length})` : 'All Departments'}
        </h2>

        {filtered.length === 0 ? (
          <div className="empty-state">
            <h3>No categories found</h3>
            <p>
              Nothing matched “{query}”. Try a different word, or clear the
              search to see every department.
            </p>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setQuery('')}
            >
              Clear search
            </button>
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
              >
                <span className="category-card__media">
                  <img src={department.image} alt="" loading="lazy" />
                </span>
                <span className="category-card__body">
                  <span className="category-card__name">{department.name}</span>
                  <span className="category-card__tagline">
                    {department.tagline}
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
