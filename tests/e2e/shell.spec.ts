import { expect, test, type ConsoleMessage } from "@playwright/test";
import { gotoSettled } from "./helpers";

test.describe("kerangka situs (Fase 0)", () => {
  test("home tampil tanpa error console dan tanpa scroll horizontal", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (message: ConsoleMessage) => {
      if (message.type() === "error") errors.push(message.text());
    });
    page.on("pageerror", (error) => errors.push(error.message));

    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("INDOHADETAMA");
    await expect(page.locator("#hero-title")).toContainText("ICT Solutions");
    await expect(page.getByRole("contentinfo")).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  });

  test("konten terbaca tanpa JavaScript", async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("PT. ITCOM NET");
    await expect(page.locator("#hero-title")).toContainText("Integration");
    await expect(page.getByRole("contentinfo").getByRole("link", { name: /\+62 821-2002-2242/ })).toHaveAttribute(
      "href",
      "tel:+6282120022242",
    );
    await context.close();
  });

  test("tab pertama memfokuskan skip link", async ({ page, browserName }) => {
    // Safari/WebKit secara default tidak memasukkan tautan ke urutan Tab (perlu Option+Tab).
    test.skip(browserName === "webkit", "perilaku bawaan Safari");
    await page.goto("/");
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
  });

  test("menu: buka, Esc menutup, fokus kembali ke tombol", async ({ page, viewport }) => {
    test.skip((viewport?.width ?? 0) >= 1024, "desktop menampilkan navigasi langsung");
    await gotoSettled(page, "/");
    const trigger = page.getByRole("button", { name: "Menu" });
    await trigger.click();

    const dialog = page.getByRole("dialog", { name: "Site navigation" });
    await expect(dialog).toBeVisible();
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await expect(dialog.getByRole("button", { name: "Close" })).toBeFocused();
    await expect(dialog.getByRole("link", { name: /About/ })).toBeVisible();

    // Semua isi menu terjangkau (dialog bisa digulir bila layar pendek).
    const login = dialog.getByRole("link", { name: "Login" });
    if (process.env.ENABLE_PORTAL === "true") {
      await login.scrollIntoViewIfNeeded();
      await expect(login).toBeInViewport();
    } else {
      await expect(login).toHaveCount(0);
      const contact = dialog.getByRole("link", { name: /Contact/ });
      await contact.scrollIntoViewIfNeeded();
      await expect(contact).toBeInViewport();
    }

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
  });

  test("menu bisa dioperasikan hanya dengan keyboard", async ({ page, viewport }) => {
    test.skip((viewport?.width ?? 0) >= 1024, "desktop menampilkan navigasi langsung");
    await gotoSettled(page, "/");
    const trigger = page.getByRole("button", { name: "Menu" });
    await trigger.focus();
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog", { name: "Site navigation" });
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Enter"); // tombol Close sedang fokus
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test("reduced motion: konten langsung tampil", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });

  test("status bar menampilkan jam WIB", async ({ page, viewport }) => {
    test.skip(!viewport || viewport.width < 768 || viewport.width >= 1024, "status bar header tampil di 768px–1023px");
    await page.goto("/");
    // <header> juga dipakai sebagai kepala seksi; header situs = role "banner".
    const banner = page.getByRole("banner");
    await expect(banner.locator("time")).toHaveText(/^\d{2}:\d{2}$/);
    await expect(banner).toContainText("WIB");
  });
});
