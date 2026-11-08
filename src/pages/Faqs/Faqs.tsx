import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  ChevronDown,
  HelpCircle,
  Search,
  Wrench,
  X,
} from 'lucide-react';
import { AppHeader } from '../../components/AppHeader';
import { BottomNav } from '../../components/BottomNav';
import type { Faq } from '../../data/departments';
import { LOAD_ERROR_MESSAGE, useDepartments } from '../../hooks/useCatalogue';
import './Faqs.css';

/** How many department FAQs are surfaced as "Most asked questions". */
const POPULAR_LIMIT = 5;

function popularFaqs(
  departments: ReturnType<typeof useDepartments>['departments']
): Faq[] {
  return departments
    .flatMap((department) => department.faqs.slice(0, 1))
    .slice(0, POPULAR_LIMIT);
}

function matches(faq: Faq, needle: string): boolean {
  return (
    faq.q.toLowerCase().includes(needle) || faq.a.toLowerCase().includes(needle)
  );
}

interface FaqListProps {
  items: Faq[];
  openKey: string | null;
  onToggle: (key: string) => void;
  idPrefix: string;
}

const FaqList: React.FC<FaqListProps> = ({
  items,
  openKey,
  onToggle,
  idPrefix,
}) => (
  <ul className="faq-list">
    {items.map((faq, index) => {
      const key = `${idPrefix}-${index}`;
      const isOpen = openKey === key;
      return (
        <li key={key} className={`faq-row${isOpen ? ' is-open' : ''}`}>
          <button
            type="button"
            className="faq-row__question"
            aria-expanded={isOpen}
            onClick={() => onToggle(key)}
          >
            <span>{faq.q}</span>
            <ChevronDown size={17} aria-hidden="true" />
          </button>
          {isOpen && <p className="faq-row__answer">{faq.a}</p>}
        </li>
      );
    })}
  </ul>
);

