import { CaretRightIcon } from "@phosphor-icons/react/ssr";
import { HeroIntro } from "@/components/motion/HeroIntro";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { ui } from "@/content/navigation";
import { heroCopy } from "@/content/pages";
import { company } from "@/lib/content";
import { splitHeroLines } from "@/lib/content/text";

/** Hero — judul ada di HTML server dan menjadi LCP tanpa menunggu animasi. */
export function HeroSection() {
  const lines = splitHeroLines(company.tagline);
  return (
    <HeroIntro className="site-container relative flex min-h-[calc(100svh-var(--spacing-header))] flex-col justify-end pt-16 pb-16 md:pb-24">
      {/* Chevron merek (CaretRight Phosphor) — DESIGN.md §5.1 */}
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
        <ButtonLink section={heroCopy.primary.section}>{heroCopy.primary.label}</ButtonLink>
        <ButtonLink section={heroCopy.secondary.section} variant="secondary">
          {heroCopy.secondary.label}
        </ButtonLink>
      </div>
    </HeroIntro>
  );
}
