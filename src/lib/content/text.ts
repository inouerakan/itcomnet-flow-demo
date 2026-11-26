/**
 * Memecah tagline menjadi baris judul hero (BUILD_PLAN §2.1):
 * "ICT Solutions & Systems Integration" -> ["ICT Solutions", "& Systems", "Integration"].
 * Patah baris sebelum "&" dan sebelum kata terakhir.
 */
export function splitHeroLines(tagline: string): string[] {
  return tagline
    .trim()
    .split(/\s+(?=&)|\s+(?=\S+$)/)
    .filter((line) => line.length > 0);
}

/** "PLN Nusantara Power" -> "pln-nusantara-power" (untuk id elemen). */
export function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-");
}
