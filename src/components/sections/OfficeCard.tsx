import { ArrowSquareOutIcon, PhoneIcon } from "@phosphor-icons/react/ssr";
import { officesCopy } from "@/content/pages";
import { toTelHref, type Office } from "@/lib/content";

/** Tautan peta memakai alamat, karena koordinat masih perkiraan area. */
export function mapsHref(office: Office): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(office.address)}`;
}

/** Kartu kantor (DESIGN.md §6): garis kiri 6px orange, tipe mono, kota h3, alamat, telepon, Open in Maps. */
export function OfficeCard({
  office,
  headingLevel = "h3",
}: {
  office: Office;
  headingLevel?: "h2" | "h3" | "h4";
}) {
  const Heading = headingLevel;
  return (
    <article
      id={office.id}
      className="flex h-full scroll-mt-24 flex-col border-l-[6px] border-orange bg-surface p-6"
    >
      <p className="label-mono text-charcoal">{office.type}</p>
      <Heading className="mt-2 text-h3">{office.city}</Heading>
      <address className="mt-4 max-w-prose not-italic">{office.address}</address>
      <a
        href={toTelHref(office.phone)}
        className="mt-3 inline-flex min-h-touch items-center gap-2 self-start underline-offset-4 hover:underline"
      >
        <PhoneIcon size={20} aria-hidden="true" />
        <span>{office.phone}</span>
      </a>
      <a
        href={mapsHref(office)}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-auto inline-flex min-h-touch items-center gap-2 self-start pt-4 font-medium text-orange-ink underline-offset-4 hover:underline"
      >
        <span>
          {officesCopy.openInMaps}
          <span className="sr-only"> — {office.city} ({officesCopy.newTab})</span>
        </span>
        <ArrowSquareOutIcon size={20} aria-hidden="true" />
      </a>
    </article>
  );
}
