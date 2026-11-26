import { ArrowRightIcon } from "@phosphor-icons/react/ssr";
import Link from "next/link";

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

export function ButtonLink({
  href,
  children,
  variant = "primary",
  className = "",
}: {
  href: string;
  children: React.ReactNode;
  variant?: Variant;
  className?: string;
}) {
  return (
    <Link href={href} className={`${base} ${variants[variant]} ${className}`}>
      <span
        aria-hidden="true"
        className={`absolute inset-0 -z-10 origin-bottom scale-y-0 transition-transform duration-(--dur-fast) group-hover:scale-y-100 motion-reduce:transition-none ${fill[variant]}`}
      />
      <span>{children}</span>
      <ArrowRightIcon size={20} aria-hidden="true" />
    </Link>
  );
}
