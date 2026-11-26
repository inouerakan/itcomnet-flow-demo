import { EnvelopeSimpleIcon, PhoneIcon } from "@phosphor-icons/react/ssr";
import type { Metadata } from "next";
import { OfficeCard } from "@/components/sections/OfficeCard";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionLabel } from "@/components/ui/SectionLabel";
import { contactCopy } from "@/content/pages";
import { company, offices, toMailHref, toTelHref } from "@/lib/content";

export const metadata: Metadata = {
  alternates: { canonical: "/contact" },
  title: contactCopy.title,
  description: `Contact ${company.legalName}: ${company.contact.phone}, ${company.contact.email}.`,
};

/*
 * Blok orange "We create benefit…" (BUILD_PLAN §2.7) adalah footer situs,
 * yang langsung mengikuti konten halaman ini — tidak diulang agar tidak tampil dua kali.
 */
export default function ContactPage() {
  return (
    <>
      <PageHeader title={contactCopy.title} />

      <section aria-label={contactCopy.title} className="site-container pb-section">
        <dl className="grid gap-10 border-t border-ink pt-10 md:grid-cols-2">
          <div>
            <dt>
              <SectionLabel>{contactCopy.phoneLabel}</SectionLabel>
            </dt>
            <dd className="mt-3">
              <a
                href={toTelHref(company.contact.phone)}
                className="inline-flex min-h-touch items-center gap-3 text-h2 underline-offset-8 hover:underline"
              >
                <PhoneIcon size={32} aria-hidden="true" className="shrink-0" />
                <span>{company.contact.phone}</span>
              </a>
            </dd>
          </div>
          <div>
            <dt>
              <SectionLabel>{contactCopy.emailLabel}</SectionLabel>
            </dt>
            <dd className="mt-3">
              <a
                href={toMailHref(company.contact.email)}
                className="inline-flex min-h-touch items-center gap-3 text-h3 break-all underline-offset-8 hover:underline"
              >
                <EnvelopeSimpleIcon size={28} aria-hidden="true" className="shrink-0" />
                <span>{company.contact.email}</span>
              </a>
            </dd>
          </div>
        </dl>
      </section>

      <section aria-labelledby="contact-offices" className="site-container pb-section">
        <h2 id="contact-offices" className="text-h2">
          {contactCopy.officesTitle}
        </h2>
        <ul className="mt-10 grid gap-4 md:grid-cols-3">
          {offices.map((office) => (
            <li key={office.id}>
              <OfficeCard office={office} />
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
