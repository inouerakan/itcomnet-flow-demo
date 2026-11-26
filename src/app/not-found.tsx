import { CaretRightIcon } from "@phosphor-icons/react/ssr";
import type { Metadata } from "next";
import { PublicShell } from "@/components/layout/PublicShell";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { notFoundCopy } from "@/content/pages";

export const metadata: Metadata = {
  title: notFoundCopy.title,
  robots: { index: false },
};

/** 404 dengan chevron dan tautan Home (BUILD_PLAN §2.8). Chevron = CaretRight sampai ada logo vektor. */
export default function NotFound() {
  return (
    <PublicShell>
      <section className="site-container flex min-h-[70svh] flex-col justify-center py-section">
        <div className="flex items-center gap-4">
          <CaretRightIcon size={96} weight="bold" aria-hidden="true" className="text-orange" />
          <p className="label-mono text-charcoal">{notFoundCopy.code}</p>
        </div>
        <h1 className="mt-6 text-h1">{notFoundCopy.title}</h1>
        <span aria-hidden="true" className="accent-rule mt-6" />
        <ButtonLink href={notFoundCopy.action.href} className="mt-10">
          {notFoundCopy.action.label}
        </ButtonLink>
      </section>
    </PublicShell>
  );
}
