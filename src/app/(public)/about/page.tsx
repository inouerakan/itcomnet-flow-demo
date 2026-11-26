import type { Metadata } from "next";
import { KbliTable } from "@/components/sections/KbliTable";
import { PageHeader } from "@/components/ui/PageHeader";
import { Photo } from "@/components/ui/Photo";
import { SectionLabel } from "@/components/ui/SectionLabel";
import { officePhotos } from "@/content/media";
import { aboutCopy } from "@/content/pages";
import { company, legal } from "@/lib/content";

export const metadata: Metadata = {
  alternates: { canonical: "/about" },
  title: aboutCopy.title,
  description: company.about[0],
};

export default function AboutPage() {
  return (
    <>
      <PageHeader title={aboutCopy.title} />

      {/* Profil: tiga paragraf (line reveal per paragraf di Fase 2) */}
      <section aria-label={aboutCopy.title} className="site-container pb-section">
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="flex max-w-prose flex-col gap-6 lg:col-span-8 lg:col-start-3">
            {company.about.map((paragraph, index) => (
              <p
                key={paragraph}
                data-reveal="lines"
                className={index === 0 ? "text-h3" : "text-lead text-charcoal"}
              >
                {paragraph}
              </p>
            ))}
          </div>
        </div>
      </section>

      {/* Value for Money — selebar layar, latar ink */}
      <section
        aria-labelledby="value"
        data-surface="dark"
        className="relative z-[1] overflow-hidden bg-ink py-section text-paper"
      >
        <div className="site-container">
          <p className="label-mono text-orange">{aboutCopy.valueLabel}</p>
          <h2 id="value" className="mt-6 text-display" data-reveal="drift">
            {aboutCopy.valueStatement}
          </h2>
        </div>
      </section>

      {/* Foto ruang kerja (parallax kecil di Fase 2) */}
      <section aria-label={aboutCopy.photosLabel} className="site-container py-section">
        <SectionLabel>{aboutCopy.photosLabel}</SectionLabel>
        <ul className="mt-10 grid gap-4 md:grid-cols-3">
          {officePhotos.workspaces.map((photo) => (
            <li key={photo.src}>
              <Photo motion="parallax" media={photo} sizes="(min-width: 768px) 33vw, 100vw" className="w-full" />
            </li>
          ))}
        </ul>
      </section>

      {/* Legalitas KBLI */}
      <section
        id={aboutCopy.legal.id}
        aria-labelledby="legal-title"
        className="site-container scroll-mt-24 pb-section"
      >
        <SectionLabel>{aboutCopy.legal.label}</SectionLabel>
        <h2 id="legal-title" className="mt-6 text-h2">
          {aboutCopy.legal.title}
        </h2>
        <div className="mt-12 grid gap-16 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <KbliTable
              caption={aboutCopy.legal.groups.beforeJobCreationLaw}
              entries={legal.beforeJobCreationLaw}
            />
          </div>
          <div className="lg:col-span-7">
            <KbliTable caption={aboutCopy.legal.groups.riskBased} entries={legal.riskBased} />
          </div>
        </div>
      </section>
    </>
  );
}
