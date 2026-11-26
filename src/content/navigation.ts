/**
 * Label antarmuka dan peta navigasi. Situs publik adalah SATU halaman panjang;
 * navigasi menggulir ke seksi (id) di halaman tersebut.
 * Ini teks UI, bukan data perusahaan; data perusahaan tetap di company.json.
 */
export const sections = [
  { id: "about", number: "01", label: "About" },
  { id: "services", number: "02", label: "Services" },
  { id: "offices", number: "03", label: "Offices" },
  { id: "experience", number: "04", label: "Experience" },
  { id: "partners", number: "05", label: "Partners" },
  { id: "contact", number: "06", label: "Contact" },
] as const;

export type SectionId = (typeof sections)[number]["id"];

export const sectionHref = (id: SectionId) => `/#${id}`;

export function sectionMeta(id: SectionId) {
  const section = sections.find((s) => s.id === id);
  if (!section) throw new Error(`Seksi tidak dikenal: ${id}`);
  return section;
}

/** Selalu dirender dengan prefetch={false}: halaman login tidak diprefetch dari halaman publik. */
export const staffLogin = { href: "/login", label: "Staff Login" } as const;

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
