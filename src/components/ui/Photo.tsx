import Image from "next/image";
import type { Media } from "@/content/media";

/** Skala dasar untuk memotong sudut membulat bawaan PDF. */
const ROUNDED_CROP_SCALE = 1.08;

/**
 * Foto dengan radius 0 (DESIGN.md §4). Lebar tampil dibatasi ke lebar asli
 * karena aset PDF beresolusi rendah (DESIGN.md §10).
 * `motion`: "reveal" (image reveal) atau "parallax" (±8%), dijalankan oleh components/motion.
 */
export function Photo({
  media,
  sizes,
  className = "",
  eager = false,
  motion,
  cover = false,
}: {
  media: Media;
  sizes: string;
  className?: string;
  eager?: boolean;
  motion?: "reveal" | "parallax";
  /** Isi penuh wadah (untuk rasio seragam seperti `aspect-video` di grid). */
  cover?: boolean;
}) {
  const baseScale = media.roundedCorners ? ROUNDED_CROP_SCALE : 1;
  return (
    <div
      data-photo=""
      data-base-scale={baseScale}
      data-reveal={motion === "reveal" ? "image" : undefined}
      data-parallax={motion === "parallax" ? "" : undefined}
      className={`overflow-hidden bg-line ${className}`}
      style={{ maxWidth: media.width }}
    >
      <Image
        src={media.src}
        width={media.width}
        height={media.height}
        alt={media.alt}
        sizes={sizes}
        loading={eager ? "eager" : "lazy"}
        className={cover ? "block h-full w-full object-cover" : "block h-auto w-full"}
        style={baseScale === 1 ? undefined : { transform: `scale(${baseScale})` }}
      />
    </div>
  );
}
