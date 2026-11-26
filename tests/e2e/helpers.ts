import type { Page } from "@playwright/test";

/**
 * Buka halaman dan tunggu sampai tenang (jaringan + font) sebelum berinteraksi.
 * Di emulasi WebKit mobile, klik Playwright tepat setelah `load` kadang tidak terkirim ke
 * halaman sama sekali (tidak ada event click di dokumen) — artefak emulasi, bukan bug aplikasi.
 */
export async function gotoSettled(page: Page, path: string) {
  await page.goto(path, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
}
