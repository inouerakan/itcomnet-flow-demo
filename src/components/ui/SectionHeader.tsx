import { sectionMeta, type SectionId } from "@/content/navigation";
import { SectionLabel } from "./SectionLabel";

/**
 * Kepala seksi halaman tunggal: label bernomor ("01  ABOUT"), judul h2, garis aksen 64×3px.
 * `titleId` dipakai sebagai aria-labelledby oleh <section>.
 */
export function SectionHeader({
  section,
  title,
  titleId,
  className = "",
}: {
  section: SectionId;
  title: string;
  titleId: string;
  className?: string;
}) {
  const meta = sectionMeta(section);
  return (
    <header className={`site-container pb-12 md:pb-16 ${className}`}>
      <SectionLabel number={meta.number}>{meta.label}</SectionLabel>
      <h2 id={titleId} className="mt-6 max-w-[16ch] text-h1">
        {title}
      </h2>
      <span aria-hidden="true" className="accent-rule mt-6" data-reveal="draw" />
    </header>
  );
}
