/**
 * Daftar seksi utama satu halaman publik. Dipakai bersama oleh navigation.ts dan next.config.mjs
 * agar pengalihan route lama tetap konsisten tanpa memicu transpilasi TypeScript saat build.
 */
export const sections = [
  { id: "about", number: "01", label: "About" },
  { id: "services", number: "02", label: "Services" },
  { id: "offices", number: "03", label: "Offices" },
  { id: "experience", number: "04", label: "Experiences" },
  { id: "partners", number: "05", label: "Partners" },
  { id: "contact", number: "06", label: "Contact" },
];
