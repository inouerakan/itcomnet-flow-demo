import { SiteChips } from "@/components/motion/SiteChips";
import { LogoTile } from "@/components/ui/LogoTile";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { experienceCopy } from "@/content/pages";
import { clients } from "@/lib/content";
import { slugify } from "@/lib/content/text";

const tileSizes = "(min-width: 1024px) 12vw, (min-width: 768px) 17vw, 34vw";

/** 04 Experience: klien dengan beberapa lokasi disorot, lalu grid semua logo klien. */
export function ExperienceSection() {
  const highlighted = clients.filter((client) => client.sites && client.sites.length > 0);
  const others = clients.filter((client) => !client.sites || client.sites.length === 0);

  return (
    <section id="experience" aria-labelledby="experience-title" className="scroll-mt-header pt-section focus:outline-none">
      <SectionHeader section="experience" title={experienceCopy.title} titleId="experience-title" />

      {highlighted.map((client) => (
        <div key={client.name} className="site-container pb-12">
          <div className="grid items-center gap-8 border-y border-ink py-8 md:grid-cols-8 lg:grid-cols-12">
            <LogoTile
              name={client.name}
              logo={client.logo}
              sizes="(min-width: 768px) 25vw, 60vw"
              className="max-w-xs md:col-span-3"
            />
            <div className="md:col-span-5 lg:col-span-8">
              <h3 id={`client-${slugify(client.name)}`} className="text-h3">
                {client.name}
              </h3>
              {client.sites ? <SiteChips client={client.name} sites={client.sites} /> : null}
            </div>
          </div>
        </div>
      ))}

      <div className="site-container pb-section">
        <ul className="grid grid-cols-2 gap-2 md:grid-cols-4 lg:grid-cols-6" data-reveal="batch">
          {others.map((client) => (
            <li key={client.name}>
              <LogoTile name={client.name} logo={client.logo} sizes={tileSizes} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
