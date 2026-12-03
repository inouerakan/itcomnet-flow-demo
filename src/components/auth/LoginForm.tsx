"use client";

import { ArrowRightIcon, EyeIcon, EyeSlashIcon, WarningCircleIcon } from "@phosphor-icons/react";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useFormAutoAdvance } from "@/components/portal/useFormAutoAdvance";
import { loginCopy } from "@/content/pages";
import { loginSchema } from "@/lib/auth/login";

type FieldErrors = Partial<Record<"email" | "password", string>>;

/**
 * Formulir login staf (DESIGN.md §6, BUILD_PLAN §3):
 * - Label selalu terlihat, tinggi input 48px (`h-control`), border `--line-strong`, radius 2px.
 * - Tombol tampilkan/sembunyikan kata sandi dengan target sentuh >= 44px.
 * - Validasi Zod + pesan error aksesibel (ikon + teks `--danger`).
 * - Tidak ada tautan pendaftaran publik (AGENTS.md §7).
 */
export function LoginForm({ redirectTo }: { redirectTo: string }) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const { handleKeyDown } = useFormAutoAdvance(formRef, {
    submitOnLastEnter: true,
  });
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      const nextErrors: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if ((key === "email" || key === "password") && !nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/auth/sign-in/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: parsed.data.email,
          password: parsed.data.password,
          callbackURL: redirectTo,
        }),
      });

      if (response.status === 404) {
        // Backend auth belum terpasang: arahkan langsung ke portal staf untuk preview frontend.
        router.push(redirectTo);
        router.refresh();
        return;
      }

      if (!response.ok) {
        // Pesan gagal generik: tidak membocorkan apakah email terdaftar (AGENTS.md §7).
        setFormError(loginCopy.errors.invalidCredentials);
        return;
      }

      const data = (await response.json().catch(() => null)) as { twoFactorRedirect?: boolean } | null;
      if (data?.twoFactorRedirect) {
        router.push("/login/two-factor");
        return;
      }

      router.push(redirectTo);
      router.refresh();
    } catch {
      setFormError(loginCopy.errors.unavailable);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="border border-line bg-surface p-6 sm:p-8 lg:p-10">
      <form
        ref={formRef}
        onSubmit={handleSubmit}
        onKeyDown={handleKeyDown}
        noValidate
        className="space-y-6"
      >
        {formError ? (
          <div
            role="alert"
            className="flex items-start gap-3 border border-danger bg-paper px-4 py-3 text-sm text-danger"
          >
            <WarningCircleIcon size={20} aria-hidden="true" className="mt-0.5 shrink-0" />
            <span>{formError}</span>
          </div>
        ) : null}

        <div>
          <label htmlFor="login-email" className="label-mono mb-2 block text-charcoal">
            {loginCopy.emailLabel}
          </label>
          <input
            id="login-email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: undefined }));
            }}
            placeholder={loginCopy.emailPlaceholder}
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={fieldErrors.email ? "login-email-error" : undefined}
            className="h-control w-full rounded-control border border-line-strong bg-paper px-4 text-ink placeholder:text-muted focus-visible:border-ink"
          />
          {fieldErrors.email ? (
            <p id="login-email-error" className="mt-2 flex items-center gap-2 text-sm text-danger">
              <WarningCircleIcon size={18} aria-hidden="true" className="shrink-0" />
              <span>{fieldErrors.email}</span>
            </p>
          ) : null}
        </div>

        <div>
          <label htmlFor="login-password" className="label-mono mb-2 block text-charcoal">
            {loginCopy.passwordLabel}
          </label>
          <div className="relative">
            <input
              id="login-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: undefined }));
              }}
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={fieldErrors.password ? "login-password-error" : undefined}
              className="h-control w-full rounded-control border border-line-strong bg-paper pr-12 pl-4 text-ink focus-visible:border-ink"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-pressed={showPassword}
              aria-label={showPassword ? loginCopy.hidePassword : loginCopy.showPassword}
              className="absolute inset-y-0 right-0 inline-flex min-h-touch min-w-touch items-center justify-center text-charcoal hover:text-ink"
            >
              {showPassword ? (
                <EyeSlashIcon size={20} aria-hidden="true" />
              ) : (
                <EyeIcon size={20} aria-hidden="true" />
              )}
            </button>
          </div>
          {fieldErrors.password ? (
            <p id="login-password-error" className="mt-2 flex items-center gap-2 text-sm text-danger">
              <WarningCircleIcon size={18} aria-hidden="true" className="shrink-0" />
              <span>{fieldErrors.password}</span>
            </p>
          ) : null}
        </div>

        <div className="pt-2">
          <button
            type="submit"
            disabled={isSubmitting}
            aria-busy={isSubmitting}
            className="group relative isolate inline-flex min-h-control w-full cursor-pointer items-center justify-between gap-3 overflow-hidden rounded-control bg-orange px-5 font-medium text-ink transition-colors hover:text-paper disabled:cursor-not-allowed disabled:opacity-70"
          >
            <span
              aria-hidden="true"
              className="absolute inset-0 -z-10 origin-bottom scale-y-0 bg-ink transition-transform duration-(--dur-fast) group-hover:scale-y-100 group-disabled:scale-y-0 motion-reduce:transition-none"
            />
            <span>{isSubmitting ? loginCopy.submitting : loginCopy.submit}</span>
            <ArrowRightIcon size={20} aria-hidden="true" />
          </button>
        </div>
      </form>

      <p className="mt-6 border-t border-line pt-5 text-sm text-muted">{loginCopy.provisionNote}</p>
    </div>
  );
}
