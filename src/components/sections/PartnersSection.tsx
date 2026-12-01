import { LogoMarquee } from "@/components/motion/LogoMarquee";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { partnersCopy } from "@/content/pages";
import { technologyPartners } from "@/lib/content";

/**
 * 05 Partners: dua baris marquee berlawanan arah untuk seluruh 17 technology partner.
 * Pada reduced motion, baris membungkus statis tanpa duplikat animasi.
 */
export function PartnersSection() {
  const half = Math.ceil(technologyPartners.length / 2);
  const rows = [technologyPartners.slice(0, half), technologyPartners.slice(half)];

  return (
    <section id="partners" aria-labelledby="partners-title" className="scroll-mt-header pt-section focus:outline-none">
      <SectionHeader section="partners" title={partnersCopy.title} titleId="partners-title" />
      <div className="site-container pb-section">
        <LogoMarquee rows={rows} />
      </div>
    </section>
  );
}
