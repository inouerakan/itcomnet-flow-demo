import { CaretRightIcon } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { OfficeMapOverview } from "@/components/map/OfficeMapOverview";
import { HeroIntro } from "@/components/motion/HeroIntro";
import { LogoMarquee } from "@/components/motion/LogoMarquee";
import { ServiceHoverPreview } from "@/components/motion/ServiceHoverPreview";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { LogoTile } from "@/components/ui/LogoTile";
import { Photo } from "@/components/ui/Photo";
import { SectionLabel } from "@/components/ui/SectionLabel";
import { getMedia, officePhotos } from "@/content/media";
import { ui } from "@/content/navigation";
import { homeCopy, officesCopy } from "@/content/pages";
import { clients, company, content, offices, services, technologyPartners } from "@/lib/content";
import { splitHeroLines } from "@/lib/content/text";
import { organizationJsonLd, serializeJsonLd } from "@/lib/seo/organization";
import { siteUrl } from "@/lib/site";

const { sections } = homeCopy;
const pad = (n: number) => String(n).padStart(2, "0");

export default function HomePage() {
  const lines = splitHeroLines(company.tagline);
  const featuredClients = clients.slice(0, homeCopy.featuredClientCount);

  return (
    <>
      <script
        type="application/ld+json"
        // Data JSON-LD dari company.json, diserialisasi aman (lihat lib/seo/organization.ts).
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(organizationJsonLd(content, siteUrl.toString())) }}
      />
      {/* Hero — judul ada di HTML server dan menjadi LCP tanpa menunggu animasi */}
      <HeroIntro className="site-container relative flex min-h-[calc(100svh-var(--spacing-header))] flex-col justify-end pt-16 pb-16 md:pb-24">
        {/* Chevron merek: CaretRight Phosphor sampai ada logo vektor resmi (DESIGN.md §5.1) */}
        <span
          aria-hidden="true"
          data-hero-chevron=""
          className="pointer-events-none absolute top-1/2 right-4 hidden size-[clamp(8rem,20vw,22rem)] -translate-y-1/2 text-orange lg:block"
        >
          <CaretRightIcon size="100%" weight="bold" />
        </span>
        <h1 id="hero-title" className="relative text-display" data-hero-title="">
          {lines.map((line, index) => (
            <span key={line} className="block">
              {line}
              {index < lines.length - 1 ? " " : null}
            </span>
          ))}
        </h1>
        <span aria-hidden="true" className="accent-rule mt-8" data-hero-rule="" />
        <p className="mt-6 text-lead text-charcoal" data-hero-after="">
          {ui.since} {company.established}
        </p>
        <div className="mt-10 flex flex-wrap gap-3" data-hero-after="">
          <ButtonLink href={homeCopy.heroActions.primary.href}>
            {homeCopy.heroActions.primary.label}
          </ButtonLink>
          <ButtonLink href={homeCopy.heroActions.secondary.href} variant="secondary">
            {homeCopy.heroActions.secondary.label}
          </ButtonLink>
        </div>
      </HeroIntro>

      {/* 01 About */}
      <section aria-labelledby="home-about" className="site-container py-section">
        <SectionLabel as="h2" id="home-about" number={sections.about.number}>
          {sections.about.label}
        </SectionLabel>
        <div className="mt-10 grid gap-10 md:grid-cols-8 lg:grid-cols-12">
          <div className="md:col-span-5 lg:col-span-7">
            <p className="text-h2" data-reveal="words">
              {company.about[0]}
            </p>
            <ButtonLink href={sections.about.action.href} variant="secondary" className="mt-10">
              {sections.about.action.label}
            </ButtonLink>
          </div>
          <Photo
            motion="reveal"
            media={officePhotos.interior}
            sizes="(min-width: 1024px) 40vw, (min-width: 768px) 37vw, 100vw"
            className="w-full md:col-span-3 lg:col-span-5"
          />
        </div>
      </section>

      {/* 02 Services */}
      <section aria-labelledby="home-services" className="site-container py-section">
        <SectionLabel as="h2" id="home-services" number={sections.services.number}>
          {sections.services.label}
        </SectionLabel>
        <ServiceHoverPreview images={services.map((service) => getMedia(service.image))}>
        <ol className="mt-10 border-t border-ink">
          {services.map((service, index) => (
            <li key={service.slug} className="border-b border-line" data-service-index={index}>
              <Link
                href={`/services#${service.slug}`}
                className="group grid grid-cols-[3rem_1fr_auto] items-baseline gap-x-4 py-6 md:grid-cols-[5rem_1fr_auto]"
              >
                <span className="label-mono text-charcoal">{pad(index + 1)}</span>
                <h3 className="text-h2 group-hover:text-orange-ink">{service.name}</h3>
                <CaretRightIcon size={24} aria-hidden="true" className="self-center" />
                {/* Mobile/tablet: gambar di bawah nama. Desktop: muncul mengikuti kursor. */}
                <Photo
                  motion="reveal"
                  media={getMedia(service.image)}
                  sizes="(min-width: 768px) 60vw, 90vw"
                  className="col-start-2 mt-4 lg:hidden"
                />
              </Link>
            </li>
          ))}
        </ol>
        </ServiceHoverPreview>
        <ButtonLink href={sections.services.action.href} variant="secondary" className="mt-10">
          {sections.services.action.label}
        </ButtonLink>
      </section>

      {/* 03 Offices */}
      <section aria-labelledby="home-offices" className="site-container py-section">
        <SectionLabel as="h2" id="home-offices" number={sections.offices.number}>
          {sections.offices.label}
        </SectionLabel>
        <div className="mt-10">
          <OfficeMapOverview offices={offices} label={officesCopy.mapLabel} />
        </div>
        <ul className="mt-8 grid border-t border-line md:grid-cols-3">
          {offices.map((office) => (
            <li key={office.id} className="border-b border-line py-4 md:border-b-0 md:py-6">
              <Link
                href={`/offices#${office.id}`}
                className="group flex min-h-touch flex-col justify-center"
              >
                <span className="label-mono text-charcoal">{office.type}</span>
                <span className="text-h3 group-hover:text-orange-ink">{office.city}</span>
              </Link>
            </li>
          ))}
        </ul>
        <ButtonLink href={sections.offices.action.href} variant="secondary" className="mt-10">
          {sections.offices.action.label}
        </ButtonLink>
      </section>

      {/* 04 Experience */}
      <section aria-labelledby="home-experience" className="site-container py-section">
        <SectionLabel as="h2" id="home-experience" number={sections.experience.number}>
          {sections.experience.label}
        </SectionLabel>
        <ul className="mt-10 grid grid-cols-2 gap-2 md:grid-cols-4 lg:grid-cols-6" data-reveal="batch">
          {featuredClients.map((client) => (
            <li key={client.name}>
              <LogoTile
                name={client.name}
                logo={client.logo}
                sizes="(min-width: 1024px) 12vw, (min-width: 768px) 17vw, 34vw"
              />
            </li>
          ))}
        </ul>
        <ButtonLink href={sections.experience.action.href} variant="secondary" className="mt-10">
          {sections.experience.action.label}
        </ButtonLink>
      </section>

      {/* 05 Partners — marquee pelan (≥ 768px, motion OK); grid di mobile dan reduced motion */}
      <section aria-labelledby="home-partners" className="site-container py-section">
        <SectionLabel as="h2" id="home-partners" number={sections.partners.number}>
          {sections.partners.label}
        </SectionLabel>
        <LogoMarquee rows={[technologyPartners]} className="mt-10 max-md:hidden" />
        {/* Grid tetap ada untuk pembaca layar saat marquee (dekoratif) tampil */}
        <ul className="mt-10 grid grid-cols-3 gap-2 md:grid-cols-6 md:motion-safe:sr-only">
          {technologyPartners.map((partner) => (
            <li key={partner.name}>
              <LogoTile
                name={partner.name}
                logo={partner.logo}
                sizes="(min-width: 768px) 12vw, 25vw"
              />
            </li>
          ))}
        </ul>
        <ButtonLink href={sections.partners.action.href} variant="secondary" className="mt-10">
          {sections.partners.action.label}
        </ButtonLink>
      </section>
    </>
  );
}
