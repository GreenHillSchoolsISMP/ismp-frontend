// import React, { useMemo, useState } from 'react';
// import { useNavigate, useParams } from 'react-router-dom';
// import { Search, X } from 'lucide-react';
// import { AppHeader } from '../../components/AppHeader';
// import { BottomNav } from '../../components/BottomNav';
// import { DEPARTMENTS } from '../../data/departments';
// import './IncidentCategories.css';

// export type CategoryMode = 'incident' | 'service';

// interface IncidentCategoriesProps {
//   mode: CategoryMode;
// }

// const COPY = {
//   incident: {
//     title: 'Incident Categories',
//     subtitle: 'Choose the department the issue belongs to.',
//     searchPlaceholder: 'Search incident categories...',
//     basePath: '/report-incident',
//   },
//   service: {
//     title: 'Service Categories',
//     subtitle: 'Choose the department that provides the service.',
//     searchPlaceholder: 'Search service categories...',
//     basePath: '/request-service',
//   },
// } as const;

// const POPULAR_IDS = ['ict', 'facilities'];

// export const IncidentCategories: React.FC<IncidentCategoriesProps> = ({
//   mode,
// }) => {
//   const navigate = useNavigate();
//   const params = useParams<{ categoryId?: string }>();
//   const [query, setQuery] = useState('');
//   const copy = COPY[mode];

//   const activeCategoryId = params.categoryId;

//   const popular = useMemo(
//     () =>
//       POPULAR_IDS.map((id) =>
//         DEPARTMENTS.find((department) => department.id === id)
//       ).filter((department): department is (typeof DEPARTMENTS)[number] =>
//         Boolean(department)
//       ),
//     []
//   );

//   const filtered = useMemo(() => {
//     const needle = query.trim().toLowerCase();
//     if (!needle) return DEPARTMENTS;
//     return DEPARTMENTS.filter(
//       (department) =>
//         department.name.toLowerCase().includes(needle) ||
//         department.shortName.toLowerCase().includes(needle) ||
//         department.tagline.toLowerCase().includes(needle)
//     );
//   }, [query]);

//   return (
//     <div className="page-shell categories-page">
//       <AppHeader showBack onBack={() => navigate('/')} />

//       <header className="categories-head">
//         <h1 className="page-title">{copy.title}</h1>
//         <p className="page-subtitle">{copy.subtitle}</p>

//         <div className="categories-search">
//           <Search size={18} aria-hidden="true" />
//           <input
//             type="search"
//             value={query}
//             placeholder={copy.searchPlaceholder}
//             aria-label={copy.searchPlaceholder}
//             onChange={(event) => setQuery(event.target.value)}
//           />
//           {query && (
//             <button
//               type="button"
//               className="categories-search__clear"
//               aria-label="Clear search"
//               onClick={() => setQuery('')}
//             >
//               <X size={16} />
//             </button>
//           )}
//         </div>
//       </header>

//       {!query && (
//         <section className="categories-popular">
//           <h2 className="categories-section-title">Popular Category</h2>
//           <div className="categories-popular-grid">
//             {popular.map((department) => (
//               <button
//                 key={department.id}
//                 type="button"
//                 className={`popular-card${
//                   activeCategoryId === department.id ? ' is-active' : ''
//                 }`}
//                 onClick={() => navigate(`${copy.basePath}/${department.id}`)}
//               >
//                 <img src={department.image} alt="" loading="lazy" />
//                 <span className="popular-card__label">
//                   {department.shortName}
//                 </span>
//               </button>
//             ))}
//           </div>
//         </section>
//       )}

//       <section>
//         <h2 className="categories-section-title">
//           {query ? `Results (${filtered.length})` : 'All Departments'}
//         </h2>

