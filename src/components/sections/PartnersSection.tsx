import { LogoMarquee } from "@/components/motion/LogoMarquee";
import { LogoTile } from "@/components/ui/LogoTile";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { partnersCopy } from "@/content/pages";
import { technologyPartners } from "@/lib/content";

/**
 * 05 Partners: dua baris marquee berlawanan arah (dekoratif, aria-hidden; disembunyikan pada
 * reduced motion), lalu grid statis semua logo sebagai sumber utama.
 */
export function PartnersSection() {
  const half = Math.ceil(technologyPartners.length / 2);
  const rows = [technologyPartners.slice(0, half), technologyPartners.slice(half)];

  return (
    <section id="partners" aria-labelledby="partners-title" className="scroll-mt-header pt-section focus:outline-none">
      <SectionHeader section="partners" title={partnersCopy.title} titleId="partners-title" />
      <div className="site-container pb-16">
        <LogoMarquee rows={rows} />
      </div>
      <div className="site-container pb-section">
        <ul className="grid grid-cols-2 gap-2 md:grid-cols-4 lg:grid-cols-6" data-reveal="batch" data-partner-grid="">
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
      </div>
    </section>
  );
}
