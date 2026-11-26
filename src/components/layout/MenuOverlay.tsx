"use client";

import { ListIcon, XIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { primaryNav, staffLogin, ui } from "@/content/navigation";
import { duration, ease, gsap, motionQueries, useGSAP } from "@/lib/gsap";

/**
 * Menu layar penuh (DESIGN.md §6). Memakai <dialog> modal native:
 * fokus terkunci di dalam dialog, Esc menutup, dan fokus kembali ke tombol pembuka.
 */
export function MenuOverlay() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const navigatingRef = useRef(false);
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const dialogId = useId();

  const animateIn = useRef<() => void>(() => undefined);

  // Tween dibuat lewat contextSafe agar ikut dibersihkan saat komponen dilepas (AGENTS.md §6.2).
  useGSAP(
    (_context, contextSafe) => {
      if (!contextSafe) return;
      animateIn.current = contextSafe(() => {
        const dialog = dialogRef.current;
        if (!dialog || !window.matchMedia(motionQueries.motionOK).matches) return;
        gsap.fromTo(
          dialog.querySelectorAll("[data-menu-item]"),
          { yPercent: 60, autoAlpha: 0 },
          { yPercent: 0, autoAlpha: 1, duration: duration.base, ease: ease.out, stagger: 0.05, overwrite: true },
        );
      });
    },
    { scope: dialogRef },
  );

  const show = () => {
    dialogRef.current?.showModal();
    setOpen(true);
    animateIn.current();
  };
  const close = () => dialogRef.current?.close();
  const closeForNavigation = () => {
    navigatingRef.current = true;
    close();
  };
  // Safari tidak memfokuskan tombol saat diklik, sehingga pemulihan fokus bawaan <dialog>
  // tidak bisa diandalkan: kembalikan fokus ke tombol Menu secara eksplisit (kecuali saat
  // menu ditutup karena berpindah halaman).
  const onDialogClose = () => {
    setOpen(false);
    if (!navigatingRef.current) triggerRef.current?.focus();
    navigatingRef.current = false;
  };

  // Tutup jika route berubah (mis. tombol back) saat menu terbuka.
  useEffect(() => {
    dialogRef.current?.close();
  }, [pathname]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={show}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={dialogId}
        className="label-mono inline-flex min-h-touch min-w-touch items-center justify-center gap-2 rounded-control px-3 text-ink hover:bg-ink hover:text-paper"
      >
        <ListIcon size={20} aria-hidden="true" />
        <span>{ui.menuOpen}</span>
      </button>

      <dialog
        ref={dialogRef}
        id={dialogId}
        aria-label={ui.menuTitle}
        onClose={onDialogClose}
        data-surface="dark"
        className="m-0 h-dvh max-h-none w-full max-w-none overflow-y-auto overscroll-contain bg-ink text-paper backdrop:bg-ink"
      >
        <div className="site-container flex min-h-full flex-col">
          <div className="flex h-header items-center justify-end">
            <button
              type="button"
              onClick={close}
              autoFocus
              className="label-mono inline-flex min-h-touch min-w-touch items-center justify-center gap-2 rounded-control px-3 text-paper hover:bg-orange hover:text-ink"
            >
              <XIcon size={20} aria-hidden="true" />
              <span>{ui.menuClose}</span>
            </button>
          </div>

          <nav aria-label={ui.menuTitle} className="flex flex-1 flex-col justify-center py-8">
            <ol className="flex flex-col">
              {primaryNav.map((item, index) => {
                const current = pathname === item.href;
                return (
                  <li key={item.href} data-menu-item="" className="border-t border-paper/15 last:border-b">
                    <Link
                      href={item.href}
                      onClick={closeForNavigation}
                      aria-current={current ? "page" : undefined}
                      className="group flex items-baseline gap-4 py-2 text-h1 md:gap-8"
                    >
                      <span className="label-mono w-8 shrink-0 text-orange">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <span className="group-hover:text-orange group-aria-[current=page]:text-orange">
                        {item.label}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ol>
          </nav>

          <div className="flex items-center justify-between border-t border-paper/15 py-6">
            <Link
              href={staffLogin.href}
              prefetch={false}
              onClick={closeForNavigation}
              className="label-mono inline-flex min-h-touch items-center text-paper underline-offset-4 hover:text-orange hover:underline"
            >
              {staffLogin.label}
            </Link>
          </div>
        </div>
      </dialog>
    </>
  );
}
