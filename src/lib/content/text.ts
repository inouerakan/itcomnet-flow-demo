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

/**
 * Memecah nama resmi untuk layar pembuka: kata terakhir di baris kedua.
 * "PT. ITCOM NET INDOHADETAMA" -> ["PT. ITCOM NET", "INDOHADETAMA"].
 */
export function splitLegalName(name: string): [string, string] {
  const words = name.trim().split(/\s+/);
  if (words.length < 2) return [name.trim(), ""];
  return [words.slice(0, -1).join(" "), words[words.length - 1] ?? ""];
}
