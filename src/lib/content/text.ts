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
