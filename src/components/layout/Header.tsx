import Link from "next/link";
import { staffLogin, ui } from "@/content/navigation";
import { getHeadOffice } from "@/lib/content";
import { isPortalEnabled } from "@/lib/portal/feature";
import { BrandLogo } from "./BrandLogo";
import { HeaderShell } from "./HeaderShell";
import { MenuOverlay } from "./MenuOverlay";
import { StatusBar } from "./StatusBar";

export function Header() {
  const headOffice = getHeadOffice();
  const portalEnabled = isPortalEnabled();

  return (
    <HeaderShell>
      <div
        data-header-pill=""
        className="pointer-events-auto mx-auto grid h-header w-full max-w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border px-3 transition-[width,height,padding,background-color,border-color,border-radius,backdrop-filter] duration-[700ms] ease-[cubic-bezier(0.22,1,0.36,1)] sm:gap-3 sm:px-4 md:grid-cols-[1fr_auto_1fr] md:px-6 group-data-[scrolled=true]/header:h-12 group-data-[scrolled=true]/header:px-3.5 sm:group-data-[scrolled=true]/header:px-4 md:group-data-[scrolled=true]/header:w-[46rem] md:group-data-[scrolled=true]/header:px-5 motion-reduce:transition-none"
      >
        <Link href="/" className="inline-flex min-h-touch min-w-0 items-center justify-self-start">
          <BrandLogo eager />
          <span className="sr-only"> — {ui.homeLabel}</span>
        </Link>

        <div className="hidden md:block">
          <StatusBar city={headOffice.city} />
        </div>

        <div className="flex items-center gap-2 justify-self-end md:gap-3">
          {portalEnabled ? (
            <Link
              href={staffLogin.href}
              prefetch={false}
              className="label-mono hidden min-h-touch items-center px-2 underline-offset-4 opacity-80 hover:underline hover:opacity-100 sm:inline-flex"
            >
              {staffLogin.label}
            </Link>
          ) : null}
          <MenuOverlay showStaffLogin={portalEnabled} />
        </div>
      </div>
    </HeaderShell>
  );
}
