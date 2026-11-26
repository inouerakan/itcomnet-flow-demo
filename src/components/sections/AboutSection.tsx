import { Photo } from "@/components/ui/Photo";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { SectionLabel } from "@/components/ui/SectionLabel";
import { officePhotos } from "@/content/media";
import { aboutCopy } from "@/content/pages";
import { company, legal } from "@/lib/content";
import { KbliTable } from "./KbliTable";

/** 01 About: profil, Value for Money, foto ruang kerja, legalitas KBLI (#legal). */
export function AboutSection() {
  return (
    <section id="about" aria-labelledby="about-title" className="scroll-mt-header pt-section focus:outline-none">
      <SectionHeader section="about" title={aboutCopy.title} titleId="about-title" />

      <div className="site-container grid gap-10 pb-section md:grid-cols-8 lg:grid-cols-12">
        <div className="flex max-w-prose flex-col gap-6 md:col-span-5 lg:col-span-7">
          {company.about.map((paragraph, index) =>
            index === 0 ? (
              <p key={paragraph} className="text-h3" data-reveal="words">
                {paragraph}
              </p>
            ) : (
              <p key={paragraph} className="text-lead text-charcoal" data-reveal="lines">
                {paragraph}
              </p>
            ),
          )}
        </div>
        <Photo
          motion="reveal"
          media={officePhotos.interior}
          sizes="(min-width: 1024px) 40vw, (min-width: 768px) 37vw, 100vw"
          className="w-full md:col-span-3 lg:col-span-5"
        />
      </div>

      {/* Value for Money — selebar layar, latar ink */}
      <div data-surface="dark" className="relative z-[1] overflow-hidden bg-ink py-section text-paper">
        <div className="site-container">
          <p className="label-mono text-orange">{aboutCopy.valueLabel}</p>
          <h3 className="mt-6 text-display" data-reveal="drift">
            {aboutCopy.valueStatement}
          </h3>
        </div>
      </div>

      <div className="site-container py-section">
        <SectionLabel>{aboutCopy.photosLabel}</SectionLabel>
        <ul className="mt-10 grid gap-4 md:grid-cols-3">
          {officePhotos.workspaces.map((photo) => (
            <li key={photo.src}>
              <Photo motion="parallax" media={photo} sizes="(min-width: 768px) 33vw, 100vw" className="w-full" />
            </li>
          ))}
        </ul>
      </div>

      <div id={aboutCopy.legal.id} className="site-container scroll-mt-header pb-section">
        <SectionLabel>{aboutCopy.legal.label}</SectionLabel>
        <h3 className="mt-6 text-h2">{aboutCopy.legal.title}</h3>
        <div className="mt-12 grid gap-16 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <KbliTable caption={aboutCopy.legal.groups.beforeJobCreationLaw} entries={legal.beforeJobCreationLaw} />
          </div>
          <div className="lg:col-span-7">
            <KbliTable caption={aboutCopy.legal.groups.riskBased} entries={legal.riskBased} />
          </div>
        </div>
      </div>
    </section>
  );
}
