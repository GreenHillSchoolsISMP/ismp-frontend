import React, { useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Eye, EyeOff, Plus, Trash2 } from 'lucide-react';
import { ServiceFormFields } from '../../components/ReportForm/parts/ServiceFormFields';
import {
  getServiceFormFields,
  type ServiceDetailValue,
} from '../../components/ReportForm/serviceFields';
import type { ServiceDto } from '../../api/types';
import {
  KIND_CHOICES,
  MAX_QUESTIONS,
  copyQuestions,
  formFieldsFromQuestions,
  newQuestion,
  questionsFromFormFields,
  type Question,
  type QuestionKind,
} from './serviceQuestions';

/** Another service whose questions can be copied. */
export interface CopySource {
  id: number;
  name: string;
  form_fields?: unknown;
}

interface QuestionEditorProps {
  questions: Question[];
  onChange: (next: Question[]) => void;
  /** What is wrong with a question, by its uid. */
  problems: Record<string, string>;
  /** Services whose questions can be copied in. */
  copyFrom: readonly CopySource[];
}

/**
 * Where an administrator writes the questions a service asks. Each question is
 * a small card: its wording, what kind of answer it takes, whether it is
 * required, and for a dropdown its choices. The form people fill in is drawn
 * from exactly what is saved here, and the preview shows it before saving.
 */
