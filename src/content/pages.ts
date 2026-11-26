/**
 * Teks antarmuka per halaman: judul seksi, label tombol, deskripsi metadata.
 * Tidak berisi klaim baru tentang perusahaan — data dan kalimat perusahaan
 * tetap diambil dari company.json. Nada: DESIGN.md §11.
 */
export const homeCopy = {
  heroActions: {
    primary: { href: "/services", label: "View services" },
    secondary: { href: "/contact", label: "Contact us" },
  },
  sections: {
    about: { number: "01", label: "About", action: { href: "/about", label: "About us" } },
    services: { number: "02", label: "Services", action: { href: "/services", label: "View services" } },
    offices: { number: "03", label: "Offices", action: { href: "/offices", label: "See our offices" } },
    experience: {
      number: "04",
      label: "Experience",
      action: { href: "/experience", label: "View all clients" },
    },
    partners: {
      number: "05",
      label: "Partners",
      action: { href: "/partners", label: "View all partners" },
    },
  },
  /** Jumlah logo klien pilihan di Home (BUILD_PLAN §2.1: 8–12). */
  featuredClientCount: 12,
} as const;

export const aboutCopy = {
  title: "About us",
  valueLabel: "Principle",
  valueStatement: "Value for Money",
  photosLabel: "Workplace",
  legal: {
    id: "legal",
    label: "Legal",
    title: "Business classification (KBLI)",
    codeHeader: "KBLI",
    titleHeader: "Business field",
    groups: {
      beforeJobCreationLaw: "Before the Job Creation Law",
      riskBased: "Risk-based licensing",
    },
  },
} as const;

export const servicesCopy = {
  title: "Services",
  listLabel: "Our services",
  progressLabel: "Service",
  capabilitiesTitle: "Capabilities",
} as const;

export const officesCopy = {
  title: "Our Office",
  mapLabel: "Map of our offices on Java, Indonesia",
  listTitle: "Addresses",
  openInMaps: "Open in Maps",
  approximateNote: "Map positions are approximate.",
  newTab: "opens in a new tab",
  skipMap: "Skip map",
  citiesLabel: "Jump to office",
  summaryTitle: "Our offices",
  approximate: "approx.",
} as const;

export const experienceCopy = {
  title: "Experience",
  sitesLabel: "Sites",
  chooseSite: "Choose a site",
} as const;

export const partnersCopy = {
  title: "Technology Partners",
  pause: "Pause logos",
  play: "Play logos",
} as const;

export const contactCopy = {
  title: "Contact us",
  phoneLabel: "Phone",
  emailLabel: "Email",
  officesTitle: "Offices",
} as const;

export const notFoundCopy = {
  code: "404",
  title: "Page not found",
  action: { href: "/", label: "Back to Home" },
} as const;
