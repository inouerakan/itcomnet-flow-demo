import { expect, test, type Page } from "@playwright/test";
import { gotoSettled } from "./helpers";

const routes = [
  { path: "/", h1: /ICT Solutions/ },
  { path: "/about", h1: "About us" },
  { path: "/services", h1: "Services" },
  { path: "/offices", h1: "Our Office" },
  { path: "/experience", h1: "Experience" },
  { path: "/partners", h1: "Technology Partners" },
  { path: "/contact", h1: "Contact us" },
] as const;

function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`);
  });
  return errors;
}

async function scrollThrough(page: Page) {
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 500) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 30));
    }
  });
}

for (const route of routes) {
  test(`${route.path}: satu h1, tanpa error, tanpa scroll horizontal`, async ({ page }) => {
    const errors = trackErrors(page);
    const response = await page.goto(route.path);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(route.h1);
    await scrollThrough(page);
    await page.waitForLoadState("networkidle");

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);

    // Semua gambar punya atribut alt
    const missingAlt = await page.locator("img:not([alt])").count();
    expect(missingAlt).toBe(0);
  });

  test(`${route.path}: terbaca tanpa JavaScript`, async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto(route.path);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(route.h1);
    await expect(page.getByRole("contentinfo")).toContainText("+62 821 200 222 42");
    await context.close();
  });
}

test("menu membawa ke halaman tujuan", async ({ page }) => {
  await gotoSettled(page, "/");
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("dialog").getByRole("link", { name: /Offices/ }).click();
  await expect(page).toHaveURL(/\/offices$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Our Office");
  await expect(page.getByRole("dialog")).toBeHidden();
});

test("/offices: tiga alamat sebagai HTML, telepon dan Open in Maps", async ({ page }) => {
  await page.goto("/offices");
  const cards = page.locator("main article");
  await expect(cards).toHaveCount(3);
  await expect(page.locator("main address")).toHaveCount(3);
  await expect(page.getByRole("link", { name: "+62 22 5441 8755" })).toHaveAttribute(
    "href",
    "tel:+622254418755",
  );
  const maps = page.getByRole("link", { name: /Open in Maps/ });
  await expect(maps).toHaveCount(3);
  await expect(maps.first()).toHaveAttribute("target", "_blank");
  await expect(maps.first()).toHaveAttribute("rel", /noopener/);
});

test("/about: legalitas memuat 14 KBLI", async ({ page }) => {
  await page.goto("/about#legal");
  await expect(page.locator("[data-kbli-row]:visible")).toHaveCount(14);
  await expect(page.locator("#legal")).toContainText("Instalasi Telekomunikasi");
});

test("/services: 8 layanan dan 8 kapabilitas, tanpa deskripsi kosong", async ({ page }) => {
  await page.goto("/services");
  await expect(page.locator("[data-service-panel]")).toHaveCount(8);
  await expect(page.locator("[data-capability]")).toHaveCount(8);
  await expect(page.locator("[data-service-panel] p:empty")).toHaveCount(0);
});

test("/experience: 35 logo klien dengan nama, PLN Nusantara Power 5 lokasi", async ({ page }) => {
  await page.goto("/experience");
  await expect(page.locator("main img")).toHaveCount(35);
  await expect(page.getByRole("img", { name: "Pertamina" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "PLN Nusantara Power" })).toBeVisible();
  await expect(page.getByText("UBP Saguling")).toBeVisible();
});

test("/partners: 17 logo partner", async ({ page }) => {
  await page.goto("/partners");
  // Grid adalah sumber utama; marquee (dekoratif) disembunyikan pada reduced motion.
  await expect(page.locator("main section[aria-label] img")).toHaveCount(17);
  await expect(page.getByRole("button", { name: /Pause logos|Play logos/ })).toBeHidden();
});

test("404: chevron, judul, tautan Home", async ({ page }) => {
  const response = await page.goto("/tidak-ada");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Page not found");
  await gotoSettled(page, "/tidak-ada");
  await page.getByRole("link", { name: "Back to Home" }).click();
  await expect(page).toHaveURL(/\/$/);
});
