import { ArrowLeftIcon } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { GridLines } from "@/components/layout/GridLines";
import { SkipLink } from "@/components/layout/SkipLink";
import { StatusBar } from "@/components/layout/StatusBar";
import { ui } from "@/content/navigation";
import { loginCopy } from "@/content/pages";
import { getHeadOffice } from "@/lib/content";
import { isPortalEnabled } from "@/lib/portal/feature";

export const dynamic = "force-dynamic";

/**
 * Shell minimal untuk area autentikasi (/login).
 * Memakai sistem grid, warna, dan tipografi yang sama dengan halaman publik (DESIGN.md),
 * tanpa animasi berat atau footer promosi.
 */
export default function AuthLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  if (!isPortalEnabled()) {
    notFound();
  }
  const headOffice = getHeadOffice();

  return (
    <div className="flex min-h-svh flex-col bg-paper text-ink">
      <SkipLink />
      <GridLines />
      <header className="relative z-10 border-b border-line bg-paper">
        <div className="site-container grid h-header grid-cols-[1fr_auto] items-center gap-4 md:grid-cols-[1fr_auto_1fr]">
          <Link href="/" className="inline-flex min-h-touch items-center justify-self-start">
            <BrandLogo eager />
            <span className="sr-only"> — {ui.homeLabel}</span>
          </Link>

          <div className="hidden md:block">
            <StatusBar city={headOffice.city} />
          </div>

          <div className="justify-self-end">
            <Link
              href="/"
              className="label-mono inline-flex min-h-touch items-center gap-2 px-2 text-charcoal underline-offset-4 hover:text-ink hover:underline"
            >
              <ArrowLeftIcon size={16} aria-hidden="true" />
              <span>{loginCopy.backHome}</span>
            </Link>
          </div>
        </div>
      </header>
      <main id="main" tabIndex={-1} className="relative z-[1] flex flex-1 items-center focus:outline-none">
        {children}
      </main>
    </div>
  );
}
