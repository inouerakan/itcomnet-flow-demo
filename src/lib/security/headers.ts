/**
 * Re-ekspor tipe dan implementasi header keamanan (AGENTS.md §7).
 * Implementasi utama berada di headers.mjs agar next.config.mjs tidak mengimpor modul TypeScript.
 */
export type HeaderOptions = { isDev: boolean; isHttps: boolean };
export type Header = { key: string; value: string };

export {
  contentSecurityPolicy,
  portalCacheHeaders,
  privateAreaHeaders,
  securityHeaders,
} from "./headers.mjs";
