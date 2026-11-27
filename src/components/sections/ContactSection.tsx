import { EnvelopeSimpleIcon, PhoneIcon } from "@phosphor-icons/react/ssr";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { SectionLabel } from "@/components/ui/SectionLabel";
import { contactCopy } from "@/content/pages";
import { company, offices, toMailHref, toTelHref } from "@/lib/content";

/*
 * 06 Contact. Blok orange "We create benefit…" (BUILD_PLAN §2.7) adalah footer yang langsung
 * mengikuti seksi ini. Alamat lengkap ada di seksi Offices; di sini hanya telepon tiap kantor.
 */
export function ContactSection() {
  return (
    <section id="contact" aria-labelledby="contact-title" className="scroll-mt-header pt-section focus:outline-none">
      <SectionHeader section="contact" title={contactCopy.title} titleId="contact-title" />

      <div className="site-container pb-section">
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

        <h3 className="mt-16 text-h3">{contactCopy.officesTitle}</h3>
        <ul className="mt-6 grid border-t border-line md:grid-cols-3">
          {offices.map((office) => (
            <li key={office.id} className="border-b border-line py-5 md:pr-6">
              <p className="label-mono text-charcoal">{office.type}</p>
              <p className="mt-1.5 text-lead font-semibold">{office.city}</p>
              <a
                href={toTelHref(office.phone)}
                className="mt-1.5 inline-flex min-h-touch items-center gap-2 text-[1.125rem] underline-offset-4 hover:underline"
              >
                <PhoneIcon size={22} aria-hidden="true" />
                <span>{office.phone}</span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
