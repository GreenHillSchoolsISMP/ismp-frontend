import { useQuery } from '@tanstack/react-query';
import { fetchAppInfo } from '../../../api/ismp';
import type { AppInfoDto } from '../../../api/types';
import { queryKeys } from '../../../hooks/useCatalogue';

/**
 * The app info as the public page reads it. The switch lives in `features`,
 * which the backend adds when it is ready, so the shared `AppInfoDto` is left
 * alone and only widened here.
 */
export type PublicAppInfoDto = AppInfoDto & {
  features?: { public_identity_check?: boolean };
};

/**
 * Whether the backend can check the details asked for in "Confirm it's you":
 * `features.public_identity_check` in `GET /app-info/`. A missing field, a
 * false one, or a call that fails all mean "not connected", which the pop-up
 * says out loud instead of pretending the details were looked at.
 *
 * The answer is shared with everything else that reads the app info, so it is
 * fetched once and cached for the visit.
 */
export function usePublicIdentityCheck(): boolean {
  const query = useQuery({
    queryKey: queryKeys.appInfo,
    queryFn: async (): Promise<PublicAppInfoDto> => fetchAppInfo(),
  });

  return query.data?.features?.public_identity_check === true;
}
