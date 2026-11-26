import { OfficesMapExperience } from "@/components/map/OfficesMapExperience";
import { sectionMeta } from "@/content/navigation";
import { officesCopy } from "@/content/pages";
import { offices } from "@/lib/content";
import { OfficeCard } from "./OfficeCard";

/** 03 Offices: peta zoom (judul ada di dalam panggung peta) + daftar alamat HTML. */
export function OfficesSection() {
  const meta = sectionMeta("offices");
  return (
    <section id="offices" aria-labelledby="offices-title" className="scroll-mt-header pt-section focus:outline-none">
      <OfficesMapExperience offices={offices} label={`${meta.number}  ${meta.label}`} titleId="offices-title" />

      {/* Daftar alamat sebagai HTML biasa: SEO, pembaca layar, tanpa JS */}
      <div id="addresses" tabIndex={-1} className="site-container scroll-mt-header py-section focus:outline-none">
        <h3 className="text-h2">{officesCopy.listTitle}</h3>
        <ul className="mt-10 grid gap-4 md:grid-cols-3">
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
