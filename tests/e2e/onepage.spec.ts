import { expect, test, type Page } from "@playwright/test";
import { gotoSettled } from "./helpers";

const SECTIONS = [
  { id: "about", title: "About us" },
  { id: "services", title: "Services" },
  { id: "offices", title: "Our Offices" },
  { id: "experience", title: "Experiences" },
  { id: "partners", title: "Technology Partners" },
  { id: "contact", title: "Contact us" },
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

test.describe("halaman tunggal", () => {
  test("satu h1, enam seksi berurutan dengan judul h2", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    const tops: number[] = [];
    for (const section of SECTIONS) {
      const el = page.locator(`section#${section.id}`);
      await expect(el).toHaveCount(1);
      await expect(el.getByRole("heading", { level: 2 }).first()).toHaveText(section.title);
      tops.push(await el.evaluate((node) => node.getBoundingClientRect().top + window.scrollY));
    }
    expect([...tops].sort((a, b) => a - b)).toEqual(tops);
  });

  test("tanpa error, tanpa scroll horizontal, semua gambar ber-alt", async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto("/");
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 500) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 20));
      }
    });
    await page.waitForLoadState("networkidle");
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    expect(await page.locator("img:not([alt])").count()).toBe(0);
    expect(errors).toEqual([]);
  });

  test("terbaca tanpa JavaScript, navigasi footer berupa tautan hash", async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto("/");
    for (const section of SECTIONS) {
      await expect(page.locator(`#${section.id}`).getByRole("heading", { level: 2 }).first()).toHaveText(section.title);
    }
    const footer = page.getByRole("contentinfo");
    await expect(footer.getByRole("link", { name: "Offices" })).toHaveAttribute("href", "/#offices");
    await expect(footer.getByRole("link", { name: /\+62 821-2002-2242/ })).toHaveAttribute("href", "tel:+6282120022242");
    await context.close();
  });

  test("logo perusahaan dan nama PT. ITCOM NET INDOHADETAMA tampil di semua ukuran termasuk mobile", async ({ page, viewport }) => {
    await page.goto("/");
    const banner = page.getByRole("banner");
    const home = banner.getByRole("link", { name: /PT\. ITCOM NET INDOHADETAMA/ });
    await expect(home).toBeVisible();
    await expect(home.locator("img")).toHaveAttribute("src", /itcom-logo/);
    const nameEl = banner.getByText("PT. ITCOM NET INDOHADETAMA");
    await expect(nameEl).toBeVisible();

    const homeBox = await home.boundingBox();
    expect(homeBox).not.toBeNull();

    if ((viewport?.width ?? 0) >= 1024) {
      const nav = banner.getByRole("navigation", { name: "Site navigation" });
      await expect(nav).toBeVisible();
      const navBox = await nav.boundingBox();
      expect(navBox).not.toBeNull();
      expect((homeBox?.x ?? 0) + (homeBox?.width ?? 0)).toBeLessThanOrEqual((navBox?.x ?? 0) + 1);
    } else {
      const menuBtn = banner.getByRole("button", { name: "Menu" });
      await expect(menuBtn).toBeVisible();
      const menuBox = await menuBtn.boundingBox();
      expect(menuBox).not.toBeNull();
      expect((homeBox?.x ?? 0) + (homeBox?.width ?? 0)).toBeLessThanOrEqual((menuBox?.x ?? 0) + 1);
    }
  });

  test("Experience & Partners: blok logo transparan tanpa latar putih dan tanpa border", async ({ page }) => {
    await page.goto("/");
    const expHighlightTile = page.locator("#experience [data-client-highlight], #experience .aspect-\\[3\\/2\\]").first();
    const expMarqueeTile = page.locator("#experience [data-marquee-item]").first();
    const partnerMarqueeTile = page.locator("#partners [data-marquee-item]").first();

    for (const tile of [expHighlightTile, expMarqueeTile, partnerMarqueeTile]) {
      await expect(tile).toBeVisible();
      const styles = await tile.evaluate((el) => {
        const s = getComputedStyle(el);
        return { bg: s.backgroundColor, border: s.borderTopWidth };
      });
      expect(styles.bg).toBe("rgba(0, 0, 0, 0)");
      expect(styles.border).toBe("0px");
    }
  });

  test("Experience & Partners: ukuran tampil logo proporsional mengikuti dimensi PNG baru", async ({ page }) => {
    await page.goto("/");

    const santosa = await page.locator('#experience img[alt="Santosa Hospital"]').boundingBox();
    const borma = await page.locator('#experience img[alt="Borma Toserba"]').boundingBox();
    const festlink = await page.locator('#experience img[alt="Festival Citylink"]').boundingBox();
    expect(santosa).not.toBeNull();
    expect(borma).not.toBeNull();
    expect(festlink).not.toBeNull();
    expect(santosa!.width).toBeGreaterThan(borma!.width);
    expect(borma!.width).toBeGreaterThan(festlink!.width);

    const ruijie = await page.locator('#partners img[alt="Ruijie"]').boundingBox();
    const unv = await page.locator('#partners img[alt="UNV"]').boundingBox();
    expect(ruijie).not.toBeNull();
    expect(unv).not.toBeNull();
    expect(ruijie!.width).toBeGreaterThan(unv!.width);
  });

  test("menu menggulir ke seksi, memperbarui hash, dan memindah fokus", async ({ page, viewport }) => {
    await gotoSettled(page, "/");
    for (const id of ["experience", "about"] as const) {
      if ((viewport?.width ?? 0) >= 1024) {
        await page
          .getByRole("banner")
          .getByRole("navigation", { name: "Site navigation" })
          .getByRole("link", { name: new RegExp(id, "i") })
          .click();
      } else {
        await page.getByRole("button", { name: "Menu" }).click();
        await page.getByRole("dialog").getByRole("link", { name: new RegExp(id, "i") }).click();
        await expect(page.getByRole("dialog")).toBeHidden();
      }
      await expect(page).toHaveURL(new RegExp(`#${id}$`));
      await expect(page.locator(`#${id}`)).toBeFocused();
      await expect
        .poll(() => page.locator(`#${id}`).evaluate((el) => Math.round(el.getBoundingClientRect().top)))
        .toBeLessThanOrEqual(2);
    }
  });

  test("route lama dialihkan ke seksinya", async ({ page, request }) => {
    for (const section of SECTIONS) {
      const response = await request.get(`/${section.id}`, { maxRedirects: 0 });
      expect(response.status()).toBe(308);
      expect(response.headers()["location"]).toBe(`/#${section.id}`);
    }
    await gotoSettled(page, "/offices");
    await expect(page).toHaveURL(/\/#offices$/);
    await expect(page.locator("#offices-title")).toBeInViewport();
  });

  test("Services: 8 layanan tanpa penomoran item dan 8 kapabilitas, tanpa deskripsi kosong", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("[data-service-panel]")).toHaveCount(8);
    await expect(page.locator("[data-service-panel] .label-mono")).toHaveCount(0);
    await expect(page.locator("[data-capability]")).toHaveCount(8);
    await expect(page.locator("[data-service-panel] p:empty")).toHaveCount(0);
  });

  test("Offices: tiga alamat HTML, telepon, Open in Maps, serta galeri Workplace seragam", async ({ page }) => {
    await page.goto("/");
    const cards = page.locator("#addresses article");
    await expect(cards).toHaveCount(3);
    await expect(page.locator("#addresses address")).toHaveCount(3);
    const maps = page.locator("#addresses").getByRole("link", { name: /Open in Maps/ });
    await expect(maps).toHaveCount(3);
    await expect(maps.first()).toHaveAttribute("target", "_blank");
    await expect(maps.first()).toHaveAttribute("rel", /noopener/);
    await expect(page.locator("#offices [data-photo]")).toHaveCount(3);
  });

  test("Experience: 35 logo klien unik (marquee 3 baris + highlight), PLN Nusantara Power 5 lokasi", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator('#experience img:not([alt=""])')).toHaveCount(35);
    await expect(page.locator("#experience [data-marquee-track]")).toHaveCount(3);
    await expect(page.locator("#experience [data-marquee-item]")).toHaveCount(68);
    await expect(page.locator("#experience").getByRole("img", { name: "Pertamina" })).toHaveCount(1);
    await expect(page.getByRole("button", { name: "UBP Saguling" })).toBeVisible();
  });

  test("Partners: 17 logo terakses di marquee; salinan animasi disembunyikan pada reduced motion", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("#partners img")).toHaveCount(34);
    await expect(page.locator('#partners img:not([alt=""])')).toHaveCount(17);
    await expect(page.locator("[data-partner-grid]")).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Pause logos|Play logos/ })).toHaveCount(0);
  });

  test("Contact: hanya telepon tiap kantor (telepon & email utama ada di footer)", async ({ page }) => {
    await page.goto("/");
    const contact = page.locator("#contact");
    await expect(contact.locator('a[href^="mailto:"]')).toHaveCount(0);
    await expect(contact.getByRole("link", { name: "+62 821-2002-2242" })).toHaveAttribute("href", "tel:+6282120022242");
    const footer = page.getByRole("contentinfo");
    await expect(footer.getByRole("link", { name: /ardian@indohadetama\.co\.id/ })).toHaveAttribute(
      "href",
      "mailto:ardian@indohadetama.co.id",
    );
  });

  test("404: chevron, judul, tautan Home", async ({ page }) => {
    const response = await page.goto("/tidak-ada");
    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Page not found");
    await gotoSettled(page, "/tidak-ada");
    await page.getByRole("link", { name: "Back to Home" }).click();
    await expect(page).toHaveURL(/\/$/);
  });
});
