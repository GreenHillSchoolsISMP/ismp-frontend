import { Calendar } from 'lucide-react';
import type { ReportDraft, ReportErrors } from '../../types';
import { maxLocalDateTime } from '../../datetime';
import { DoneNote } from '../../../../components/ReportForm/parts/DoneNote';
import { FieldError, invalidProps } from '../../../../components/ReportForm/parts/fieldState';
import { FileDrop } from '../../../../components/ReportForm/parts/FileDrop';
import { PartOneSummary } from '../../../../components/ReportForm/parts/PartOneSummary';

interface PartTwoFieldsProps {
  draft: ReportDraft;
  errors: ReportErrors;
  /** Names for the part 1 answers, not their ids. */
  subcategory: string;
  campus: string;
  files: readonly File[];
  /** True once all five required details are answered. */
  allFilled: boolean;
  onWhen: (value: string) => void;
  onDescription: (value: string) => void;
  onFiles: (files: File[]) => void;
  onEditPartOne: () => void;
}

/**
 * The body of part 2: a recap of part 1, the two remaining questions and the
 * optional attachments. The green note takes over from the progress bar, and
 * only appears once there is nothing left to ask.
 */
export function PartTwoFields({
  draft,
  errors,
  subcategory,
  campus,
  files,
  allFilled,
  onWhen,
  onDescription,
  onFiles,
  onEditPartOne,
}: PartTwoFieldsProps) {
  return (
    <>
      <PartOneSummary
        subcategory={subcategory}
        campus={campus}
        where={draft.where}
        onEdit={onEditPartOne}
      />

      <DoneNote show={allFilled} />

      <div className="pr-grid2">
        <div className="pr-field">
          <label htmlFor="pr-f-when">When did it happen?</label>
          <div className="pr-inp">
            <Calendar className="pr-ico" aria-hidden="true" />
            <input
              className="pr-input"
              id="pr-f-when"
              type="datetime-local"
              max={maxLocalDateTime()}
              value={draft.when}
              onChange={(event) => onWhen(event.target.value)}
              {...invalidProps({ errors, field: 'when' })}
            />
          </div>
          <FieldError errors={errors} field="when" />
        </div>

        <div className="pr-field pr-full">
          <label htmlFor="pr-f-description">What happened?</label>
          <textarea
            className="pr-input"
            id="pr-f-description"
            placeholder="Describe what you saw, when it started and anyone affected (at least 10 characters)"
            value={draft.description}
            onChange={(event) => onDescription(event.target.value)}
            {...invalidProps({ errors, field: 'description' })}
          />
          <FieldError errors={errors} field="description" />
        </div>

        <FileDrop files={files} onChange={onFiles} />
      </div>
    </>
  );
}
