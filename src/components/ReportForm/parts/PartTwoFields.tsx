import { MapPin } from 'lucide-react';
import type { ReportDraft } from '../../../pages/PublicReport/types';
import type { GeolocationState } from '../../../pages/PublicReport/hooks/useGeolocation';
import type { IncidentFormErrors } from '../types';
import { FieldError, invalidProps } from './fieldState';
import { AttachmentUpload } from './AttachmentUpload';
import { LocationCard } from './LocationCard';

/** The description box stops here, as it does for staff. */
const DESCRIPTION_LIMIT = 1000;

interface PartTwoFieldsProps {
  draft: ReportDraft;
  errors: IncidentFormErrors;
  files: readonly File[];
  locationState: GeolocationState;
  onRequestLocation: () => void;
  onLocation: (value: string) => void;
  onDescription: (value: string) => void;
  onFiles: (files: File[]) => void;
}

/**
 * The body of part 2: where it happened, what happened and the optional
 * attachments. The part 1 recap and the "Completed" pill sit above it, so the
 * two variants read the same.
 */
export function PartTwoFields({
  draft,
  errors,
  files,
  locationState,
  onRequestLocation,
  onLocation,
  onDescription,
  onFiles,
}: PartTwoFieldsProps) {
  return (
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

      <div className="pr-full">
        <AttachmentUpload files={files} onChange={onFiles} />
      </div>
    </div>
  );
}
