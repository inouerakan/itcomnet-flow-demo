import { CaretRightIcon } from "@phosphor-icons/react/ssr";
import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/PageHeader";
import { Photo } from "@/components/ui/Photo";
import { getMedia } from "@/content/media";
import { servicesCopy } from "@/content/pages";
import { capabilities, company, services } from "@/lib/content";

export const metadata: Metadata = {
  title: servicesCopy.title,
  description: `${company.legalName}: ${services.map((s) => s.name).join(", ")}.`,
};

const pad = (n: number) => String(n).padStart(2, "0");

export default function ServicesPage() {
  const total = pad(services.length);

  return (
    <>
      <PageHeader title={servicesCopy.title} />

      {/*
        Fase 1: daftar vertikal (juga tampilan mobile & reduced motion).
        Fase 2: desktop di-pin dan panel bergeser horizontal.
      */}
      <section aria-label={servicesCopy.listLabel} className="site-container pb-section">
        <ol className="border-t border-ink" data-services-track="">
          {services.map((service, index) => (
            <li
              key={service.slug}
              id={service.slug}
              data-service-panel=""
              className="grid scroll-mt-24 gap-6 border-b border-line py-10 md:grid-cols-8 lg:grid-cols-12"
            >
              <p className="label-mono text-charcoal md:col-span-2" aria-hidden="true">
                {pad(index + 1)} / {total}
              </p>
              <h2 className="text-h2 md:col-span-6 lg:col-span-4">{service.name}</h2>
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
      </section>

      <section aria-labelledby="capabilities" className="site-container pb-section">
        <h2 id="capabilities" className="text-h2">
          {servicesCopy.capabilitiesTitle}
        </h2>
        <ul className="mt-10 grid md:grid-cols-2 md:gap-x-12">
          {capabilities.map((capability) => (
            <li
              key={capability}
              data-capability=""
              className="flex items-center gap-4 border-b border-line py-5 text-h3"
            >
              <CaretRightIcon size={24} aria-hidden="true" className="shrink-0 text-orange-ink" />
              <span>{capability}</span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