export const QuestionEditor: React.FC<QuestionEditorProps> = ({
  questions,
  onChange,
  problems,
  copyFrom,
}) => {
  const [previewOpen, setPreviewOpen] = useState(false);
  const [copyId, setCopyId] = useState('');
  const [previewValues, setPreviewValues] = useState<Record<string, ServiceDetailValue>>({});
  const lastAdded = useRef<string | null>(null);

  const update = (uid: string, change: Partial<Question>) =>
    onChange(questions.map((question) => (question.uid === uid ? { ...question, ...change } : question)));

  const move = (index: number, by: -1 | 1) => {
    const target = index + by;
    if (target < 0 || target >= questions.length) return;
    const next = [...questions];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };

  const add = () => {
    const question = newQuestion('text');
    lastAdded.current = question.uid;
    onChange([...questions, question]);
  };

  const changeKind = (question: Question, kind: QuestionKind) => {
    update(question.uid, {
      kind,
      // A dropdown starts with room for two choices; a typed kind drops them.
      options: kind === 'dropdown' && question.options.length === 0 ? ['', ''] : question.options,
      optionsEdited: true,
    });
  };

  const copySelected = () => {
    const source = copyFrom.find((service) => String(service.id) === copyId);
    if (!source) return;
    const have = new Set(questions.map((question) => question.key).filter(Boolean));
    // Questions already here (same name) are not copied twice.
    const fresh = copyQuestions(questionsFromFormFields(source.form_fields)).filter(
      (question) => !have.has(question.key)
    );
    onChange([...questions, ...fresh]);
    setCopyId('');
  };

  const sources = copyFrom.filter((service) => questionsFromFormFields(service.form_fields).length > 0);

  // The preview is drawn by the same code the request form uses.
  const previewFields = useMemo(() => {
    const drawable = questions.filter((question) => question.label.trim() !== '');
    return getServiceFormFields({ form_fields: formFieldsFromQuestions(drawable) } as ServiceDto);
  }, [questions]);

  return (
    <section className="catalogue-questions" aria-labelledby="catalogue-questions-title">
      <div className="catalogue-questions__head">
        <h3 id="catalogue-questions-title">Questions people answer</h3>
        <p>
          These come after the usual details (campus, date, description). Leave it empty and
          people are asked only the usual details.
        </p>
      </div>

      {questions.length === 0 ? (
        <p className="catalogue-muted">No questions yet.</p>
      ) : (
        <ol className="catalogue-questions__list">
          {questions.map((question, index) => {
            const number = index + 1;
            const problem = problems[question.uid];
            return (
              <li
                key={question.uid}
                className={`catalogue-question${problem ? ' has-problem' : ''}`}
              >
                <div className="catalogue-question__top">
                  <span className="catalogue-question__number" aria-hidden="true">
                    {number}
                  </span>
                  <input
                    type="text"
                    className="catalogue-question__label"
                    value={question.label}
                    maxLength={200}
                    placeholder="Write the question, e.g. Book title"
                    aria-label={`Question ${number}`}
                    aria-invalid={Boolean(problem)}
                    autoFocus={lastAdded.current === question.uid}
                    onChange={(event) => update(question.uid, { label: event.target.value })}
                  />
                  <div className="catalogue-question__tools">
                    <button
                      type="button"
                      className="catalogue-icon-btn"
                      aria-label={`Move question ${number} up`}
                      disabled={index === 0}
                      onClick={() => move(index, -1)}
                    >
                      <ArrowUp size={15} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="catalogue-icon-btn"
                      aria-label={`Move question ${number} down`}
                      disabled={index === questions.length - 1}
                      onClick={() => move(index, 1)}
                    >
                      <ArrowDown size={15} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="catalogue-icon-btn catalogue-icon-btn--danger"
                      aria-label={`Remove question ${number}`}
                      onClick={() => onChange(questions.filter((item) => item.uid !== question.uid))}
                    >
                      <Trash2 size={15} aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="catalogue-question__body">
                  {question.kind === 'other' ? (
                    <p className="catalogue-question__fixed">
                      Answer type: <strong>{question.originalType}</strong> (kept as saved)
                    </p>
                  ) : (
                    <label className="catalogue-question__field">
                      <span>Answer type</span>
                      <select
                        value={question.kind}
                        aria-label={`Answer type for question ${number}`}
                        onChange={(event) => changeKind(question, event.target.value as QuestionKind)}
                      >
                        {KIND_CHOICES.map((choice) => (
                          <option key={choice.kind} value={choice.kind}>
                            {choice.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}

                  <label className="catalogue-question__required">
                    <input
                      type="checkbox"
                      checked={question.required}
                      aria-label={`Question ${number} is required`}
                      onChange={(event) => update(question.uid, { required: event.target.checked })}
                    />
                    <span>Required</span>
                  </label>

                  {['text', 'textarea', 'number'].includes(question.kind) && (
                    <label className="catalogue-question__field catalogue-question__field--wide">
                      <span>Hint inside the box (optional)</span>
                      <input
                        type="text"
                        value={question.placeholder}
                        maxLength={200}
                        aria-label={`Hint for question ${number}`}
                        placeholder="e.g. Things Fall Apart"
                        onChange={(event) => update(question.uid, { placeholder: event.target.value })}
                      />
                    </label>
                  )}

                  {question.kind === 'dropdown' && (
                    <label className="catalogue-question__field catalogue-question__field--wide">
                      <span>Choices, one per line</span>
                      <textarea
                        rows={4}
                        aria-label={`Choices for question ${number}`}
                        value={question.options.join('\n')}
                        onChange={(event) =>
                          update(question.uid, {
                            options: event.target.value.split('\n'),
                            optionsEdited: true,
                          })
                        }
                      />
                    </label>
                  )}

                  {question.kind === 'yesno' && (
                    <p className="catalogue-question__fixed">
                      People choose <strong>Yes</strong> or <strong>No</strong>.
                    </p>
                  )}
                </div>

                {problem && (
                  <p className="catalogue-error" role="alert">
                    {problem}
                  </p>
                )}
              </li>
            );
          })}
        </ol>
      )}

      <div className="catalogue-questions__actions">
        <button
          type="button"
          className="catalogue-btn"
          onClick={add}
          disabled={questions.length >= MAX_QUESTIONS}
        >
          <Plus size={15} aria-hidden="true" />
          Add a question
        </button>

        {sources.length > 0 && (
          <span className="catalogue-questions__copy">
            <select
              value={copyId}
              aria-label="Copy questions from another service"
              onChange={(event) => setCopyId(event.target.value)}
            >
              <option value="">Copy questions from…</option>
              {sources.map((service) => (
                <option key={service.id} value={service.id}>
                  {service.name}
                </option>
              ))}
            </select>
            <button type="button" className="catalogue-btn" onClick={copySelected} disabled={!copyId}>
              Copy
            </button>
          </span>
        )}

        <button
          type="button"
          className="catalogue-btn catalogue-btn--ghost"
          aria-expanded={previewOpen}
          onClick={() => setPreviewOpen((open) => !open)}
        >
          {previewOpen ? <EyeOff size={15} aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />}
          {previewOpen ? 'Hide preview' : 'Preview the form'}
        </button>
      </div>

      {previewOpen && (
        <div className="catalogue-questions__preview" aria-label="Preview of the questions">
          {previewFields.length === 0 ? (
            <p className="catalogue-muted">Add a question to see how it will look.</p>
          ) : (
            <ServiceFormFields
              fields={previewFields}
              values={previewValues}
              errors={{}}
              attachments={[]}
              filesByField={{}}
              onChange={(key, value) =>
                setPreviewValues((current) => {
                  const next = { ...current };
                  if (value === undefined) delete next[key];
                  else next[key] = value;
                  return next;
                })
              }
              onFileChange={() => undefined}
            />
          )}
        </div>
      )}
    </section>
  );
};

export default QuestionEditor;
