import { readFileSync } from "node:fs";
import { join } from "node:path";

export type LogoDimensions = {
  width: number;
  height: number;
};

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const dimensionCache = new Map<string, LogoDimensions | null>();

/**
 * Membaca dimensi piksel PNG langsung dari header IHDR di `public/`
 * agar logo dapat diskalakan proporsional tanpa bergantung pada dimensi hardcoded.
 */
export function readPublicImageDimensions(assetPath: string): LogoDimensions | undefined {
  const cached = dimensionCache.get(assetPath);
  if (cached !== undefined) return cached ?? undefined;

  if (!assetPath.startsWith("/")) {
    dimensionCache.set(assetPath, null);
    return undefined;
  }

  try {
    const filePath = join(process.cwd(), "public", assetPath.slice(1));
    const buffer = readFileSync(filePath);
    if (buffer.length >= 24 && buffer.subarray(0, 8).equals(PNG_SIGNATURE)) {
      const dims = {
        width: buffer.readUInt32BE(16),
        height: buffer.readUInt32BE(20),
      };
      if (dims.width > 0 && dims.height > 0) {
        dimensionCache.set(assetPath, dims);
        return dims;
      }
    }
  } catch {
    // Abaikan file tidak ditemukan; pemanggil jatuh ke mode kotak penuh.
  }

  dimensionCache.set(assetPath, null);
  return undefined;
}

export function withLogoDimensions<T extends { logo: string }>(
  items: readonly T[],
): (T & Partial<LogoDimensions>)[] {
  return items.map((item) => {
    const dims = readPublicImageDimensions(item.logo);
    return dims ? { ...item, ...dims } : { ...item };
  });
}
