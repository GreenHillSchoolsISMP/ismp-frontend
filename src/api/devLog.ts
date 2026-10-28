import { apiClient } from "./client";

/**
 * Development-only breadcrumb telling which backend the app is talking to.
 * `import.meta.env.DEV` is false in production builds, so neither the log nor
 * its message survives `npm run build`.
 */
export function logApiBaseUrl(): void {
  if (!import.meta.env.DEV) return;
  console.info(`ISMP API: ${apiClient.defaults.baseURL ?? ""}`);
}
