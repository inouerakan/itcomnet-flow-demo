import type { Metadata } from "next";
import { SiteChips } from "@/components/motion/SiteChips";
import { LogoTile } from "@/components/ui/LogoTile";
import { PageHeader } from "@/components/ui/PageHeader";
import { experienceCopy } from "@/content/pages";
import { clients, company } from "@/lib/content";
import { slugify } from "@/lib/content/text";

export const metadata: Metadata = {
  alternates: { canonical: "/experience" },
  title: experienceCopy.title,
  description: `${company.legalName} experience: ${clients
    .slice(0, 6)
    .map((client) => client.name)
    .join(", ")} and more.`,
};

const tileSizes = "(min-width: 1024px) 12vw, (min-width: 768px) 17vw, 34vw";

export default function ExperiencePage() {
  // Klien dengan beberapa lokasi (PLN Nusantara Power) disorot terpisah.
  const highlighted = clients.filter((client) => client.sites && client.sites.length > 0);
  const others = clients.filter((client) => !client.sites || client.sites.length === 0);

  return (
    <>
      <PageHeader title={experienceCopy.title} />

      {highlighted.map((client) => (
        <section
          key={client.name}
          aria-labelledby={`client-${slugify(client.name)}`}
          className="site-container pb-12"
        >
          <div className="grid items-center gap-8 border-y border-ink py-8 md:grid-cols-8 lg:grid-cols-12">
            <LogoTile
              name={client.name}
              logo={client.logo}
              sizes="(min-width: 768px) 25vw, 60vw"
              className="max-w-xs md:col-span-3"
            />
            <div className="md:col-span-5 lg:col-span-8">
              <h2 id={`client-${slugify(client.name)}`} className="text-h3">
                {client.name}
              </h2>
              {client.sites ? <SiteChips client={client.name} sites={client.sites} /> : null}
            </div>
          </div>
        </section>
      ))}

      <section aria-label={experienceCopy.title} className="site-container pb-section">
        <ul className="grid grid-cols-2 gap-2 md:grid-cols-4 lg:grid-cols-6" data-reveal="batch">
          {others.map((client) => (
            <li key={client.name}>
              <LogoTile name={client.name} logo={client.logo} sizes={tileSizes} />
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
