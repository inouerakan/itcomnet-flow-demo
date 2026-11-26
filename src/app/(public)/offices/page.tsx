import type { Metadata } from "next";
import { OfficesMapExperience } from "@/components/map/OfficesMapExperience";
import { OfficeCard } from "@/components/sections/OfficeCard";
import { officesCopy } from "@/content/pages";
import { company, offices } from "@/lib/content";

export const metadata: Metadata = {
  alternates: { canonical: "/offices" },
  title: officesCopy.title,
  description: `${company.legalName} offices: ${offices
    .map((office) => `${office.city} (${office.type})`)
    .join(", ")}.`,
};

export default function OfficesPage() {
  return (
    <>
      {/* Peta zoom (judul h1 ada di dalamnya) */}
      <OfficesMapExperience offices={offices} />

      {/* Daftar alamat sebagai HTML biasa: SEO, pembaca layar, tanpa JS */}
      <section
        id="addresses"
        tabIndex={-1}
        aria-labelledby="addresses-title"
        className="site-container scroll-mt-24 py-section focus:outline-none"
      >
        <h2 id="addresses-title" className="text-h2">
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
