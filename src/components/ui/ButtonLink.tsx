import { ArrowRightIcon } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { SectionLink } from "@/components/layout/SectionLink";
import type { SectionId } from "@/content/navigation";

type Variant = "primary" | "secondary" | "on-dark";

const base =
  "group relative isolate inline-flex min-h-control items-center gap-3 overflow-hidden rounded-control px-5 font-medium";

/**
 * DESIGN.md §6. Primer: latar orange, teks ink; hover: isian ink naik dari bawah, teks paper.
 * Sekunder: border 1px ink, transparan.
 */
const variants: Record<Variant, string> = {
  primary: "bg-orange text-ink transition-colors hover:text-paper",
  secondary: "border border-ink text-ink transition-colors hover:text-paper",
  "on-dark": "border border-paper text-paper transition-colors hover:text-ink",
};

const fill: Record<Variant, string> = {
  primary: "bg-ink",
  secondary: "bg-ink",
  "on-dark": "bg-orange",
};

/** `section`: tautan ke seksi halaman tunggal (gulir halus). Selain itu memakai `href` biasa. */
export function ButtonLink({
  href,
  section,
  children,
  variant = "primary",
  className = "",
}: {
  href?: string;
  section?: SectionId;
  children: React.ReactNode;
  variant?: Variant;
  className?: string;
}) {
  const classes = `${base} ${variants[variant]} ${className}`;
  const content = (
    <>
      <span
        aria-hidden="true"
        className={`absolute inset-0 -z-10 origin-bottom scale-y-0 transition-transform duration-(--dur-fast) group-hover:scale-y-100 motion-reduce:transition-none ${fill[variant]}`}
      />
      <span>{children}</span>
      <ArrowRightIcon size={20} aria-hidden="true" />
    </>
  );
  if (section) {
    return (
      <SectionLink section={section} className={classes}>
        {content}
      </SectionLink>
    );
  }
  return (
    <Link href={href ?? "/"} className={classes}>
      {content}
    </Link>
  );
}
