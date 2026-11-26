import { ui } from "@/content/navigation";
import { company } from "@/lib/content";
import { splitHeroLines } from "@/lib/content/text";

// Fase 0: hanya kerangka hero untuk menguji layout. Seksi lengkap dibangun di Fase 1.
export default function HomePage() {
  const lines = splitHeroLines(company.tagline);

  return (
    <section className="site-container flex min-h-[calc(100svh-var(--spacing-header))] flex-col justify-end pb-16 md:pb-24">
      <h1 className="text-display">
        {lines.map((line, index) => (
          <span key={line} className="block">
            {line}
            {index < lines.length - 1 ? " " : null}
          </span>
        ))}
      </h1>
      <span aria-hidden="true" className="accent-rule mt-8" />
      <p className="mt-6 text-lead text-charcoal">
        {ui.since} {company.established}
      </p>
    </section>
  );
}
