import React, { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { toApiError } from '../../api/client';
import {
  fetchServiceCategories,
  fetchServiceSubcategories,
  fetchServices,
  updateService,
} from '../../api/ismp';
import type { ServiceCategoryDto, ServiceDto, ServiceSubcategoryDto } from '../../api/types';
import { invalidateCatalogue } from './catalogueInvalidation';
import type { EditorTarget } from './CatalogueEditor';
import { TitleManager } from './TitleManager';

interface ServiceFlowPanelProps {
  departmentId: number;
  departmentName: string;
  onEdit: (target: EditorTarget) => void;
}

/**
 * The service request side of one department: its service categories, the
 * subcategories under each, the services under each subcategory, and the
 * titles people pick for each service. A service can only be added to a
 * subcategory that exists, and titles only to a service that exists.
 */
export const ServiceFlowPanel: React.FC<ServiceFlowPanelProps> = ({
  departmentId,
  departmentName,
  onEdit,
}) => {
  const categoriesQuery = useQuery({
    queryKey: ['admin-catalogue', 'service-categories'],
    queryFn: () => fetchServiceCategories(),
  });
  // Hidden services are listed too, so they can be shown again.
  const servicesQuery = useQuery({
    queryKey: ['admin-catalogue', 'services', departmentId],
    queryFn: () => fetchServices(departmentId, { includeInactive: true }),
  });

  const categories = useMemo(
    () =>
      (categoriesQuery.data ?? []).filter(
        (category) => Number(category.department) === departmentId
      ),
    [categoriesQuery.data, departmentId]
  );
  const services = servicesQuery.data ?? [];

  return (
    <div className="catalogue-flow">
      <div className="catalogue-toolbar">
        <p className="catalogue-toolbar__hint">
          Service categories, their subcategories, the services under them and the titles
          people can pick when they request a service from {departmentName}.
        </p>
        <button
          type="button"
          className="catalogue-btn catalogue-btn--primary"
          onClick={() => onEdit({ kind: 'service-category', departmentId, departmentName })}
        >
          <Plus size={16} aria-hidden="true" />
          Add a service category
        </button>
      </div>

      {categoriesQuery.isLoading || servicesQuery.isLoading ? (
        <p className="catalogue-muted">Loading service categories…</p>
      ) : categoriesQuery.isError || servicesQuery.isError ? (
        <p className="catalogue-error" role="alert">
          We couldn&apos;t load the service catalogue for this department.
        </p>
      ) : categories.length === 0 ? (
        <p className="catalogue-muted">No service categories yet. Add the first one.</p>
      ) : (
        <ul className="catalogue-list">
          {categories.map((category) => (
            <ServiceCategoryBlock
              key={category.id}
              category={category}
              services={services.filter((service) => service.category === category.id)}
              departmentServices={services}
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
  category: ServiceCategoryDto;
  services: ServiceDto[];
  /** Every service of the department: where questions can be copied from. */
  departmentServices: ServiceDto[];
  departmentId: number;
  departmentName: string;
  onEdit: (target: EditorTarget) => void;
}

const ServiceCategoryBlock: React.FC<BlockProps> = ({
  category,
  services,
  departmentServices,
  departmentId,
  departmentName,
  onEdit,
}) => {
  const queryClient = useQueryClient();
  const [titlesFor, setTitlesFor] = useState<number | null>(null);
  const [error, setError] = useState('');

  const subcategoriesQuery = useQuery({
    queryKey: ['admin-catalogue', 'service-subcategories', category.id],
    // Empty subcategories are listed too, so services can be added to them.
    queryFn: () => fetchServiceSubcategories(category.id, { includeEmpty: true }),
  });
  const subcategories = subcategoriesQuery.data ?? [];
  const ungrouped = services.filter((service) => !service.service_subcategory);

  const toggleHidden = async (service: ServiceDto) => {
    setError('');
    try {
      await updateService(service.id, { is_active: service.is_active === false });
      await invalidateCatalogue(queryClient);
    } catch (cause) {
      setError(toApiError(cause).message);
    }
  };

  const serviceRow = (service: ServiceDto, subcategory?: ServiceSubcategoryDto) => {
    const open = titlesFor === service.id;
    return (
      <li key={service.id} className={service.is_active === false ? 'is-hidden' : ''}>
        <div className="catalogue-sublist__row">
          <span className="catalogue-sublist__name">{service.name}</span>
          {service.fulfilment_target && (
            <span className="catalogue-sublist__meta">{service.fulfilment_target}</span>
          )}
          {service.is_active === false && (
            <span className="catalogue-badge catalogue-badge--soft">Hidden</span>
          )}
          {subcategory && (
            <button
              type="button"
              className="catalogue-btn catalogue-btn--ghost"
              aria-label={`Edit service ${service.name}`}
              onClick={() =>
                onEdit({
                  kind: 'service',
                  departmentId,
                  departmentName,
                  category,
                  subcategory,
                  row: service,
                  copyFrom: departmentServices,
                })
              }
            >
              Edit
            </button>
          )}
          <button
            type="button"
            className="catalogue-btn catalogue-btn--ghost"
            aria-label={`${service.is_active === false ? 'Show' : 'Hide'} service ${service.name}`}
            onClick={() => void toggleHidden(service)}
          >
            {service.is_active === false ? 'Show' : 'Hide'}
          </button>
          <button
            type="button"
            className="catalogue-btn catalogue-btn--primary"
            aria-expanded={open}
            aria-label={`${open ? 'Close' : 'Manage'} titles for ${service.name}`}
            onClick={() => setTitlesFor(open ? null : service.id)}
          >
            {open ? 'Close titles' : 'Titles'}
          </button>
        </div>
        {open && <TitleManager kind="service" parentId={service.id} parentName={service.name} />}
      </li>
    );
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
              onEdit({ kind: 'service-category', departmentId, departmentName, row: category })
            }
          >
            Edit category
          </button>
          <button
            type="button"
            className="catalogue-btn catalogue-btn--primary"
            onClick={() => onEdit({ kind: 'service-subcategory', category })}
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
        ) : subcategories.length === 0 && ungrouped.length === 0 ? (
          <p className="catalogue-muted">
            No subcategories yet. Add one, then add services under it.
          </p>
        ) : (
          <>
            {subcategories.map((subcategory) => {
              const inside = services.filter(
                (service) => service.service_subcategory === subcategory.id
              );
              return (
                <section
                  key={subcategory.id}
                  className="catalogue-subgroup"
                  aria-label={`Subcategory ${subcategory.name}`}
                >
                  <div className="catalogue-subgroup__head">
                    <h4>{subcategory.name}</h4>
                    <span className="catalogue-sublist__meta">
                      {inside.length} {inside.length === 1 ? 'service' : 'services'}
                    </span>
                    <button
                      type="button"
                      className="catalogue-btn catalogue-btn--ghost"
                      aria-label={`Rename subcategory ${subcategory.name}`}
                      onClick={() =>
                        onEdit({ kind: 'service-subcategory', category, row: subcategory })
                      }
                    >
                      Rename
                    </button>
                    <button
                      type="button"
                      className="catalogue-btn catalogue-btn--primary"
                      aria-label={`Add a service to ${subcategory.name}`}
                      onClick={() =>
                        onEdit({
                          kind: 'service',
                          departmentId,
                          departmentName,
                          category,
                          subcategory,
                          copyFrom: departmentServices,
                        })
                      }
                    >
                      Add service
                    </button>
                  </div>
                  {inside.length === 0 ? (
                    <p className="catalogue-muted">
                      No services yet. People will not see this subcategory until it has one.
                    </p>
                  ) : (
                    <ul className="catalogue-sublist">
                      {inside.map((service) => serviceRow(service, subcategory))}
                    </ul>
                  )}
                </section>
              );
            })}

            {ungrouped.length > 0 && (
              <section className="catalogue-subgroup" aria-label="Services without a subcategory">
                <div className="catalogue-subgroup__head">
                  <h4>Not in a subcategory</h4>
                </div>
                <ul className="catalogue-sublist">
                  {ungrouped.map((service) => serviceRow(service))}
                </ul>
              </section>
            )}
          </>
        )}
      </div>
    </li>
  );
};

export default ServiceFlowPanel;
