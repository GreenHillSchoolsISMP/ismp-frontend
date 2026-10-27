import { MapPin } from 'lucide-react';
import type { ReportDraft, ReportErrors } from '../../types';
import type { GeolocationState } from '../../hooks/useGeolocation';
import { DoneNote } from '../../../../components/ReportForm/parts/DoneNote';
import { FieldError, invalidProps } from '../../../../components/ReportForm/parts/fieldState';
import { FileDrop } from '../../../../components/ReportForm/parts/FileDrop';
import { LocationCard } from '../../../../components/ReportForm/parts/LocationCard';
import { PartOneSummary } from '../../../../components/ReportForm/parts/PartOneSummary';

/** The description box stops here, as it does for staff. */
const DESCRIPTION_LIMIT = 1000;

interface PartTwoFieldsProps {
  draft: ReportDraft;
  errors: ReportErrors;
  /** Names for the part 1 answers, not their ids. */
  title: string;
  subcategory: string;
  campus: string;
  files: readonly File[];
  /** True once all five required details are answered. */
  allFilled: boolean;
  locationState: GeolocationState;
  onRequestLocation: () => void;
  onLocation: (value: string) => void;
  onDescription: (value: string) => void;
  onFiles: (files: File[]) => void;
  onEditPartOne: () => void;
}

/**
 * The body of part 2: a recap of part 1, where it happened, what happened and
 * the optional attachments. The green note takes over from the progress bar,
 * and only appears once there is nothing left to ask.
 */
export function PartTwoFields({
  draft,
  errors,
  title,
  subcategory,
  campus,
  files,
  allFilled,
  locationState,
  onRequestLocation,
  onLocation,
  onDescription,
  onFiles,
  onEditPartOne,
}: PartTwoFieldsProps) {
  return (
    <>
      <PartOneSummary
        title={title}
        subcategory={subcategory}
        campus={campus}
        onEdit={onEditPartOne}
      />

      <DoneNote show={allFilled} />

      <div className="pr-grid2">
        <div className="pr-field pr-full">
          <label htmlFor="pr-f-location">Location</label>
          <div className="pr-inp">
            <MapPin className="pr-ico" aria-hidden="true" />
            <input
              className="pr-input"
              id="pr-f-location"
              type="text"
              placeholder="e.g. Classroom 2A, Playground, Main Office..."
              value={draft.location}
              onChange={(event) => onLocation(event.target.value)}
              {...invalidProps({ errors, field: 'location' })}
            />
          </div>
          <FieldError errors={errors} field="location" />
          {/* The GPS reading fills the same field, so it sits with it. */}
          <LocationCard state={locationState} onRequest={onRequestLocation} />
        </div>

        <div className="pr-field pr-full">
          <label htmlFor="pr-f-description">Description</label>
          <textarea
            className="pr-input"
            id="pr-f-description"
            rows={4}
            maxLength={DESCRIPTION_LIMIT}
            placeholder="Please describe what happened, including relevant details..."
            value={draft.description}
            onChange={(event) => onDescription(event.target.value)}
            {...invalidProps({ errors, field: 'description' })}
          />
          <span className="pr-count">
            {draft.description.length}/{DESCRIPTION_LIMIT}
          </span>
          <FieldError errors={errors} field="description" />
        </div>

        <FileDrop files={files} onChange={onFiles} />
      </div>
    </>
  );
}
