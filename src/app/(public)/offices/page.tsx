import type { Metadata } from "next";
import { OfficeMapJava } from "@/components/map/OfficeMapJava";
import { OfficeCard } from "@/components/sections/OfficeCard";
import { PageHeader } from "@/components/ui/PageHeader";
import { officesCopy } from "@/content/pages";
import { company, offices } from "@/lib/content";

export const metadata: Metadata = {
  title: officesCopy.title,
  description: `${company.legalName} offices: ${offices
    .map((office) => `${office.city} (${office.type})`)
    .join(", ")}.`,
};

export default function OfficesPage() {
  const approximate = offices.some((office) => office.coordinatePrecision === "approximate-area");

  return (
    <>
      <PageHeader title={officesCopy.title} />

      {/* Fase 1: peta statis level Jawa. Fase 2: zoom kamera + tombol kota + Skip map. */}
      <section aria-label={officesCopy.mapLabel} className="site-container">
        <OfficeMapJava offices={offices} label={officesCopy.mapLabel} />
        {approximate ? (
          <p className="label-mono mt-3 text-muted">{officesCopy.approximateNote}</p>
        ) : null}
      </section>

      {/* Daftar alamat sebagai HTML biasa: SEO, pembaca layar, tanpa JS */}
      <section aria-labelledby="addresses" className="site-container py-section">
        <h2 id="addresses" className="text-h2">
          {officesCopy.listTitle}
        </h2>
        <ul className="mt-10 grid gap-4 md:grid-cols-3">
          {offices.map((office) => (
            <li key={office.id}>
              <OfficeCard office={office} />
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
