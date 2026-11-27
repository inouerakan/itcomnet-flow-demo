import { OfficesMapExperience } from "@/components/map/OfficesMapExperience";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { officesCopy } from "@/content/pages";
import { offices } from "@/lib/content";
import { OfficeCard } from "./OfficeCard";

/**
 * 03 Offices: peta Jawa langsung menampilkan ketiga titik kantor beserta popup informasinya.
 * Daftar alamat HTML (#addresses) tampil di mobile dan tetap tersedia untuk SEO / pembaca layar.
 */
export function OfficesSection() {
  return (
    <section id="offices" aria-labelledby="offices-title" className="scroll-mt-header pt-section focus:outline-none">
      <SectionHeader section="offices" title={officesCopy.title} titleId="offices-title" />

      <OfficesMapExperience offices={offices} />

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
