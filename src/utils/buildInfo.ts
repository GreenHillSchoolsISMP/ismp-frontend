/**
 * What this bundle was built from. `vite.config.ts` replaces the three
 * constants when the bundle is built, so these values change with every deploy
 * and never need a hand-edited version number.
 */

export const APP_VERSION: string = __APP_VERSION__;

export const GIT_COMMIT: string = __GIT_COMMIT__;

/** `YYYY-MM-DD HH:MM`, the moment the bundle was built. */
export const BUILD_DATE: string = __BUILD_DATE__;

/** e.g. `0.1.0 · d92453e · 2026-12-08 14:07` */
export const BUILD_LABEL = `${APP_VERSION} · ${GIT_COMMIT} · ${BUILD_DATE}`;
