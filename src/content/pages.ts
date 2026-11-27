/**
 * Teks antarmuka per seksi halaman tunggal: judul seksi dan label tombol.
 * Tidak berisi klaim baru tentang perusahaan — data dan kalimat perusahaan
 * tetap diambil dari company.json. Nada: DESIGN.md §11.
 */
export const heroCopy = {
  primary: { section: "services", label: "View services" },
  secondary: { section: "contact", label: "Contact us" },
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
  capabilitiesTitle: "Capabilities",
} as const;

export const officesCopy = {
  title: "Our Office",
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
  officesTitle: "Office phones",
} as const;

export const notFoundCopy = {
  code: "404",
  title: "Page not found",
  action: { href: "/", label: "Back to Home" },
} as const;

export const loginCopy = {
  sectionNumber: "STAFF",
  sectionLabel: "Portal",
  title: "Staff Login",
  subtitle: "Sign in with your internal staff credentials.",
  backHome: "Back to Home",
  emailLabel: "Email",
  emailPlaceholder: "name@company.co.id",
  passwordLabel: "Password",
  showPassword: "Show password",
  hidePassword: "Hide password",
  submit: "Sign in",
  submitting: "Signing in...",
  provisionNote: "Access is restricted to authorized staff. Accounts are provisioned by an administrator.",
  errors: {
    invalidEmail: "Enter a valid email address.",
    passwordRequired: "Enter your password.",
    invalidCredentials: "Invalid email or password.",
    unavailable: "Authentication service is not available yet.",
  },
} as const;
