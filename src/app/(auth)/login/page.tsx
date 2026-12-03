import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LoginForm } from "@/components/auth/LoginForm";
import { SectionLabel } from "@/components/ui/SectionLabel";
import { loginCopy } from "@/content/pages";
import { safePortalRedirect } from "@/lib/auth/login";
import { isPortalEnabled } from "@/lib/portal/feature";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: loginCopy.title,
  robots: { index: false, follow: false },
};

/** Halaman login staf (AGENTS.md §4, §7; BUILD_PLAN §3). */
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ redirect?: string | string[] }>;
}) {
  if (!isPortalEnabled()) {
    notFound();
  }
  const params = await searchParams;
  const rawRedirect = Array.isArray(params.redirect) ? params.redirect[0] : params.redirect;
  const redirectTo = safePortalRedirect(rawRedirect);

  return (
    <section aria-labelledby="login-title" className="site-container py-12 md:py-20">
      <div className="grid grid-cols-4 items-start gap-y-10 md:grid-cols-8 lg:grid-cols-12">
        <div className="col-span-4 md:col-span-8 lg:col-span-5 lg:pr-6">
          <SectionLabel number={loginCopy.sectionNumber}>{loginCopy.sectionLabel}</SectionLabel>
          <h1 id="login-title" className="mt-6 text-h1">
            {loginCopy.title}
          </h1>
          <span aria-hidden="true" className="accent-rule mt-6" />
          <p className="mt-6 max-w-prose text-lead text-charcoal">{loginCopy.subtitle}</p>
        </div>

        <div className="col-span-4 md:col-span-8 lg:col-span-6 lg:col-start-7">
          <LoginForm redirectTo={redirectTo} />
        </div>
      </div>
    </section>
  );
}
