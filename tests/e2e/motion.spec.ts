import { expect, test, type Page } from "@playwright/test";
import { gotoSettled } from "./helpers";

const isDesktop = (page: Page) => (page.viewportSize()?.width ?? 0) >= 1024;
const isMobile = (page: Page) => (page.viewportSize()?.width ?? 0) < 768;

function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error" || m.type() === "warning") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}

test.describe("motion aktif", () => {
  test.use({ reducedMotion: "no-preference" });

  test("semua halaman: tanpa error console saat digulir sampai akhir dan kembali", async ({ page }) => {
    // Tujuh halaman digulir penuh; di WebKit dengan banyak worker paralel bisa > 30 detik.
    test.setTimeout(90_000);
    const errors = trackErrors(page);
    for (const path of ["/", "/about", "/services", "/offices", "/experience", "/partners", "/contact"]) {
      await page.goto(path);
      await page.evaluate(async () => {
        const step = 400;
        for (let y = 0; y <= document.documentElement.scrollHeight; y += step) {
          window.scrollTo(0, y);
          await new Promise((r) => setTimeout(r, 16));
        }
        window.scrollTo(0, 0);
      });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, path).toBeLessThanOrEqual(0);
    }
    expect(errors).toEqual([]);
  });

  test("hero: judul ada di HTML server dan terlihat setelah intro", async ({ page }) => {
    const response = await page.request.get("/");
    expect(await response.text()).toContain("ICT Solutions");
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName(/ICT Solutions & Systems Integration/);
    await page.waitForTimeout(1800); // timeline ≤ 1.6s
    await expect(page.getByRole("heading", { level: 1 })).toBeInViewport();
  });

  test("header sembunyi saat scroll turun, muncul saat naik", async ({ page }) => {
    await page.goto("/about");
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

  test("navigasi klien: halaman tujuan tampil penuh", async ({ page }) => {
    await gotoSettled(page, "/");
    await page.getByRole("button", { name: "Menu" }).click();
    await page.getByRole("dialog").getByRole("link", { name: /Contact/ }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Contact us");
    await page.waitForTimeout(700);
    const opacity = await page.locator("main > div").first().evaluate((el) => getComputedStyle(el).opacity);
    expect(opacity).toBe("1");
  });

  test("/offices: tombol kota memindahkan scroll ke kota dan menandai aria-current", async ({ page }) => {
    await gotoSettled(page, "/offices");
    const nav = page.getByRole("navigation", { name: "Jump to office" });
    await nav.getByRole("link", { name: "Yogyakarta" }).click();
    await expect(nav.getByRole("link", { name: "Yogyakarta" })).toHaveAttribute("aria-current", "true", {
      timeout: 8000,
    });
    await expect(page.locator('[data-card="yogyakarta"]')).toBeVisible();
  });

  test("/offices: kartu mengikuti playhead saat scroll mundur", async ({ page }) => {
    await gotoSettled(page, "/offices");
    const nav = page.getByRole("navigation", { name: "Jump to office" });
    await nav.getByRole("link", { name: "Cirebon" }).click();
    await expect(page.locator('[data-card="cirebon"]')).toBeVisible({ timeout: 8000 });
    await nav.getByRole("link", { name: "Bandung" }).click();
    await expect(page.locator('[data-card="bandung"]')).toBeVisible({ timeout: 8000 });
    await expect(page.locator('[data-card="cirebon"]')).toBeHidden();
  });

  test("/services: desktop horizontal + fokus panel, mobile vertikal", async ({ page }) => {
    await page.goto("/services");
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

  test("/partners: marquee punya tombol jeda yang berfungsi", async ({ page }) => {
    await gotoSettled(page, "/partners");
    const toggle = page.getByRole("button", { name: "Pause logos" });
    await expect(toggle).toBeVisible();
    await toggle.click();
    await expect(page.getByRole("button", { name: "Play logos" })).toHaveAttribute("aria-pressed", "true");
  });

  test("/experience: memilih chip memperbarui keterangan", async ({ page }) => {
    await gotoSettled(page, "/experience");
    const chip = page.getByRole("button", { name: "PLTGU Grati" });
    await chip.click();
    await expect(chip).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByText("PLN Nusantara Power — PLTGU Grati")).toBeVisible();
  });

  test("home: hover layanan menampilkan pratinjau di desktop saja", async ({ page }) => {
    await page.goto("/");
    const row = page.locator("[data-service-index]").nth(2);
    await row.scrollIntoViewIfNeeded();
    if (isDesktop(page)) {
      const box = await row.boundingBox();
      await page.mouse.move(box!.x + 40, box!.y + box!.height / 2);
      await page.mouse.move(box!.x + 80, box!.y + box!.height / 2);
      await expect(page.locator("[data-preview]").nth(2)).toBeVisible();
    } else {
      await expect(row.locator("[data-photo]")).toBeVisible();
    }
  });

  test("home: marquee partner di ≥ 768px, grid di mobile", async ({ page }) => {
    await page.goto("/");
    const toggle = page.getByRole("button", { name: "Pause logos" });
    if (isMobile(page)) await expect(toggle).toBeHidden();
    else await expect(toggle).toBeVisible();
  });
});

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("semua konten langsung tampil tanpa pin dan tanpa SplitText", async ({ page }) => {
    for (const path of ["/", "/about", "/services", "/experience", "/partners"]) {
      await page.goto(path);
      // Tidak ada spacer pin dan tidak ada elemen hasil SplitText
      await expect(page.locator(".pin-spacer")).toHaveCount(0);
      const hidden = await page.evaluate(() =>
        Array.from(document.querySelectorAll("[data-reveal], [data-reveal] > *")).filter((el) => {
          const style = getComputedStyle(el);
          return style.visibility === "hidden" || Number(style.opacity) < 1;
        }).length,
      );
      expect(hidden, path).toBe(0);
    }
  });

  test("/offices: tanpa pin; tombol kota mengganti tampilan", async ({ page }) => {
    await gotoSettled(page, "/offices");
    await expect(page.locator(".pin-spacer")).toHaveCount(0);
    const nav = page.getByRole("navigation", { name: "Jump to office" });
    await nav.getByRole("link", { name: "Cirebon" }).click();
    await expect(nav.getByRole("link", { name: "Cirebon" })).toHaveAttribute("aria-current", "true");
    await expect(page.locator('[data-card="cirebon"]')).toBeVisible();
    await expect(page.locator('[data-card="bandung"]')).toBeHidden();
  });
});