//         {filtered.length === 0 ? (
//           <div className="empty-state">
//             <h3>No categories found</h3>
//             <p>
//               Nothing matched “{query}”. Try a different word, or clear the
//               search to see every department.
//             </p>
//             <button
//               type="button"
//               className="btn btn-ghost"
//               onClick={() => setQuery('')}
//             >
//               Clear search
//             </button>
//           </div>
//         ) : (
//           <div className="categories-grid">
//             {filtered.map((department) => (
//               <button
//                 key={department.id}
//                 type="button"
//                 className={`category-card${
//                   activeCategoryId === department.id ? ' is-active' : ''
//                 }`}
//                 onClick={() => navigate(`${copy.basePath}/${department.id}`)}
//               >
//                 <span className="category-card__media">
//                   <img src={department.image} alt="" loading="lazy" />
//                 </span>
//                 <span className="category-card__body">
//                   <span className="category-card__name">{department.name}</span>
//                   <span className="category-card__tagline">
//                     {department.tagline}
//                   </span>
//                 </span>
//               </button>
//             ))}
//           </div>
//         )}
//       </section>

//       <BottomNav />
//     </div>
//   );
// };

// export default IncidentCategories;



import React, { useMemo, useState, useEffect } from 'react'; // Added useEffect
import { useNavigate, useParams } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { AppHeader } from '../../components/AppHeader';
import { BottomNav } from '../../components/BottomNav';
import { useDepartments, usePopularDepartments } from '../../hooks/useCatalogue';
import { getDepartments, DepartmentResponse } from '../../api/client'; // Imported from your client file
import './IncidentCategories.css';

export type CategoryMode = 'incident' | 'service';

interface IncidentCategoriesProps {
  mode: CategoryMode;
}

const COPY = {
  incident: {
    title: 'Incident Categories',
    subtitle: 'Choose the department the issue belongs to.',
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
  const { departments, isLoading, isError, refetch } = useDepartments();
  // The highlight row is owned by the backend (`/departments/popular/`); the
  // bundled catalogue answers only when the API cannot.
  const { popular: popularEntries } = usePopularDepartments();

  const activeCategoryId = params.categoryId;
  const trimmedQuery = query.trim();

  // --- API STATE MANAGERS ---
  const [departments, setDepartments] = useState<DepartmentResponse[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // --- FETCH DATA FROM BACKEND ---
  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true);
        setError(null);
        
        // Execute the function you created in client.ts
        const data = await getDepartments(); 
        setDepartments(data);
      } catch (err) {
        console.error('API Error:', err);
        setError('Failed to fetch categories from the server.');
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, []);

  // --- MEMO COMPUTED VALUE CODES (Now watching dynamic backend array state) ---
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
      POPULAR_IDS.map((id) =>
        departments.find((department) => department.id === id)
      ).filter((department): department is DepartmentResponse =>
        Boolean(department)
      ),
    [departments]
  );

  const filtered = useMemo(() => {
    const needle = trimmedQuery.toLowerCase();
    if (!needle) return departments;
    return departments.filter(
    const needle = query.trim().toLowerCase();
    if (!needle) return departments;
    return departments.filter(
      (department) =>
        department.name.toLowerCase().includes(needle) ||
        department.shortName.toLowerCase().includes(needle) ||
        department.tagline.toLowerCase().includes(needle) ||
        department.description.toLowerCase().includes(needle)
    );
  }, [departments, trimmedQuery]);
  }, [query, departments]);

  // --- CONDITIONAL SCREEN RENDERERS ---
  if (loading) {
    return (
      <div className="page-shell categories-page" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <p>Fetching backend configuration options... ⏳</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="page-shell categories-page" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: '10px' }}>
        <p style={{ color: 'red' }}>⚠️ {error}</p>
        <button onClick={() => window.location.reload()} style={{ padding: '8px 16px', cursor: 'pointer' }}>Retry Connection</button>
      </div>
    );
  }

  return (
    <div className="page-shell categories-page">
      <AppHeader showBack onBack={() => navigate('/')} />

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
          <h3>We couldn't load the departments</h3>
          <p>Check that the ISMP service is running, then try again.</p>
          <button type="button" className="btn btn-ghost" onClick={refetch}>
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
          {trimmedQuery ? `Results (${filtered.length})` : 'All Departments'}
        </h2>

        {filtered.length === 0 ? (
          <div className="empty-state">
            <h3>No categories found</h3>
            <p>
              Nothing matched “{trimmedQuery}”. Try a different word, or clear
              the search to see every department.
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
