import { expect, test, type Page } from "@playwright/test";
import { gotoSettled } from "./helpers";

const isDesktop = (page: Page) => (page.viewportSize()?.width ?? 0) >= 1024;

function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error" || m.type() === "warning") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}

/**
 * Gulir ke seksi lewat menu. Setelah menggulir turun, header (dan tombol Menu) tersembunyi
 * sesuai desain; fokus keyboard memunculkannya kembali (focusin), lalu Enter membuka menu.
 */
async function openSection(page: Page, label: RegExp) {
  const menu = page.getByRole("button", { name: "Menu" });
  await menu.focus();
  await expect(menu).toBeInViewport();
  await menu.press("Enter");
  await page.getByRole("dialog").getByRole("link", { name: label }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
}

test.describe("motion aktif", () => {
  test.use({ reducedMotion: "no-preference" });

  test("seluruh halaman: tanpa error console saat digulir sampai akhir dan kembali", async ({ page }) => {
    // Halaman tunggal yang panjang digulir penuh dua arah; WebKit dengan banyak worker paralel lambat.
    test.setTimeout(180_000);
    const errors = trackErrors(page);
    await page.goto("/");
    await page.evaluate(async () => {
      for (let y = 0; y <= document.documentElement.scrollHeight; y += 600) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 16));
      }
      for (let y = document.documentElement.scrollHeight; y >= 0; y -= 800) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 16));
      }
    });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  });

  test("hero: judul ada di HTML server dan terlihat setelah intro", async ({ page }) => {
    const response = await page.request.get("/");
    expect(await response.text()).toContain("ICT Solutions");
    await page.goto("/");
    const hero = page.locator("#hero-title");
    await expect(hero).toHaveAccessibleName(/ICT Solutions & Systems Integration/);
    // Hero adalah layar kedua (masuk dari kanan): gulir sampai transisi geser selesai.
    await page.evaluate(() => window.scrollTo(0, window.innerHeight));
    await page.waitForTimeout(1800); // timeline ≤ 1.6s
    await expect(hero).toBeInViewport();
    const hidden = await hero.evaluate((el) =>
      Array.from(el.querySelectorAll("*")).some((child) => Number(getComputedStyle(child).opacity) < 1),
    );
    expect(hidden).toBe(false);
  });

  test("header sembunyi saat scroll turun, muncul saat naik", async ({ page }) => {
    await page.goto("/");
    const header = page.locator("header").first();
    await page.evaluate(async () => {
      for (let i = 0; i < 12; i++) {
        window.scrollBy(0, 100);
        await new Promise((r) => setTimeout(r, 30));
      }
    });
    await expect.poll(async () => (await header.boundingBox())?.y ?? 0).toBeLessThan(-10);
    await page.evaluate(async () => {
      for (let i = 0; i < 4; i++) {
        window.scrollBy(0, -80);
        await new Promise((r) => setTimeout(r, 30));
      }
    });
    await expect.poll(async () => (await header.boundingBox())?.y ?? -100).toBeGreaterThanOrEqual(-1);
  });

  test("menu: gulir halus ke tiap seksi dan mendarat di atasnya", async ({ page }) => {
    await gotoSettled(page, "/");
    for (const id of ["services", "offices", "contact", "about"]) {
      await openSection(page, new RegExp(id, "i"));
      await expect
        .poll(() => page.locator(`#${id}`).evaluate((el) => Math.round(el.getBoundingClientRect().top)), {
          timeout: 8000,
        })
        .toBeLessThanOrEqual(2);
    }
  });

  test("Offices: tombol kota memindahkan scroll ke kota dan menandai aria-current", async ({ page }) => {
    await gotoSettled(page, "/");
    const nav = page.getByRole("navigation", { name: "Jump to office" });
    await nav.getByRole("link", { name: "Yogyakarta" }).click();
    await expect(nav.getByRole("link", { name: "Yogyakarta" })).toHaveAttribute("aria-current", "true", {
      timeout: 8000,
    });
    await expect(page.locator('[data-card="yogyakarta"]')).toBeVisible();
  });

  test("Offices: kartu mengikuti playhead saat scroll mundur", async ({ page }) => {
    await gotoSettled(page, "/");
    const nav = page.getByRole("navigation", { name: "Jump to office" });
    await nav.getByRole("link", { name: "Cirebon" }).click();
    await expect(page.locator('[data-card="cirebon"]')).toBeVisible({ timeout: 8000 });
    await nav.getByRole("link", { name: "Bandung" }).click();
    await expect(page.locator('[data-card="bandung"]')).toBeVisible({ timeout: 8000 });
    await expect(page.locator('[data-card="cirebon"]')).toBeHidden();
  });

  test("Services: desktop horizontal + fokus panel, mobile vertikal", async ({ page }) => {
    await gotoSettled(page, "/");
    const panels = page.locator("[data-service-panel]");
    if (isDesktop(page)) {
      await expect(panels.first()).toHaveAttribute("tabindex", "0");
      await panels.nth(6).focus();
      await expect(panels.nth(6)).toBeInViewport();
      await expect(page.locator("[data-services-progress]")).not.toHaveText("01 / 08");
    } else {
      await expect(panels.first()).not.toHaveAttribute("tabindex", /.*/);
      const first = await panels.nth(0).boundingBox();
      const second = await panels.nth(1).boundingBox();
      expect(second!.y).toBeGreaterThan(first!.y);
    }
  });

  test("Partners: petak marquee berukuran wajar dan logonya tergambar", async ({ page }) => {
    await gotoSettled(page, "/");
    await openSection(page, /Partners/);
    const items = page.locator("[data-marquee-item]");
    await expect(items.first()).toBeVisible();
    const sizes = await items.evaluateAll((els) =>
      els.slice(0, 6).map((el) => {
        const box = el.getBoundingClientRect();
        const img = el.querySelector("img")!.getBoundingClientRect();
        return { w: box.width, h: box.height, imgW: img.width, imgH: img.height };
      }),
    );
    for (const size of sizes) {
      expect(size.w).toBeLessThanOrEqual(200);
      expect(size.h).toBeLessThanOrEqual(140);
      expect(size.imgW).toBeGreaterThan(40);
      expect(size.imgH).toBeGreaterThan(20);
    }
  });

  test("Partners: marquee punya tombol jeda yang berfungsi", async ({ page }) => {
    await gotoSettled(page, "/");
    await openSection(page, /Partners/);
    const toggle = page.getByRole("button", { name: "Pause logos" });
    await expect(toggle).toBeVisible();
    await toggle.click();
    await expect(page.getByRole("button", { name: "Play logos" })).toHaveAttribute("aria-pressed", "true");
  });

  test("Experience: memilih chip memperbarui keterangan", async ({ page }) => {
    await gotoSettled(page, "/");
    const chip = page.getByRole("button", { name: "PLTGU Grati" });
    await chip.scrollIntoViewIfNeeded();
    await chip.click();
    await expect(chip).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByText("PLN Nusantara Power — PLTGU Grati")).toBeVisible();
  });

  test("layar pembuka: geser horizontal, logo maju ke kanan menuju slot hero", async ({ page }) => {
    await gotoSettled(page, "/");
    const travel = page.locator("[data-logo-travel]");
    const slot = page.locator("[data-logo-end]");
    const intro = page.locator("[data-intro]");

    // Awal: logo di tengah layar pembuka.
    const start = (await travel.boundingBox())!;
    const viewport = page.viewportSize()!;
    expect(Math.abs(start.x + start.width / 2 - viewport.width / 2)).toBeLessThan(4);

    // Setengah jalan: logo berada di antara titik awal dan slot.
    const introHeight = await intro.evaluate((el) => (el as HTMLElement).offsetHeight);
    await page.evaluate((y) => window.scrollTo(0, y), Math.round(introHeight / 2));
    await page.waitForTimeout(1200);
    const mid = (await travel.boundingBox())!;
    const slotMid = (await slot.boundingBox())!;
    expect(mid.x).toBeGreaterThan(start.x);
    expect(mid.x).toBeLessThan(slotMid.x + 1);
    // Geser horizontal: layar pembuka keluar ke kiri, hero masuk dari kanan, keduanya tetap di atas.
    const introBox = (await intro.boundingBox())!;
    const heroBox = (await page.locator("[data-hero]").boundingBox())!;
    expect(introBox.x).toBeLessThan(-viewport.width * 0.3);
    expect(heroBox.x).toBeGreaterThan(viewport.width * 0.2);
    expect(heroBox.x).toBeLessThan(viewport.width * 0.8);
    expect(Math.abs(heroBox.y)).toBeLessThan(2);

    // Akhir: logo tepat di atas slot (posisi dan ukuran).
    await page.evaluate((y) => window.scrollTo(0, y), introHeight);
    await expect
      .poll(async () => {
        const a = (await travel.boundingBox())!;
        const b = (await slot.boundingBox())!;
        return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y), Math.abs(a.width - b.width));
      })
      .toBeLessThanOrEqual(4);

    // Scroll mundur: logo kembali ke tengah.
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect
      .poll(async () => {
        const a = (await travel.boundingBox())!;
        return Math.abs(a.x + a.width / 2 - viewport.width / 2);
      })
      .toBeLessThan(4);
  });

  test("fokus keyboard ke tombol hero memperlihatkan hero", async ({ page }) => {
    await gotoSettled(page, "/");
    const button = page.getByRole("link", { name: "View services" });
    await button.focus();
    await expect(button).toBeInViewport();
  });

  test("header bertema gelap di atas layar pembuka, terang setelahnya", async ({ page }) => {
    await gotoSettled(page, "/");
    const header = page.locator("[data-site-header]");
    await expect(header).toHaveAttribute("data-tone", "dark");
    await page.locator("#about").evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY));
    await expect(header).toHaveAttribute("data-tone", "light");
  });

  test("Value for Money masuk dari kanan dan berhenti di posisinya", async ({ page }) => {
    await gotoSettled(page, "/");
    const text = page.getByRole("heading", { name: "Value for Money" });
    const block = text.locator("xpath=ancestor::*[@data-surface='dark'][1]");
    const top = await block.evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
    const vh = page.viewportSize()!.height;
    // Blok baru masuk dari bawah layar: teks masih jauh di kanan.
    await page.evaluate((y) => window.scrollTo(0, y), Math.round(top - vh * 0.9));
    await page.waitForTimeout(600);
    const early = await text.evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).m41);
    expect(early).toBeGreaterThan(50);
    // Blok di tengah layar: teks sudah di posisi aslinya.
    const height = await block.evaluate((el) => (el as HTMLElement).offsetHeight);
    await page.evaluate((y) => window.scrollTo(0, y), Math.round(top + height / 2 - vh / 2 + 40));
    await expect.poll(() => text.evaluate((el) => Math.round(new DOMMatrix(getComputedStyle(el).transform).m41))).toBe(0);
  });

  test("tautan lama /offices mendarat di peta", async ({ page }) => {
    await gotoSettled(page, "/offices");
    await expect(page).toHaveURL(/#offices$/);
    await expect(page.locator("#offices-title")).toBeInViewport();
  });
});

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("semua konten langsung tampil tanpa pin dan tanpa SplitText", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".pin-spacer")).toHaveCount(0);
    const hidden = await page.evaluate(
      () =>
        Array.from(document.querySelectorAll("[data-reveal], [data-reveal] > *")).filter((el) => {
          const style = getComputedStyle(el);
          return style.visibility === "hidden" || Number(style.opacity) < 1;
        }).length,
    );
    expect(hidden).toBe(0);
  });

  test("layar pembuka: tanpa geser; tersusun vertikal, logo tampil di pembuka dan di hero", async ({ page }) => {
    await page.goto("/");
    const introBox = (await page.locator("[data-intro]").boundingBox())!;
    const heroBox = (await page.locator("[data-hero]").boundingBox())!;
    expect(heroBox.y).toBeGreaterThanOrEqual(introBox.y + introBox.height - 1);
    expect(Math.abs(heroBox.x)).toBeLessThan(2);
    await expect(page.locator("[data-logo-travel]")).toBeVisible();
    await page.locator("#hero-title").scrollIntoViewIfNeeded();
    await expect(page.locator("[data-logo-end]")).toBeVisible();
    const moved = await page.locator("[data-logo-travel]").evaluate((el) => getComputedStyle(el).transform);
    expect(moved === "none" || moved === "matrix(1, 0, 0, 1, 0, 0)").toBe(true);
  });

  test("menu melompat langsung ke seksi", async ({ page }) => {
    await gotoSettled(page, "/");
    await openSection(page, /Contact/);
    await expect
      .poll(() => page.locator("#contact").evaluate((el) => Math.round(el.getBoundingClientRect().top)))
      .toBeLessThanOrEqual(2);
  });

  test("Offices: tanpa pin; tombol kota mengganti tampilan", async ({ page }) => {
    await gotoSettled(page, "/");
    const nav = page.getByRole("navigation", { name: "Jump to office" });
    await nav.getByRole("link", { name: "Cirebon" }).click();
    await expect(nav.getByRole("link", { name: "Cirebon" })).toHaveAttribute("aria-current", "true");
    await expect(page.locator('[data-card="cirebon"]')).toBeVisible();
    await expect(page.locator('[data-card="bandung"]')).toBeHidden();
  });
});
