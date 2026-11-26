import { LogoTravel } from "@/components/motion/LogoTravel";
import { AboutSection } from "@/components/sections/AboutSection";
import { ContactSection } from "@/components/sections/ContactSection";
import { ExperienceSection } from "@/components/sections/ExperienceSection";
import { HeroSection } from "@/components/sections/HeroSection";
import { IntroSection } from "@/components/sections/IntroSection";
import { OfficesSection } from "@/components/sections/OfficesSection";
import { PartnersSection } from "@/components/sections/PartnersSection";
import { ServicesSection } from "@/components/sections/ServicesSection";
import { content } from "@/lib/content";
import { organizationJsonLd, serializeJsonLd } from "@/lib/seo/organization";
import { siteUrl } from "@/lib/site";

/**
 * Situs publik = satu halaman panjang. Layar pertama = pembuka hitam (logo + nama); saat
 * digulir logonya berpindah ke hero (layar kedua). Navigasi (menu, footer, tombol hero) menggulir ke
 * seksi berdasarkan id: #about, #services, #offices, #experience, #partners, #contact.
 * Route lama (/about, dst.) dialihkan ke /#id lewat next.config.ts.
 */
export default function HomePage() {
  return (
    <>
      <script
        type="application/ld+json"
        // Data JSON-LD dari company.json, diserialisasi aman (lihat lib/seo/organization.ts).
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(organizationJsonLd(content, siteUrl.toString())) }}
      />
      <LogoTravel>
        <IntroSection />
        <HeroSection />
      </LogoTravel>
      <AboutSection />
      <ServicesSection />
      <OfficesSection />
      <ExperienceSection />
      <PartnersSection />
      <ContactSection />
    </>
  );
}
