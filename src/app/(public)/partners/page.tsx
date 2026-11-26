import type { Metadata } from "next";
import { LogoMarquee } from "@/components/motion/LogoMarquee";
import { LogoTile } from "@/components/ui/LogoTile";
import { PageHeader } from "@/components/ui/PageHeader";
import { partnersCopy } from "@/content/pages";
import { company, technologyPartners } from "@/lib/content";

export const metadata: Metadata = {
  alternates: { canonical: "/partners" },
  title: partnersCopy.title,
  description: `${company.legalName} technology partners: ${technologyPartners
    .map((partner) => partner.name)
    .join(", ")}.`,
};

export default function PartnersPage() {
  const half = Math.ceil(technologyPartners.length / 2);
  const rows = [technologyPartners.slice(0, half), technologyPartners.slice(half)];

  return (
    <>
      <PageHeader title={partnersCopy.title} />

      {/* Dua baris marquee berlawanan arah (dekoratif, aria-hidden). Reduced motion: grid saja. */}
      <div className="site-container pb-16">
        <LogoMarquee rows={rows} />
      </div>

      {/* Grid statis semua logo: sumber utama untuk pembaca layar dan tanpa JS */}
      <section aria-label={partnersCopy.title} className="site-container pb-section">
        <ul className="grid grid-cols-2 gap-2 md:grid-cols-4 lg:grid-cols-6" data-reveal="batch">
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
