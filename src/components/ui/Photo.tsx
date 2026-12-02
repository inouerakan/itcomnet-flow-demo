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
  maxHeight,
  aspectRatio,
  objectPosition = "center",
}: {
  media: Media;
  sizes: string;
  className?: string;
  eager?: boolean;
  motion?: "reveal" | "parallax";
  /** Isi penuh wadah (untuk rasio seragam seperti `aspect-video` di grid). */
  cover?: boolean;
  /** Batasi tinggi proporsional ke tinggi viewport tanpa memotong foto. */
  maxHeight?: string;
  /** Rasio lebar/tinggi wadah saat `cover` + `maxHeight` dipakai bersama (mis. `1` untuk `1:1`). */
  aspectRatio?: number;
  /** Posisi fokus gambar saat memakai `cover`. */
  objectPosition?: "center" | "top";
}) {
  const baseScale = media.roundedCorners ? ROUNDED_CROP_SCALE : 1;
  const ratioExpression = aspectRatio ? String(aspectRatio) : `${media.width} / ${media.height}`;
  const maxWidth = maxHeight
    ? `min(${media.width}px, calc(${maxHeight} * ${ratioExpression}))`
    : media.width;
  return (
    <div
      data-photo=""
      data-base-scale={baseScale}
      data-reveal={motion === "reveal" ? "image" : undefined}
      data-parallax={motion === "parallax" ? "" : undefined}
      className={`overflow-hidden bg-line ${className}`}
      style={{ maxWidth }}
    >
      <Image
        src={media.src}
        width={media.width}
        height={media.height}
        alt={media.alt}
        sizes={sizes}
        loading={eager ? "eager" : "lazy"}
        className={
          cover
            ? `block h-full w-full object-cover ${objectPosition === "top" ? "object-top" : "object-center"}`
            : "block h-auto w-full"
        }
        style={baseScale === 1 ? undefined : { transform: `scale(${baseScale})` }}
      />
    </div>
  );
}
