import Link from "next/link";
import { staffLogin, ui } from "@/content/navigation";
import { getHeadOffice } from "@/lib/content";
import { BrandLogo } from "./BrandLogo";
import { HeaderShell } from "./HeaderShell";
import { MenuOverlay } from "./MenuOverlay";
import { StatusBar } from "./StatusBar";

export function Header() {
  const headOffice = getHeadOffice();

  return (
    <HeaderShell>
      <div className="site-container grid h-header grid-cols-[1fr_auto] items-center gap-4 md:grid-cols-[1fr_auto_1fr]">
        <Link href="/" className="inline-flex min-h-touch items-center justify-self-start">
          <BrandLogo eager className="h-9 w-auto md:h-10" />
          <span className="sr-only"> — {ui.homeLabel}</span>
        </Link>

        <div className="hidden md:block">
          <StatusBar city={headOffice.city} />
        </div>

        <div className="flex items-center gap-2 justify-self-end md:gap-4">
          <Link
            href={staffLogin.href}
            prefetch={false}
            className="label-mono hidden min-h-touch items-center px-2 text-charcoal underline-offset-4 hover:text-ink hover:underline sm:inline-flex"
          >
            {staffLogin.label}
          </Link>
          <MenuOverlay />
        </div>
      </div>
    </HeaderShell>
  );
}
