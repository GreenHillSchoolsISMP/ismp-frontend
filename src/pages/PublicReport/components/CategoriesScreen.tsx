import { ArrowLeft } from 'lucide-react';
import { queryClient } from '../../../api/queryClient';
import {
  LOAD_ERROR_MESSAGE,
  prefetchReportData,
  useDepartments,
} from '../../../hooks/useCatalogue';
import { departmentsForFlow, type Department } from '../../../data/departments';
import { CategoryGrid } from './CategoryGrid';

interface CategoriesScreenProps {
  onBack: () => void;
  onPick: (department: Department) => void;
}

/**
 * First step of the report flow: pick the team that should handle it. The
 * catalogue is read with `allowFallback: false` because the chosen id is sent
 * back to the API, so it has to be one the server knows.
 */
export function CategoriesScreen({ onBack, onPick }: CategoriesScreenProps) {
  const {
    departments: allDepartments,
    isLoading,
    isError,
    refetch,
  } = useDepartments({
    allowFallback: false,
  });
  // A department kept only for its FAQs is not offered for incidents.
  const departments = departmentsForFlow(allDepartments, 'incident');

  const hasDepartments = !isLoading && !isError && departments.length > 0;

  return (
    <section className="pr-screen on pr-panelwrap" aria-labelledby="pr-cat-heading">
      <div className="pr-panel">
        <div className="pr-panel-head">
          <button type="button" className="pr-back" onClick={onBack}>
            <ArrowLeft className="pr-ico" aria-hidden="true" />
            Back
          </button>
          <div className="pr-grow">
            <h2 id="pr-cat-heading">What is the incident about?</h2>
            <p>Choose the team best placed to help.</p>
          </div>
        </div>

        <div className="pr-panel-body">
          {isLoading ? (
            <>
              <p className="sr-only" role="status">
                Loading teams…
              </p>
              {/* Placeholders in the shape of the cards, so the screen is not empty. */}
              <div className="pr-cats" aria-hidden="true">
                {Array.from({ length: 9 }, (_, index) => (
                  <div key={index} className="pr-cat pr-cat-skeleton" />
                ))}
              </div>
            </>
          ) : null}

          {isError ? (
            <div className="pr-panel-status" role="alert">
              <p>{LOAD_ERROR_MESSAGE}</p>
              <button type="button" className="pr-back" onClick={refetch}>
                Try again
              </button>
            </div>
          ) : null}

          {!isLoading && !isError && departments.length === 0 ? (
            <p className="pr-panel-status" role="status">
              No teams are available right now. Please try again later.
            </p>
          ) : null}

          {hasDepartments ? (
            <CategoryGrid
              departments={departments}
              onPick={onPick}
              // Start loading the form's dropdowns as soon as a team is looked at.
              onPreview={(department) =>
                prefetchReportData(queryClient, 'incident', department.id)
              }
            />
          ) : null}
        </div>
      </div>
    </section>
  );
}
