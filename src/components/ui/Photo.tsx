import Image from "next/image";
import type { Media } from "@/content/media";

/**
 * Foto dengan radius 0 (DESIGN.md §4). Lebar tampil dibatasi ke lebar asli
 * karena aset PDF beresolusi rendah (DESIGN.md §10).
 * Sudut membulat bawaan PDF dipotong dengan skala kecil di dalam wadah overflow-hidden.
 */
export function Photo({
  media,
  sizes,
  className = "",
  eager = false,
}: {
  media: Media;
  sizes: string;
  className?: string;
  eager?: boolean;
}) {
  return (
    <div
      data-photo=""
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
        className={`block h-auto w-full ${media.roundedCorners ? "scale-[1.08]" : ""}`}
      />
    </div>
  );
}
