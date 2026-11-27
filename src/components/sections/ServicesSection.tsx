import { CaretRightIcon } from "@phosphor-icons/react/ssr";
import { ServicesGallery } from "@/components/motion/ServicesGallery";
import { Photo } from "@/components/ui/Photo";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { getMedia } from "@/content/media";
import { servicesCopy } from "@/content/pages";
import { capabilities, services } from "@/lib/content";

const pad = (n: number) => String(n).padStart(2, "0");

/*
 * 02 Services: seluruh 8 layanan ditampilkan sekaligus dalam grid responsif
 * (1 kolom mobile, 2 kolom tablet, 4 kolom desktop), diikuti daftar kapabilitas.
 */
export function ServicesSection() {
  const total = pad(services.length);
  return (
    <section id="services" aria-labelledby="services-title" className="scroll-mt-header pt-section focus:outline-none">
      <SectionHeader section="services" title={servicesCopy.title} titleId="services-title" />

      <ServicesGallery label={servicesCopy.listLabel}>
        <ol
          data-services-track=""
          className="grid grid-cols-1 gap-x-6 gap-y-10 border-t border-ink pt-8 md:grid-cols-2 lg:grid-cols-4"
        >
          {services.map((service, index) => (
            <li
              key={service.slug}
              id={service.slug}
              data-service-panel=""
              data-service-index={`${pad(index + 1)} / ${total}`}
              data-service-name={service.name}
              data-service-description={service.description ?? ""}
              aria-label={`${pad(index + 1)} / ${total} ${service.name}`}
              className="flex scroll-mt-header flex-col border-b border-line pb-8"
            >
              <p className="label-mono text-charcoal" aria-hidden="true">
                {pad(index + 1)} / {total}
              </p>
              <h3 className="mt-3 mb-6 text-h3">{service.name}</h3>
              {service.description ? (
                <p className="mb-6 max-w-prose text-charcoal [@media(hover:hover)_and_(pointer:fine)]:sr-only">
                  {service.description}
                </p>
              ) : null}
              <Photo
                media={getMedia(service.image)}
                sizes="(min-width: 1024px) 25vw, (min-width: 768px) 50vw, 100vw"
                cover
                className="mt-auto aspect-video w-full"
              />
            </li>
          ))}
        </ol>
      </ServicesGallery>

      <div className="site-container pb-section">
        <h3 className="text-h2">{servicesCopy.capabilitiesTitle}</h3>
        <ul className="mt-10 grid md:grid-cols-2 md:gap-x-12">
          {capabilities.map((capability) => (
            <li key={capability} data-capability="" className="relative flex items-center gap-4 py-5 text-h3">
              <CaretRightIcon size={24} aria-hidden="true" className="shrink-0 text-orange-ink" />
              <span>{capability}</span>
              <span aria-hidden="true" data-reveal="draw" className="absolute inset-x-0 bottom-0 h-px bg-line" />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
