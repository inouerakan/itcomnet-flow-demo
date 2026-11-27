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

  test("hero: judul ada di HTML server dan langsung terlihat", async ({ page }) => {
    const response = await page.request.get("/");
    expect(await response.text()).toContain("ICT Solutions");
    await page.goto("/");
    const hero = page.locator("#hero-title");
    await expect(hero).toHaveAccessibleName(/ICT Solutions & Systems Integration/);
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

  test("Offices: peta level Jawa dan popup ketiga kantor langsung tampil tanpa pin", async ({ page }) => {
    await gotoSettled(page, "/#offices");
    await expect(page.locator("#offices .pin-spacer")).toHaveCount(0);
    if (isDesktop(page)) {
      for (const city of ["bandung", "cirebon", "yogyakarta"]) {
        await expect(page.locator(`[data-card="${city}"]`)).toBeVisible();
      }
    } else {
      await expect(page.locator("#addresses article")).toHaveCount(3);
    }
  });

  test("Services: seluruh 8 layanan tampil sekaligus di grid desktop, vertikal di mobile", async ({ page }) => {
    await gotoSettled(page, "/");
    const panels = page.locator("[data-service-panel]");
    await expect(panels).toHaveCount(8);
    if (isDesktop(page)) {
      const first = await panels.nth(0).boundingBox();
      const fourth = await panels.nth(3).boundingBox();
      const fifth = await panels.nth(4).boundingBox();
      // Baris pertama (4 kolom sejajar) dan baris kedua di bawahnya.
      expect(Math.abs(fourth!.y - first!.y)).toBeLessThan(8);
      expect(fourth!.x).toBeGreaterThan(first!.x);
      expect(fifth!.y).toBeGreaterThan(first!.y);
    } else {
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

  test("fokus keyboard ke tombol hero tetap di viewport", async ({ page }) => {
    await gotoSettled(page, "/");
    const button = page.getByRole("link", { name: "View services" });
    await button.focus();
    await expect(button).toBeInViewport();
  });

  test("header bertema terang di atas hero, gelap di atas blok Value for Money", async ({ page }) => {
    await gotoSettled(page, "/");
    const header = page.locator("[data-site-header]");
    await expect(header).toHaveAttribute("data-tone", "light");
    const darkBlock = page.locator('#about [data-surface="dark"]');
    await darkBlock.evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY));
    await expect(header).toHaveAttribute("data-tone", "dark");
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

  test("hero: tanpa geser; logo dan judul langsung tampil", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("#hero-title")).toBeVisible();
    await expect(page.locator("[data-logo-end]")).toBeVisible();
  });

  test("menu melompat langsung ke seksi", async ({ page }) => {
    await gotoSettled(page, "/");
    await openSection(page, /Contact/);
    await expect
      .poll(() => page.locator("#contact").evaluate((el) => Math.round(el.getBoundingClientRect().top)))
      .toBeLessThanOrEqual(2);
  });

  test("Offices: tanpa pin; ketiga kantor tampil langsung", async ({ page }) => {
    await gotoSettled(page, "/");
    if (isDesktop(page)) {
      await expect(page.locator('[data-card="cirebon"]')).toBeVisible();
      await expect(page.locator('[data-card="bandung"]')).toBeVisible();
      await expect(page.locator('[data-card="yogyakarta"]')).toBeVisible();
    } else {
      await expect(page.locator("#addresses article")).toHaveCount(3);
    }
  });
});
