import { CaretRightIcon, EnvelopeSimpleIcon, PhoneIcon } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { MotionGroup } from "@/components/motion/MotionGroup";
import { sections, staffLogin, ui } from "@/content/navigation";
import { company, toMailHref, toTelHref } from "@/lib/content";
import { isPortalEnabled } from "@/lib/portal/feature";
import { SectionLink } from "./SectionLink";

const linkClass =
  "inline-flex min-h-touch items-center gap-2 text-body underline-offset-4 hover:underline";

export function Footer() {
  const year = new Date().getFullYear();
  const portalEnabled = isPortalEnabled();

  return (
    <footer className="relative z-[1] bg-orange text-ink">
      <div className="site-container pt-section pb-8">
        {/* Slogan bertumpuk; baris naik bergantian saat masuk layar */}
        <MotionGroup>
          <p className="max-w-[13ch] text-h1" data-reveal="lines">
            {company.closing.headline}
          </p>
        </MotionGroup>
        <p className="mt-6 max-w-prose text-lead">{company.closing.subline}</p>

        <div className="mt-16 grid gap-10 border-t border-ink/25 pt-8 md:grid-cols-8 lg:grid-cols-12">
          <section aria-labelledby="footer-contact" className="md:col-span-4 lg:col-span-5">
            <h2 id="footer-contact" className="label-mono">
              {ui.footerContactTitle}
            </h2>
            <ul className="mt-3 flex flex-col">
              <li>
                <a href={toTelHref(company.contact.phone)} className={linkClass}>
                  <PhoneIcon size={20} aria-hidden="true" />
                  <span>{company.contact.phone}</span>
                </a>
              </li>
              <li>
                <a href={toMailHref(company.contact.email)} className={`${linkClass} break-all`}>
                  <EnvelopeSimpleIcon size={20} aria-hidden="true" />
                  <span>{company.contact.email}</span>
                </a>
              </li>
            </ul>
          </section>

          <nav aria-labelledby="footer-nav" className="md:col-span-4 lg:col-span-4 lg:col-start-7">
            <h2 id="footer-nav" className="label-mono">
              {ui.footerNavTitle}
            </h2>
            <ul className="mt-3 grid grid-cols-2 gap-x-6">
              {sections.map((item) => (
                <li key={item.id}>
                  <SectionLink section={item.id} className={linkClass}>
                    <CaretRightIcon size={16} aria-hidden="true" />
                    <span>{item.label}</span>
                  </SectionLink>
                </li>
              ))}
              {portalEnabled ? (
                <li>
                  <Link href={staffLogin.href} prefetch={false} className={`${linkClass} label-mono`}>
                    <CaretRightIcon size={16} aria-hidden="true" />
                    <span>{staffLogin.label}</span>
                  </Link>
                </li>
              ) : null}
            </ul>
          </nav>
        </div>

        <p className="label-mono mt-12 border-t border-ink/25 pt-6">
          © {year} {company.legalName}
        </p>
      </div>
    </footer>
  );
}
