/**
 * Label antarmuka dan peta navigasi (BUILD_PLAN.md §1).
 * Ini teks UI, bukan data perusahaan; data perusahaan tetap di company.json.
 */
export const primaryNav = [
  { href: "/about", label: "About" },
  { href: "/services", label: "Services" },
  { href: "/offices", label: "Offices" },
  { href: "/experience", label: "Experience" },
  { href: "/partners", label: "Partners" },
  { href: "/contact", label: "Contact" },
] as const;

/** Selalu dirender dengan prefetch={false}: halaman login tidak diprefetch dari halaman publik. */
export const staffLogin ={ href: "/login", label: "Staff Login" } as const;

export const ui = {
  skipToContent: "Skip to content",
  menuOpen: "Menu",
  menuClose: "Close",
  menuTitle: "Site navigation",
  homeLabel: "Home",
  timeZone: "Asia/Jakarta",
  timeZoneLabel: "WIB",
  since: "Since",
  footerNavTitle: "Navigate",
  footerContactTitle: "Contact",
} as const;
