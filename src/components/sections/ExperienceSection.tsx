import { LogoMarquee } from "@/components/motion/LogoMarquee";
import { SiteChips } from "@/components/motion/SiteChips";
import { LogoTile } from "@/components/ui/LogoTile";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { experienceCopy } from "@/content/pages";
import { clients } from "@/lib/content";
import { withLogoDimensions } from "@/lib/content/logo-dimensions";
import { slugify } from "@/lib/content/text";

function splitIntoRows<T>(items: readonly T[], rowCount: number): T[][] {
  const rows: T[][] = [];
  let start = 0;
  for (let i = 0; i < rowCount; i++) {
    const remainingItems = items.length - start;
    const remainingRows = rowCount - i;
    const size = Math.ceil(remainingItems / remainingRows);
    rows.push(items.slice(start, start + size));
    start += size;
  }
  return rows;
}

/**
 * 04 Experiences: klien dengan beberapa lokasi disorot (ukuran tile seragam Partners),
 * lalu 34 logo klien lainnya ditampilkan dalam 3 baris marquee berlawanan arah.
 */
export function ExperienceSection() {
  const clientsWithDimensions = withLogoDimensions(clients);
  const highlighted = clientsWithDimensions.filter((client) => client.sites && client.sites.length > 0);
  const others = clientsWithDimensions.filter((client) => !client.sites || client.sites.length === 0);
  const rows = splitIntoRows(others, 3);

  return (
    <section id="experience" aria-labelledby="experience-title" className="scroll-mt-header pt-section focus:outline-none">
      <SectionHeader section="experience" title={experienceCopy.title} titleId="experience-title" />

      {highlighted.map((client) => (
        <div key={client.name} className="site-container pb-6 md:pb-10">
          <div className="flex flex-col items-start gap-4 border-y border-ink py-5 md:flex-row md:items-center md:gap-8 md:py-8">
            <LogoTile
              name={client.name}
              logo={client.logo}
              width={client.width}
              height={client.height}
              sizes="(min-width: 768px) 12rem, 8rem"
              className="h-20 w-32 shrink-0 !p-1.5 md:h-32 md:w-48 md:!p-3"
            />
            <div className="min-w-0 flex-1">
              <h3 id={`client-${slugify(client.name)}`} className="text-h3">
                {client.name}
              </h3>
              {client.sites ? <SiteChips client={client.name} sites={client.sites} /> : null}
            </div>
          </div>
        </div>
      ))}

      <div className="site-container pb-section">
        <LogoMarquee rows={rows} />
      </div>
    </section>
  );
}
