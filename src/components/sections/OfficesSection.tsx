import { OfficesMapExperience } from "@/components/map/OfficesMapExperience";
import { Photo } from "@/components/ui/Photo";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { SectionLabel } from "@/components/ui/SectionLabel";
import { officePhotos } from "@/content/media";
import { officesCopy } from "@/content/pages";
import { offices } from "@/lib/content";
import { OfficeCard } from "./OfficeCard";

/**
 * 03 Offices: peta Jawa menampilkan ketiga titik kantor, diikuti galeri Workplace
 * serta daftar alamat HTML (#addresses) untuk mobile, SEO, dan pembaca layar.
 */
export function OfficesSection() {
  return (
    <section id="offices" aria-labelledby="offices-title" className="scroll-mt-header pt-section focus:outline-none">
      <SectionHeader section="offices" title={officesCopy.title} titleId="offices-title" />

      <OfficesMapExperience offices={offices} />

      {/* Workplace — tepat di bawah peta; ketiga foto dibuat seragam tinggi */}
      <div className="site-container py-12 md:pt-16 md:pb-section">
        <SectionLabel>{officesCopy.workplaceLabel}</SectionLabel>
        <ul className="mt-10 grid gap-4 md:grid-cols-3">
          {officePhotos.workspaces.map((photo) => (
            <li key={photo.src}>
              <Photo
                motion="parallax"
                media={photo}
                cover
                sizes="(min-width: 768px) 33vw, 100vw"
                className="aspect-[624/442] w-full"
              />
            </li>
          ))}
        </ul>
      </div>

      {/* Daftar alamat sebagai HTML biasa: tampil di mobile (<768px), SEO & pembaca layar di desktop */}
      <div id="addresses" tabIndex={-1} className="site-container scroll-mt-header pb-section focus:outline-none md:sr-only">
        <h3 className="text-h2">{officesCopy.listTitle}</h3>
        <ul className="mt-8 grid gap-4">
          {offices.map((office) => (
            <li key={office.id}>
              <OfficeCard office={office} headingLevel="h4" />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
