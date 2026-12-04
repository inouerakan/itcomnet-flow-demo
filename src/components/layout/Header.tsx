import Link from "next/link";
import { sections, ui } from "@/content/navigation";
import { getHeadOffice } from "@/lib/content";
import { isPortalEnabled } from "@/lib/portal/feature";
import { BrandLogo } from "./BrandLogo";
import { HeaderShell } from "./HeaderShell";
import { MenuOverlay } from "./MenuOverlay";
import { SectionLink } from "./SectionLink";
import { StatusBar } from "./StatusBar";

export function Header() {
  const headOffice = getHeadOffice();
  const portalEnabled = isPortalEnabled();

  return (
    <HeaderShell>
      <div
        data-header-pill=""
        className="pointer-events-auto mx-auto flex h-header w-full max-w-full items-center justify-between gap-4 border px-3 transition-[width,height,padding,background-color,border-color,border-radius,backdrop-filter] duration-[700ms] ease-[cubic-bezier(0.22,1,0.36,1)] sm:px-4 md:px-6 lg:gap-10 group-data-[scrolled=true]/header:h-12 group-data-[scrolled=true]/header:px-4 sm:group-data-[scrolled=true]/header:px-5 lg:group-data-[scrolled=true]/header:w-[min(64rem,calc(100vw-3rem))] lg:group-data-[scrolled=true]/header:px-6 motion-reduce:transition-none"
      >
        <Link href="/" className="inline-flex min-h-touch min-w-0 shrink items-center">
          <BrandLogo eager />
          <span className="sr-only"> — {ui.homeLabel}</span>
        </Link>

        <div className="hidden md:block lg:hidden">
          <StatusBar city={headOffice.city} />
        </div>

        <nav
          aria-label={ui.menuTitle}
          className="hidden shrink-0 items-center gap-1 lg:flex xl:gap-2"
        >
          {sections.map((item) => (
            <SectionLink
              key={item.id}
              section={item.id}
              className="inline-flex min-h-touch shrink-0 items-center whitespace-nowrap rounded-full px-3 py-1.5 font-sans text-[13px] font-medium tracking-normal opacity-80 transition-colors hover:bg-ink/8 hover:text-ink hover:opacity-100 group-data-[scrolled=true]/header:min-h-9 group-data-[tone=dark]/header:hover:bg-paper/12 group-data-[tone=dark]/header:hover:text-paper"
            >
              {item.label}
            </SectionLink>
          ))}
        </nav>

        <div className="flex shrink-0 items-center lg:hidden">
          <MenuOverlay showStaffLogin={portalEnabled} />
        </div>
      </div>
    </HeaderShell>
  );
}
