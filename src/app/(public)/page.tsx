import { AboutSection } from "@/components/sections/AboutSection";
import { ContactSection } from "@/components/sections/ContactSection";
import { ExperienceSection } from "@/components/sections/ExperienceSection";
import { HeroSection } from "@/components/sections/HeroSection";
import { OfficesSection } from "@/components/sections/OfficesSection";
import { PartnersSection } from "@/components/sections/PartnersSection";
import { ServicesSection } from "@/components/sections/ServicesSection";
import { content } from "@/lib/content";
import { organizationJsonLd, serializeJsonLd } from "@/lib/seo/organization";
import { siteUrl } from "@/lib/site";

/**
 * Situs publik = satu halaman panjang. Navigasi (menu, footer, tombol hero) menggulir ke
 * seksi berdasarkan id: #about, #services, #offices, #experience, #partners, #contact.
 * Route lama (/about, dst.) dialihkan ke /#id lewat next.config.mjs.
 */
export default function HomePage() {
  return (
    <>
      <script
        type="application/ld+json"
        // Data JSON-LD dari company.json, diserialisasi aman (lihat lib/seo/organization.ts).
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(organizationJsonLd(content, siteUrl.toString())) }}
      />
      <HeroSection />
      <AboutSection />
      <ServicesSection />
      <OfficesSection />
      <ExperienceSection />
      <PartnersSection />
      <ContactSection />
    </>
  );
}
