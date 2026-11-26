import Image from "next/image";
import { BRAND_LOGO } from "@/components/layout/BrandLogo";
import { HeroIntro } from "@/components/motion/HeroIntro";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { ui } from "@/content/navigation";
import { heroCopy } from "@/content/pages";
import { company } from "@/lib/content";
import { splitHeroLines } from "@/lib/content/text";

/**
 * Hero (layar kedua). Slot logo di kanan adalah tujuan logo yang berpindah dari layar pembuka
 * (LogoTravel). Tanpa JS / reduced motion slot ini menampilkan logonya sendiri.
 */
export function HeroSection() {
  const lines = splitHeroLines(company.tagline);
  return (
    <HeroIntro className="relative w-full group-data-[slide=on]/slide:w-1/2 group-data-[slide=on]/slide:shrink-0">
      <div className="site-container relative flex min-h-svh flex-col justify-end pt-16 pb-16 md:pb-24">
      <span
        aria-hidden="true"
        data-logo-end=""
        className="pointer-events-none absolute top-[calc(var(--spacing-header)+1.5rem)] right-4 w-28 sm:w-36 lg:top-1/2 lg:w-[clamp(10rem,20vw,22rem)] lg:-translate-y-1/2"
      >
        <Image
          src={BRAND_LOGO.src}
          width={BRAND_LOGO.width}
          height={BRAND_LOGO.height}
          alt=""
          sizes="(min-width: 1024px) 22rem, 9rem"
          className="block h-auto w-full"
        />
      </span>
      <h2 id="hero-title" className="relative text-display" data-hero-title="">
        {lines.map((line, index) => (
          <span key={line} className="block">
            {line}
            {index < lines.length - 1 ? " " : null}
          </span>
        ))}
      </h2>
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
      </div>
    </HeroIntro>
  );
}
