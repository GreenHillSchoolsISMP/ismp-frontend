import { MapPin } from 'lucide-react';
import type { GeolocationState } from '../../../pages/PublicReport/hooks/useGeolocation';
import type { PlaceNameState } from '../../../pages/PublicReport/hooks/usePlaceName';

interface LocationCardProps {
  state: GeolocationState;
  /** The name of the place the reading points at, once it is known. */
  placeName?: PlaceNameState;
  onRequest: () => void;
}

/**
 * The "Turn on your location" card above the part 1 fields. It offers a GPS
 * reading as a shortcut for the free-text place, and reports what the browser
 * said if that is not possible.
 */
export function LocationCard({ state, placeName, onRequest }: LocationCardProps) {
  if (state.status === 'success') {
    const metres = Math.max(1, Math.round(state.accuracy));
    return (
      <div className="pr-loc pr-loc-ok" role="status">
        <MapPin className="pr-ico" aria-hidden="true" />
        <span>
          <b>Location added</b>
          {placeName?.status === 'loading'
            ? 'Finding the name of the place… '
            : placeName?.place
              ? `${placeName.place}. `
              : ''}
          Accurate to about {metres} m. Add the block or room after it if you
          can.
        </span>
        <button type="button" className="pr-linkbtn" onClick={onRequest}>
          Update
        </button>
      </div>
    );
  }

  if (state.status === 'loading') {
    return (
      <div className="pr-loc" role="status">
        <MapPin className="pr-ico" aria-hidden="true" />
        <span>
          <b>Getting your location…</b>
          If your phone asks, tap Allow.
        </span>
      </div>
    );
  }

  return (
    <div className={state.status === 'error' ? 'pr-loc pr-loc-bad' : 'pr-loc'}>
      <MapPin className="pr-ico" aria-hidden="true" />
      <span>
        <b>Turn on your location</b>
        Switch on Location (GPS) on your phone, then tap the button and we’ll
        fill in where you are.
        {state.status === 'error' ? (
          <span className="pr-loc-err" role="alert">
            {state.message}
          </span>
        ) : null}
      </span>
      <button
        type="button"
        className="pr-btn pr-btn-navy pr-loc-btn"
        onClick={onRequest}
      >
        <MapPin className="pr-ico" aria-hidden="true" />
        Use my location
      </button>
    </div>
  );
}
