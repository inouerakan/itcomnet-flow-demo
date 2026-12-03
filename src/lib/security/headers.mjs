/**
 * Header keamanan (AGENTS.md §7). Dipakai bersama oleh next.config.mjs dan headers.ts
 * agar next.config.mjs tidak memuat modul TypeScript di lingkungan WASM/SWC.
 *
 * CSP halaman publik TANPA nonce: halaman publik dirender statis, sedangkan nonce memaksa
 * semua halaman menjadi dinamis (lihat node_modules/next/dist/docs/01-app/02-guides/
 * content-security-policy.md, "Without Nonces"). Next.js butuh skrip inline untuk payload RSC,
 * sehingga script-src memakai 'unsafe-inline'. Halaman publik tidak menerima input pengguna.
 * Area /login dan /portal (dinamis, Fase 3) akan memakai CSP ketat berbasis nonce lewat proxy.ts.
 */
export function contentSecurityPolicy({ isDev, isHttps }) {
  const directives = {
    "default-src": ["'self'"],
    "script-src": ["'self'", "'unsafe-inline'", ...(isDev ? ["'unsafe-eval'"] : [])],
    // React dan GSAP menulis atribut style (transform/opacity) saat runtime.
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:"],
    "font-src": ["'self'"],
    "connect-src": ["'self'", ...(isDev ? ["ws:"] : [])],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
    "manifest-src": ["'self'"],
    "worker-src": ["'self'", "blob:"],
  };
  const policy = Object.entries(directives).map(([name, values]) => `${name} ${values.join(" ")}`);
  if (isHttps) policy.push("upgrade-insecure-requests");
  return policy.join("; ");
}

export function securityHeaders(options) {
  const headers = [
    { key: "Content-Security-Policy", value: contentSecurityPolicy(options) },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    // Cadangan untuk browser lama; frame-ancestors di CSP adalah aturan utamanya.
    { key: "X-Frame-Options", value: "DENY" },
    {
      key: "Permissions-Policy",
      value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
    },
  ];
  // HSTS hanya bermakna di HTTPS. Tanpa "preload" sampai pemilik domain menyetujuinya.
  if (options.isHttps) {
    headers.push({ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" });
  }
  return headers;
}

/** /login dan /portal: tidak diindeks, respons portal tidak di-cache publik (AGENTS.md §7). */
export const privateAreaHeaders = [
  { key: "X-Robots-Tag", value: "noindex, nofollow" },
];

export const portalCacheHeaders = [
  { key: "Cache-Control", value: "private, no-store, max-age=0" },
];
