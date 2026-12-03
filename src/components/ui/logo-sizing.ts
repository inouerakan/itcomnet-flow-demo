import type { CSSProperties } from "react";

/** Skala dari dimensi PNG (lebar 325 / 500 / 700 px) agar pas di dalam petak 168×112 (mobile) dan 192×128 (desktop). */
export const LOGO_SCALE_MOBILE = 0.2;
export const LOGO_SCALE_DESKTOP = 0.24;

export const PROPORTIONAL_LOGO_BOX_CLASS =
  "relative h-[var(--logo-h-sm)] w-[var(--logo-w-sm)] max-h-full max-w-full shrink-0 md:h-[var(--logo-h-md)] md:w-[var(--logo-w-md)]";

export function getProportionalLogoStyle(
  width?: number,
  height?: number,
): CSSProperties | undefined {
  if (!width || !height || width <= 0 || height <= 0) {
    return undefined;
  }
  return {
    "--logo-w-sm": `${Math.round(width * LOGO_SCALE_MOBILE)}px`,
    "--logo-h-sm": `${Math.round(height * LOGO_SCALE_MOBILE)}px`,
    "--logo-w-md": `${Math.round(width * LOGO_SCALE_DESKTOP)}px`,
    "--logo-h-md": `${Math.round(height * LOGO_SCALE_DESKTOP)}px`,
  } as CSSProperties;
}
