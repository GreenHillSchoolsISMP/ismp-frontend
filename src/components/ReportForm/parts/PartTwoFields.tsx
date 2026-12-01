import { FileText, MapPin } from 'lucide-react';
import type { ReportDraft } from '../../../pages/PublicReport/types';
import type { GeolocationState } from '../../../pages/PublicReport/hooks/useGeolocation';
import type { PlaceNameState } from '../../../pages/PublicReport/hooks/usePlaceName';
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
  /** The name of the place the GPS found, once it is known. */
  placeName?: PlaceNameState;
  onRequestLocation: () => void;
  onLocation: (value: string) => void;
  onDescription: (value: string) => void;
  onFiles: (files: File[]) => void;
}

type PlaceProps = Pick<
  PartTwoFieldsProps,
  | 'draft'
  | 'errors'
  | 'locationState'
  | 'placeName'
  | 'onRequestLocation'
  | 'onLocation'
>;

type StoryProps = Pick<
  PartTwoFieldsProps,
  'draft' | 'errors' | 'files' | 'onDescription' | 'onFiles'
> & {
  /** Only photos are taken, as on the public form. */
  photosOnly?: boolean;
};

/** Where it happened: the place, with the GPS reading that fills it. */
export function PlaceFields({
  draft,
  errors,
  locationState,
  placeName,
  onRequestLocation,
  onLocation,
}: PlaceProps) {
  return (
    <div className="pr-field pr-full">
      <label htmlFor="pr-f-location" data-required="true">
        Location
      </label>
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
      <LocationCard
        state={locationState}
        placeName={placeName}
        onRequest={onRequestLocation}
      />
    </div>
  );
}

/** What happened, in words, plus the optional attachments. */
export function StoryFields({
  draft,
  errors,
  files,
  onDescription,
  onFiles,
  photosOnly,
}: StoryProps) {
  return (
    <>
      <div className="pr-field pr-full">
        <label htmlFor="pr-f-description" data-required="true">
          Description
        </label>
        <div className="pr-inp pr-inp-top">
          <FileText className="pr-ico" aria-hidden="true" />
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
        </div>
        <span className="pr-count">
          {draft.description.length}/{DESCRIPTION_LIMIT}
        </span>
        <FieldError errors={errors} field="description" />
      </div>

      <div className="pr-full">
        <AttachmentUpload
          files={files}
          onChange={onFiles}
          photosOnly={photosOnly}
        />
      </div>
    </>
  );
}

/** Both halves together, as the old second part showed them. */
export function PartTwoFields(props: PartTwoFieldsProps) {
  return (
    <div className="pr-grid2">
      <PlaceFields {...props} />
      <StoryFields {...props} />
    </div>
  );
}
