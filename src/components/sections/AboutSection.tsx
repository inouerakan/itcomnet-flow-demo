import { Photo } from "@/components/ui/Photo";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { officePhotos } from "@/content/media";
import { aboutCopy } from "@/content/pages";
import { company } from "@/lib/content";

/** 01 About: profil perusahaan dan foto interior resepsionis. */
export function AboutSection() {
  return (
    <section id="about" aria-labelledby="about-title" className="scroll-mt-header pt-section focus:outline-none">
      <SectionHeader section="about" title={aboutCopy.title} titleId="about-title" />

      <div className="site-container grid items-start gap-10 pb-section md:grid-cols-8 lg:grid-cols-12">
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
          cover
          aspectRatio={1}
          objectPosition="top"
          maxHeight="72svh"
          sizes="(min-width: 1024px) 36vw, (min-width: 768px) 34vw, 100vw"
          className="aspect-square w-full md:col-span-3 md:justify-self-end lg:col-span-5"
        />
      </div>
    </section>
  );
}
