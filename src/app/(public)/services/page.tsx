import { CaretRightIcon } from "@phosphor-icons/react/ssr";
import type { Metadata } from "next";
import { ServicesGallery } from "@/components/motion/ServicesGallery";
import { PageHeader } from "@/components/ui/PageHeader";
import { Photo } from "@/components/ui/Photo";
import { getMedia } from "@/content/media";
import { servicesCopy } from "@/content/pages";
import { capabilities, company, services } from "@/lib/content";

export const metadata: Metadata = {
  alternates: { canonical: "/services" },
  title: servicesCopy.title,
  description: `${company.legalName}: ${services.map((s) => s.name).join(", ")}.`,
};

const pad = (n: number) => String(n).padStart(2, "0");

/*
 * Kelas "lg:motion-safe:*" = tata letak galeri horizontal (desktop, motion OK).
 * Tanpa kelas itu (mobile / reduced motion) panel tersusun sebagai daftar vertikal.
 * Urutan DOM = urutan visual.
 */
export default function ServicesPage() {
  const total = pad(services.length);

  return (
    <>
      <PageHeader title={servicesCopy.title} />

      <ServicesGallery total={services.length} label={servicesCopy.listLabel}>
        <ol
          data-services-track=""
          className="border-t border-ink lg:motion-safe:flex lg:motion-safe:w-max lg:motion-safe:border-t-0"
        >
          {services.map((service, index) => (
            <li
              key={service.slug}
              id={service.slug}
              data-service-panel=""
              aria-label={`${pad(index + 1)} / ${total} ${service.name}`}
              className="grid scroll-mt-24 gap-6 border-b border-line py-10 md:grid-cols-8 lg:grid-cols-12 lg:motion-safe:flex lg:motion-safe:w-[min(38.75rem,42vw)] lg:motion-safe:shrink-0 lg:motion-safe:flex-col lg:motion-safe:border-b-0 lg:motion-safe:border-l lg:motion-safe:py-0 lg:motion-safe:pr-8 lg:motion-safe:pl-6"
            >
              <p className="label-mono text-charcoal md:col-span-2" aria-hidden="true">
                {pad(index + 1)} / {total}
              </p>
              <h2 className="text-h2 md:col-span-6 lg:col-span-4">
                {service.name}
              </h2>
              {service.description ? (
                <p className="max-w-prose md:col-span-6 md:col-start-3">{service.description}</p>
              ) : null}
              <Photo
                media={getMedia(service.image)}
                sizes="(min-width: 1024px) 40vw, (min-width: 768px) 75vw, 100vw"
                className="w-full md:col-span-6 md:col-start-3 lg:col-span-6 lg:col-start-7"
              />
            </li>
          ))}
        </ol>
      </ServicesGallery>

      <section aria-labelledby="capabilities" className="site-container pb-section">
        <h2 id="capabilities" className="text-h2">
          {servicesCopy.capabilitiesTitle}
        </h2>
        <ul className="mt-10 grid md:grid-cols-2 md:gap-x-12">
          {capabilities.map((capability) => (
            <li
              key={capability}
              data-capability=""
              className="relative flex items-center gap-4 py-5 text-h3"
            >
              <CaretRightIcon size={24} aria-hidden="true" className="shrink-0 text-orange-ink" />
              <span>{capability}</span>
              {/* Garis pemisah digambar saat masuk layar */}
              <span
                aria-hidden="true"
                data-reveal="draw"
                className="absolute inset-x-0 bottom-0 h-px bg-line"
              />
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
