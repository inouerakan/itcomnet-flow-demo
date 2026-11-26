import type { Metadata } from "next";
import { LogoTile } from "@/components/ui/LogoTile";
import { PageHeader } from "@/components/ui/PageHeader";
import { partnersCopy } from "@/content/pages";
import { company, technologyPartners } from "@/lib/content";

export const metadata: Metadata = {
  title: partnersCopy.title,
  description: `${company.legalName} technology partners: ${technologyPartners
    .map((partner) => partner.name)
    .join(", ")}.`,
};

export default function PartnersPage() {
  return (
    <>
      <PageHeader title={partnersCopy.title} />
      {/* Fase 2: dua baris marquee (aria-hidden) di atas grid ini. Grid tetap sumber utama. */}
      <section aria-label={partnersCopy.title} className="site-container pb-section">
        <ul className="grid grid-cols-2 gap-2 md:grid-cols-4 lg:grid-cols-6">
          {technologyPartners.map((partner) => (
            <li key={partner.name}>
              <LogoTile
                name={partner.name}
                logo={partner.logo}
                sizes="(min-width: 1024px) 12vw, (min-width: 768px) 17vw, 34vw"
              />
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
