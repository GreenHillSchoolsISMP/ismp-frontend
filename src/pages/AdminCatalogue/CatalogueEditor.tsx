import React, { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { Modal } from '../../components/Modal';
import { toApiError } from '../../api/client';
import {
  createCategory,
  createService,
  createServiceCategory,
  createServiceSubcategory,
  createSubcategory,
  updateCategory,
  updateService,
  updateServiceCategory,
  updateServiceSubcategory,
  updateSubcategory,
} from '../../api/ismp';
import type {
  CategoryDto,
  ServiceCategoryDto,
  ServiceDto,
  ServiceSubcategoryDto,
  SubcategoryDto,
} from '../../api/types';
import { invalidateCatalogue } from './catalogueInvalidation';
import { QuestionEditor, type CopySource } from './QuestionEditor';
import {
  formFieldsFromQuestions,
  hasProblems,
  questionsFromFormFields,
  validateQuestions,
  type Question,
} from './serviceQuestions';

const PRIORITIES = ['P1', 'P2', 'P3', 'P4'];

/** What the dialog is adding or editing. `row` is set only when editing. */
export type EditorTarget =
  | { kind: 'incident-category'; departmentId: number; departmentName: string; row?: CategoryDto }
  | { kind: 'incident-subcategory'; category: CategoryDto; row?: SubcategoryDto }
  | { kind: 'service-category'; departmentId: number; departmentName: string; row?: ServiceCategoryDto }
  | { kind: 'service-subcategory'; category: ServiceCategoryDto; row?: ServiceSubcategoryDto }
  | {
      kind: 'service';
      departmentId: number;
      departmentName: string;
      category: ServiceCategoryDto;
      subcategory: ServiceSubcategoryDto;
      row?: ServiceDto;
      /** Services whose questions can be copied into this one. */
      copyFrom?: readonly CopySource[];
    };

const LABELS: Record<EditorTarget['kind'], string> = {
  'incident-category': 'incident category',
  'incident-subcategory': 'incident subcategory',
  'service-category': 'service category',
  'service-subcategory': 'service subcategory',
  service: 'service',
};

interface Draft {
  name: string;
  description: string;
  priority: string;
  sla: string;
  approvalPerson: string;
  fulfilmentTarget: string;
  advanceNotice: string;
  requirements: string;
  eligibility: string;
  requiresPurchase: boolean;
  fulfilmentKind: 'task' | 'stock' | 'booking';
}

const EMPTY: Draft = {
  name: '',
  description: '',
  priority: 'P3',
  sla: '',
  approvalPerson: '',
  fulfilmentTarget: '',
  advanceNotice: '',
  requirements: '',
  eligibility: '',
  requiresPurchase: false,
  fulfilmentKind: 'task',
};

function draftFor(target: EditorTarget | null): Draft {
  if (!target?.row) return EMPTY;
  const row = target.row as CategoryDto &
    SubcategoryDto &
    ServiceCategoryDto &
    ServiceSubcategoryDto &
    ServiceDto;
  return {
    ...EMPTY,
    name: row.name ?? '',
    description: row.description ?? '',
    priority: row.priority || 'P3',
    sla: row.sla ?? '',
    approvalPerson: row.approval_person ?? '',
    fulfilmentTarget: row.fulfilment_target ?? '',
    advanceNotice: row.advance_notice ?? '',
    requirements: row.requirements ?? '',
    eligibility: row.eligibility ?? '',
    requiresPurchase: Boolean(row.requires_purchase),
    fulfilmentKind: row.fulfilment_kind ?? 'task',
  };
}

interface CatalogueEditorProps {
  target: EditorTarget | null;
  onClose: () => void;
  /** Called with a short message once a change is saved. */
  onSaved: (message: string) => void;
}

/**
 * One dialog for everything an administrator adds or edits below a
 * department: incident and service categories, subcategories, and services.
 * Titles have their own manager because they are many and small.
 */
export const CatalogueEditor: React.FC<CatalogueEditorProps> = ({
  target,
  onClose,
  onSaved,
}) => {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [questionProblems, setQuestionProblems] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // A fresh form each time the dialog opens on something.
  useEffect(() => {
    setDraft(draftFor(target));
    setQuestions(
      target?.kind === 'service' ? questionsFromFormFields(target.row?.form_fields) : []
    );
    setQuestionProblems({});
    setError('');
    setSaving(false);
  }, [target]);

  if (!target) return null;
  const editing = Boolean(target.row);
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    const name = draft.name.trim();
    if (!name) {
      setError('Enter a name before saving.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      switch (target.kind) {
        case 'incident-category': {
          const payload = {
            name,
            description: draft.description.trim(),
            department: target.departmentId,
          };
          if (target.row) await updateCategory(target.row.id, payload);
          else await createCategory(payload);
          break;
        }

        case 'incident-subcategory': {
          const sla = draft.sla.trim();
          if (!sla) throw new Error('Enter the time this should be sorted out in, e.g. 2-4 hours.');
          const payload = {
            name,
            category: target.category.id,
            priority: draft.priority,
            sla,
            description: draft.description.trim(),
          };
          if (target.row) await updateSubcategory(target.row.id, payload);
          else await createSubcategory(payload);
          break;
        }

        case 'service-category': {
          const payload = {
            name,
            description: draft.description.trim(),
            department: target.departmentId,
          };
          if (target.row) await updateServiceCategory(target.row.id, payload);
          else await createServiceCategory(payload);
          break;
        }

        case 'service-subcategory': {
          if (target.row) await updateServiceSubcategory(target.row.id, { name });
          else await createServiceSubcategory(target.category.id, { name });
          break;
        }

        case 'service': {
          const description = draft.description.trim();
          const approvalPerson = draft.approvalPerson.trim();
          const fulfilmentTarget = draft.fulfilmentTarget.trim();
          if (!description) throw new Error('Describe what this service is for.');
          if (!approvalPerson) throw new Error('Say who approves this service.');
          if (!fulfilmentTarget) throw new Error('Say how long this service usually takes.');
          const problems = validateQuestions(questions);
          if (hasProblems(problems)) {
            setQuestionProblems(problems.byQuestion);
            throw new Error(problems.overall);
          }
          setQuestionProblems({});
          const payload = {
            name,
            description,
            category: target.category.id,
            department: target.departmentId,
            service_subcategory: target.subcategory.id,
            approval_person: approvalPerson,
            fulfilment_target: fulfilmentTarget,
            advance_notice: draft.advanceNotice.trim(),
            requirements: draft.requirements.trim(),
            eligibility: draft.eligibility.trim(),
            requires_purchase: draft.requiresPurchase,
            fulfilment_kind: draft.fulfilmentKind,
            form_fields: formFieldsFromQuestions(questions),
          };
          if (target.row) await updateService(target.row.id, payload);
          else await createService(payload);
          break;
        }
      }

      await invalidateCatalogue(queryClient);
      onSaved(`${capitalise(LABELS[target.kind])} "${name}" ${editing ? 'updated' : 'added'}.`);
      onClose();
    } catch (cause) {
      setError(cause instanceof Error && !('response' in cause) ? cause.message : toApiError(cause).message);
    } finally {
      setSaving(false);
    }
  };

  const parent =
    target.kind === 'incident-subcategory' || target.kind === 'service-subcategory'
      ? target.category.name
      : target.kind === 'service'
        ? `${target.subcategory.name} (${target.category.name})`
        : 'departmentName' in target
          ? target.departmentName
          : '';
  const isService = target.kind === 'service';
  const parentLabel =
    target.kind === 'incident-category' || target.kind === 'service-category'
      ? 'Department'
      : target.kind === 'service'
        ? 'Subcategory'
        : 'Category';

  return (
    <Modal
      open
      onClose={onClose}
      title={`${editing ? 'Edit' : 'Add'} ${LABELS[target.kind]}`}
      panelClassName={isService ? 'catalogue-sheet catalogue-sheet--wide' : 'catalogue-sheet'}
      footer={
        <div className="catalogue-sheet__actions">
          <button type="button" className="catalogue-sheet__btn" onClick={onClose}>
            Cancel
          </button>
          <button
            type="submit"
            form="catalogue-editor-form"
            className="catalogue-sheet__btn catalogue-sheet__btn--primary"
            disabled={saving}
          >
            {saving ? 'Saving…' : editing ? 'Save changes' : 'Add'}
            {!saving && <Check size={16} aria-hidden="true" />}
          </button>
        </div>
      }
    >
      <form
        id="catalogue-editor-form"
        className={isService ? 'catalogue-form catalogue-form--wide' : 'catalogue-form'}
        onSubmit={save}
      >
        <p className="catalogue-form__parent">
          {parentLabel}: <strong>{parent}</strong>
        </p>

        {!isService && (
          <label className="catalogue-form__field">
            <span>Name</span>
            <input
              type="text"
              required
              value={draft.name}
              onChange={(event) => set('name', event.target.value)}
            />
          </label>
        )}

        {target.kind !== 'service-subcategory' && !isService && (
          <label className="catalogue-form__field">
            <span>Description</span>
            <textarea
              rows={2}
              value={draft.description}
              onChange={(event) => set('description', event.target.value)}
            />
          </label>
        )}

        {target.kind === 'incident-subcategory' && (
          <div className="catalogue-form__row">
            <label className="catalogue-form__field">
              <span>Priority</span>
              <select value={draft.priority} onChange={(event) => set('priority', event.target.value)}>
                {PRIORITIES.map((priority) => (
                  <option key={priority} value={priority}>
                    {priority}
                  </option>
                ))}
              </select>
            </label>
            <label className="catalogue-form__field">
              <span>Sorted out within</span>
              <input
                type="text"
                value={draft.sla}
                placeholder="e.g. 2-4 hours"
                onChange={(event) => set('sla', event.target.value)}
              />
            </label>
          </div>
        )}

        {isService && (
          <>
            {/* Two columns: what the service is, and the rules for asking for it. */}
            <div className="catalogue-form__columns">
              <div className="catalogue-form__col">
                <h3 className="catalogue-form__group">About the service</h3>
                <label className="catalogue-form__field">
                  <span>Name</span>
                  <input
                    type="text"
                    required
                    value={draft.name}
                    onChange={(event) => set('name', event.target.value)}
                  />
                </label>
                <label className="catalogue-form__field">
                  <span>What is this service for?</span>
                  <textarea
                    rows={4}
                    value={draft.description}
                    onChange={(event) => set('description', event.target.value)}
                  />
                </label>
                <label className="catalogue-form__field">
                  <span>Requirements (optional)</span>
                  <textarea
                    rows={3}
                    value={draft.requirements}
                    onChange={(event) => set('requirements', event.target.value)}
                  />
                </label>
              </div>

              <div className="catalogue-form__col">
                <h3 className="catalogue-form__group">Rules for asking</h3>
                <div className="catalogue-form__pair">
                  <label className="catalogue-form__field">
                    <span>Approval person</span>
                    <input
                      type="text"
                      value={draft.approvalPerson}
                      placeholder="e.g. Head of ICT"
                      onChange={(event) => set('approvalPerson', event.target.value)}
                    />
                  </label>
                  <label className="catalogue-form__field">
                    <span>Usually takes</span>
                    <input
                      type="text"
                      value={draft.fulfilmentTarget}
                      placeholder="e.g. 3 working days"
                      onChange={(event) => set('fulfilmentTarget', event.target.value)}
                    />
                  </label>
                </div>
                <label className="catalogue-form__field">
                  <span>Advance notice (optional)</span>
                  <input
                    type="text"
                    value={draft.advanceNotice}
                    placeholder="e.g. 5 business days"
                    onChange={(event) => set('advanceNotice', event.target.value)}
                  />
                </label>
                <label className="catalogue-form__field">
                  <span>Who can ask for it (optional)</span>
                  <input
                    type="text"
                    value={draft.eligibility}
                    onChange={(event) => set('eligibility', event.target.value)}
                  />
                </label>
                <label className="catalogue-form__field">
                  <span>What the officer checks before approving</span>
                  <select
                    value={draft.fulfilmentKind}
                    onChange={(event) => set('fulfilmentKind', event.target.value as Draft['fulfilmentKind'])}
                  >
                    <option value="task">Do something for me: their own calendar and workload</option>
                    <option value="stock">Borrow or issue from stock: quantity asked against available</option>
                    <option value="booking">Book an item, vehicle or venue: its calendar</option>
                  </select>
                </label>
                <label className="catalogue-form__checkbox">
                  <input
                    type="checkbox"
                    checked={draft.requiresPurchase}
                    onChange={(event) => set('requiresPurchase', event.target.checked)}
                  />
                  <span>Requires a purchase</span>
                </label>
              </div>
            </div>

            <QuestionEditor
              questions={questions}
              onChange={setQuestions}
              problems={questionProblems}
              copyFrom={(target.copyFrom ?? []).filter((service) => service.id !== target.row?.id)}
            />
            {!editing && (
              <p className="catalogue-form__parent">
                Add the service&apos;s titles after saving.
              </p>
            )}
          </>
        )}

        {error && (
          <p className="catalogue-error" role="alert">
            {error}
          </p>
        )}
      </form>
    </Modal>
  );
};

function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export default CatalogueEditor;
