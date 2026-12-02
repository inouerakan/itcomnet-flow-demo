import { PhoneIcon, UserIcon } from "@phosphor-icons/react/ssr";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { contactCopy } from "@/content/pages";
import { offices, toTelHref } from "@/lib/content";

/*
 * 06 Contact. Blok orange "We create benefit…" (BUILD_PLAN §2.7) adalah footer yang langsung
 * mengikuti seksi ini. Kontak utama perusahaan ada di Footer; di sini telepon & PIC tiap kantor.
 */
export function ContactSection() {
  return (
    <section id="contact" aria-labelledby="contact-title" className="scroll-mt-header pt-section focus:outline-none">
      <SectionHeader section="contact" title={contactCopy.title} titleId="contact-title" />

      <div className="site-container pb-section">
        <div className="border-t border-ink pt-10">
          <h3 className="text-h3">{contactCopy.officesTitle}</h3>
          <ul className="mt-6 grid border-t border-line md:grid-cols-3">
            {offices.map((office) => (
              <li key={office.id} className="border-b border-line py-5 md:pr-6">
                <p className="label-mono text-charcoal">{office.type}</p>
                <p className="mt-1.5 text-lead font-semibold">{office.city}</p>
                <a
                  href={toTelHref(office.phone)}
                  className="mt-1.5 inline-flex min-h-touch items-center gap-2 text-body underline-offset-4 hover:underline"
                >
                  <PhoneIcon size={22} aria-hidden="true" />
                  <span>{office.phone}</span>
                </a>
                {office.contactPerson ? (
                  <p className="mt-1 flex items-center gap-2 text-body text-charcoal">
                    <UserIcon size={20} aria-hidden="true" className="shrink-0" />
                    <span>{office.contactPerson}</span>
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