export const FaqsIndex: React.FC = () => {
  const navigate = useNavigate();
  const {
    departments,
    isLoading,
    isError,
    refetch,
    faqIsLoading,
    faqIsError,
    refetchFaqs,
  } = useDepartments({ allowFallback: false });
  const [query, setQuery] = useState('');
  const [openKey, setOpenKey] = useState<string | null>(null);

  const needle = query.trim().toLowerCase();

  const results = useMemo(() => {
    if (!needle) return [];
    return departments
      .map((department) => ({
        department,
        faqs: department.faqs.filter((faq) => matches(faq, needle)),
      }))
      .filter((entry) => entry.faqs.length > 0);
  }, [departments, needle]);

  const mostAsked = useMemo(() => popularFaqs(departments), [departments]);

  const toggle = (key: string) =>
    setOpenKey((prev) => (prev === key ? null : key));

  return (
    <div className="page-shell faqs-page">
      <AppHeader showBack onBack={() => navigate('/staff')} />

      <header className="faqs-head">
        <h1 className="page-title">Frequently Asked Questions</h1>
        <p className="page-subtitle">
          Answers straight from each department. Pick a department to see its
          full list.
        </p>

        <div className="faqs-search">
          <Search size={18} aria-hidden="true" />
          <input
            type="search"
            value={query}
            placeholder="Search all questions..."
            aria-label="Search all questions"
            onChange={(event) => setQuery(event.target.value)}
          />
          {query && (
            <button
              type="button"
              className="faqs-search__clear"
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
          <HelpCircle size={26} aria-hidden="true" />
          <h3>Loading FAQs…</h3>
          <p>Fetching the latest answers from each department.</p>
        </div>
      )}

      {isError && (
        <div className="empty-state" role="alert">
          <HelpCircle size={26} aria-hidden="true" />
          <h3>FAQs are unavailable</h3>
          <p>We couldn't reach the ISMP service. Please try again.</p>
          <button type="button" className="btn btn-ghost" onClick={refetch}>
            Try again
          </button>
        </div>
      )}

      {!isLoading && !isError && faqIsLoading && (
        <div className="empty-state" role="status">
          <HelpCircle size={26} aria-hidden="true" />
          <h3>Loading FAQs…</h3>
          <p>Fetching the latest answers from each department.</p>
        </div>
      )}

      {!isLoading && !isError && faqIsError && (
        <div className="empty-state" role="alert">
          <HelpCircle size={26} aria-hidden="true" />
          <h3>FAQs are unavailable</h3>
          <p>{LOAD_ERROR_MESSAGE}</p>
          <button type="button" className="btn btn-ghost" onClick={refetchFaqs}>
            Try again
          </button>
        </div>
      )}

      {!isLoading && !isError && !faqIsLoading && !faqIsError && needle ? (
        <section>
          <h2 className="faqs-section-title">
            {results.length} department{results.length === 1 ? '' : 's'} matched
          </h2>
          {results.length === 0 ? (
            <div className="empty-state">
              <HelpCircle size={26} aria-hidden="true" />
              <h3>No answers found</h3>
              <p>
                Nothing matched “{query}”. Try a shorter keyword, or browse the
                departments below.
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
            <div className="faqs-results">
              {results.map(({ department, faqs }) => (
                <article key={department.id} className="faqs-result-group">
                  <h3>{department.name}</h3>
                  <FaqList
                    items={faqs}
                    idPrefix={`search-${department.id}`}
                    openKey={openKey}
                    onToggle={toggle}
                  />
                  <button
                    type="button"
                    className="faqs-dept-link"
                    onClick={() => navigate(`/faqs/${department.id}`)}
                  >
                    Open {department.shortName} page
                    <ArrowRight size={14} aria-hidden="true" />
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>
      ) : !isLoading && !isError && !faqIsLoading && !faqIsError ? (
        <>
          <section>
            <h2 className="faqs-section-title">Most asked questions</h2>
            <FaqList
              items={mostAsked}
              idPrefix="popular"
              openKey={openKey}
              onToggle={toggle}
            />
            {mostAsked.length === 0 && (
              <div className="empty-state" role="status">
                <h3>No FAQs available yet</h3>
                <p>The ISMP service did not return any department answers.</p>
              </div>
            )}
          </section>

          <section>
            <h2 className="faqs-section-title">Browse by department</h2>
            <div className="faqs-dept-grid">
              {departments.map((department) => (
                <button
                  key={department.id}
                  type="button"
                  className="faqs-dept-card"
                  onClick={() => navigate(`/faqs/${department.id}`)}
                >
                  <span className="faqs-dept-card__media">
                    <img src={department.image} alt="" loading="lazy" />
                  </span>
                  <span className="faqs-dept-card__body">
                    <span className="faqs-dept-card__name">
                      {department.name}
                    </span>
                    <span className="faqs-dept-card__count">
                      {department.faqs.length} question
                      {department.faqs.length === 1 ? '' : 's'}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </section>
        </>
      ) : null}

      <BottomNav />
    </div>
  );
};

export const FaqDetail: React.FC = () => {
  const navigate = useNavigate();
  const { departmentId } = useParams<{ departmentId?: string }>();
  const {
    departments,
    isLoading,
    isError,
    refetch,
    faqIsLoading,
    faqIsError,
    refetchFaqs,
  } = useDepartments({ allowFallback: false });
  const [openKey, setOpenKey] = useState<string | null>('dept-0');

  const department = departments.find(
    (item) => item.id === String(departmentId)
  );

  const toggle = (key: string) =>
    setOpenKey((prev) => (prev === key ? null : key));

  if (isLoading) {
    return (
      <div className="page-shell faqs-page">
        <AppHeader showBack onBack={() => navigate('/faqs')} />
        <div className="empty-state" role="status">
          <HelpCircle size={26} aria-hidden="true" />
          <h3>Loading department…</h3>
          <p>Fetching the latest information from the ISMP service.</p>
        </div>
        <BottomNav />
      </div>
    );
  }

  if (!department) {
    return (
      <div className="page-shell faqs-page">
        <AppHeader showBack onBack={() => navigate('/faqs')} />
        <div className="empty-state" role={isError ? 'alert' : undefined}>
          <HelpCircle size={26} aria-hidden="true" />
          <h3>
            {isError ? 'FAQs are unavailable' : 'Department not found'}
          </h3>
          <p>
            {isError
              ? "We couldn't reach the ISMP service. Please try again."
              : 'We could not find that department. Browse all FAQs instead.'}
          </p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              if (isError) refetch();
              else navigate('/faqs');
            }}
          >
            {isError ? 'Try again' : 'All FAQs'}
          </button>
        </div>
        <BottomNav />
      </div>
    );
  }

  return (
    <div className="page-shell faqs-page">
      <AppHeader showBack onBack={() => navigate('/faqs')} />

      <section className="faq-hero">
        <img src={department.image} alt="" className="faq-hero__image" />
        <div className="faq-hero__overlay">
          <span className="faq-hero__badge">{department.shortName}</span>
          <h1 className="faq-hero__title">{department.name}</h1>
          <p className="faq-hero__tagline">{department.tagline}</p>
        </div>
      </section>

      <p className="faq-about">{department.about}</p>

      <div className="faq-quick-actions">
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => navigate(`/report-incident/${department.id}`)}
        >
          <AlertTriangle size={15} aria-hidden="true" />
          Report an incident
        </button>
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => navigate(`/request-service/${department.id}`)}
        >
          <Wrench size={15} aria-hidden="true" />
          Request a service
        </button>
      </div>

      <h2 className="faqs-section-title">{department.shortName} FAQs</h2>
      {faqIsLoading ? (
        <div className="empty-state" role="status">
          <HelpCircle size={26} aria-hidden="true" />
          <h3>Loading FAQs…</h3>
          <p>Fetching the latest answers from this department.</p>
        </div>
      ) : faqIsError ? (
        <div className="empty-state" role="alert">
          <HelpCircle size={26} aria-hidden="true" />
          <h3>FAQs are unavailable</h3>
          <p>{LOAD_ERROR_MESSAGE}</p>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={refetchFaqs}
          >
            Try again
          </button>
        </div>
      ) : department.faqs.length === 0 ? (
        <div className="empty-state" role="status">
          <h3>No FAQs available yet</h3>
          <p>The ISMP service did not return answers for this department.</p>
        </div>
      ) : (
        <FaqList
          items={department.faqs}
          idPrefix="dept"
          openKey={openKey}
          onToggle={toggle}
        />
      )}

      <h2 className="faqs-section-title">Other departments</h2>
      <div className="faq-other-list">
        {departments
          .filter((item) => item.id !== department.id)
          .slice(0, 6)
          .map((item) => (
            <button
              key={item.id}
              type="button"
              className="faq-other-chip"
              onClick={() => navigate(`/faqs/${item.id}`)}
            >
              {item.shortName}
            </button>
          ))}
      </div>

      <BottomNav />
    </div>
  );
};

export default FaqsIndex;
