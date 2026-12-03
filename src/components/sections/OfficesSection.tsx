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

      <div className="flex flex-col">
        <div className="order-1">
          <OfficesMapExperience offices={offices} />
        </div>

        {/* Daftar alamat sebagai HTML biasa: tampil di bawah peta pada mobile (<768px), sr-only di desktop */}
        <div id="addresses" tabIndex={-1} className="site-container order-2 scroll-mt-header pb-8 focus:outline-none md:order-3 md:pb-section md:sr-only">
          <h3 className="text-h2">{officesCopy.listTitle}</h3>
          <ul className="mt-5 grid gap-3 md:mt-8 md:gap-4">
            {offices.map((office) => (
              <li key={office.id}>
                <OfficeCard office={office} headingLevel="h4" />
              </li>
            ))}
          </ul>
        </div>

        {/* Workplace — di desktop tepat di bawah peta; di mobile berada di bawah #addresses dengan grid 2 baris ringkas */}
        <div className="site-container order-3 pt-2 pb-10 md:order-2 md:pt-16 md:pb-section">
          <SectionLabel>{officesCopy.workplaceLabel}</SectionLabel>
          <ul className="mt-5 grid grid-cols-2 gap-3 md:mt-10 md:grid-cols-3 md:gap-4">
            {officePhotos.workspaces.map((photo, index) => (
              <li
                key={photo.src}
                className={
                  index === 2 ? "col-span-2 md:col-span-1" : undefined
                }
              >
                <Photo
                  motion="parallax"
                  media={photo}
                  cover
                  sizes={
                    index === 2
                      ? "(min-width: 768px) 33vw, 100vw"
                      : "(min-width: 768px) 33vw, 45vw"
                  }
                  className={
                    index === 2
                      ? "aspect-[16/9] w-full md:aspect-[624/442]"
                      : "aspect-[624/442] w-full"
                  }
                />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
