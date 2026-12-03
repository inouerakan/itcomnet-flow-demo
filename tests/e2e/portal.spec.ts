import { expect, test, type Page } from "@playwright/test";
import { gotoSettled } from "./helpers";

const isDesktop = (page: Page) => (page.viewportSize()?.width ?? 0) >= 1024;

function trackConsoleErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (err) => errors.push(err.message));
  return errors;
}

if (process.env.ENABLE_PORTAL !== "true") {
  test.describe("landing-page-only mode (default)", () => {
    test("menyembunyikan tautan login dan portal dari landing page", async ({ page }) => {
      const errors = trackConsoleErrors(page);
      await gotoSettled(page, "/");

      await expect(page.locator('a[href="/login"]')).toHaveCount(0);
      await expect(page.locator('a[href^="/portal"]')).toHaveCount(0);
      await expect(page.getByRole("link", { name: "Login" })).toHaveCount(0);
      expect(errors).toEqual([]);
    });

    test("mengembalikan HTTP 404 pada /login dan /portal tanpa membocorkan konten portal", async ({
      page,
      request,
    }) => {
      for (const route of ["/login", "/portal", "/portal/dashboard"]) {
        const res = await request.get(route, { maxRedirects: 0 });
        expect(res.status()).toBe(404);
        const html = await res.text();
        expect(html).not.toContain("Portal main menu");
        expect(html).not.toContain("Customer Invoices");
      }

      const loginResponse = await page.goto("/login");
      expect(loginResponse?.status()).toBe(404);
      await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
      await expect(page.getByRole("link", { name: "Back to Home" })).toBeVisible();

      const portalResponse = await page.goto("/portal");
      expect(portalResponse?.status()).toBe(404);
      await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
    });
  });
}

if (process.env.ENABLE_PORTAL === "true") {
test.describe("portal staff", () => {
  test("sidebar menu berbahasa Inggris, berurutan, tanpa Armada & Pajak dan Divisi, serta animasi buka-tutup", async ({
    page,
  }) => {
    const errors = trackConsoleErrors(page);
    await gotoSettled(page, "/portal");

    if (isDesktop(page)) {
      const nav = page.getByRole("navigation", { name: "Portal main menu" });
      const buttons = nav.locator("button");
      await expect(buttons).toHaveCount(5);
      await expect(buttons.nth(0)).toContainText("Dashboard");
      await expect(buttons.nth(1)).toContainText("PO/Purchasing");
      await expect(buttons.nth(2)).toContainText("Inventory");
      await expect(buttons.nth(3)).toContainText("Sales");
      await expect(buttons.nth(4)).toContainText("Client");

      await expect(page.locator("aside")).not.toContainText("Armada & Pajak");
      await expect(page.locator("aside")).not.toContainText("Divisi");

      // Empty placeholder views for PO/Purchasing and Inventory
      await buttons.nth(1).click();
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("PO/Purchasing");
      await expect(page.getByText(/currently empty/i)).toBeVisible();

      await buttons.nth(2).click();
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Inventory");
      await expect(page.getByText(/currently empty/i)).toBeVisible();

      // Sidebar collapse/expand animation updates width smoothly (252 -> 76 -> 252)
      const aside = page.locator("aside.p-sidebar").first();
      const expandedBox = await aside.boundingBox();
      expect(Math.round(expandedBox?.width ?? 0)).toBe(252);

      await page.getByRole("button", { name: "Collapse sidebar" }).click();
      await expect
        .poll(async () => Math.round((await aside.boundingBox())?.width ?? 0))
        .toBe(76);

      await page.getByRole("button", { name: "Expand sidebar" }).click();
      await expect
        .poll(async () => Math.round((await aside.boundingBox())?.width ?? 0))
        .toBe(252);
    } else {
      await expect(page.getByRole("button", { name: "Open portal navigation menu" })).toBeVisible();
    }

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    expect(overflow).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  });

  test("pagination dan input halaman hadir di setiap tabel portal", async ({ page }) => {
    await gotoSettled(page, "/portal");

    // 1. Dashboard Recent Invoices table has pagination & page input
    const dashPagination = page.getByRole("region", { name: "Recent invoices" });
    await expect(dashPagination.getByLabel("Go to page number")).toBeVisible();
    await dashPagination.getByLabel("Go to page number").fill("2");
    await dashPagination.getByLabel("Go to page number").press("Enter");
    await expect(dashPagination.getByText(/Page 2 \//)).toBeVisible();

    // 2. Sales -> Cut-Off Period Summary table + Invoices table have pagination
    if (isDesktop(page)) {
      await page.getByRole("navigation", { name: "Portal main menu" }).getByRole("button", { name: /Sales/ }).click();
    } else {
      await page.getByRole("button", { name: "Open portal navigation menu" }).click();
      await page.getByRole("navigation", { name: "Portal main menu" }).getByRole("button", { name: /Sales/ }).click();
    }
    await expect(page.getByText(/Page 1 \/ 2 · 12 periods/)).toBeVisible();

    await page.getByRole("tab", { name: /Invoices/ }).click();
    await expect(page.getByText(/Page 1 \/ 45 · 450 invoices/)).toBeVisible();

    // 3. Invoices -> Detail view item breakdown table also has pagination
    await page.locator("tbody tr").first().click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Invoice Detail");
    await expect(page.getByText(/Page 1 \/ 1 · 1 items/)).toBeVisible();
    await page.getByRole("button", { name: "Back from invoice detail" }).click();

    // 4. Client table has pagination
    if (isDesktop(page)) {
      await page.getByRole("navigation", { name: "Portal main menu" }).getByRole("button", { name: /Client/ }).click();
    } else {
      await page.getByRole("button", { name: "Open portal navigation menu" }).click();
      await page.getByRole("navigation", { name: "Portal main menu" }).getByRole("button", { name: /Client/ }).click();
    }
    await expect(page.getByText(/Page 1 \/ .* clients/)).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test("form invoice: customer input teks biasa + cache history, dropdown sejajar horizontal, product sticky, auto-enter", async ({
    page,
  }) => {
    await gotoSettled(page, "/portal");

    if (isDesktop(page)) {
      await page.getByRole("navigation", { name: "Portal main menu" }).getByRole("button", { name: /Sales/ }).click();
    } else {
      await page.getByRole("button", { name: "Open portal navigation menu" }).click();
      await page.getByRole("navigation", { name: "Portal main menu" }).getByRole("button", { name: /Sales/ }).click();
    }
    await page.getByRole("button", { name: "Create Invoice" }).click();

    // Customer input is plain text without datalist/dropdown
    const customerInput = page.getByLabel(/Customer/);
    await expect(customerInput).toBeVisible();
    await expect(customerInput).not.toHaveAttribute("list", /.+/);
    await expect(page.locator("datalist")).toHaveCount(0);

    // Horizontal alignment of paired rows on desktop/tablet
    if ((page.viewportSize()?.width ?? 0) >= 768) {
      const pairs = [
        ["#inv-payment-terms", "#inv-salesperson"],
        ["#inv-faktur-no", "#inv-sales-channel"],
        ["#inv-faktur-date", "#inv-ttd"],
      ] as const;
      for (const [leftSel, rightSel] of pairs) {
        const leftBox = await page.locator(leftSel).boundingBox();
        const rightBox = await page.locator(rightSel).boundingBox();
        expect(leftBox).not.toBeNull();
        expect(rightBox).not.toBeNull();
        expect(Math.abs((leftBox?.y ?? 0) - (rightBox?.y ?? 0))).toBeLessThanOrEqual(2);
      }
    }

    // Sticky Product column in Invoice Lines stays pinned when horizontally scrolled
    const stickyCell = page.locator("td.p-sticky-col-cell").first();
    await expect(stickyCell).toBeVisible();
    const stickyPosition = await stickyCell.evaluate((el) => getComputedStyle(el).position);
    expect(stickyPosition).toBe("sticky");
    const beforeScrollLeft = (await stickyCell.boundingBox())?.x ?? 0;
    await stickyCell.evaluate((el) => {
      const container = el.closest(".overflow-x-auto");
      if (container) container.scrollLeft = 400;
    });
    const afterScrollLeft = (await stickyCell.boundingBox())?.x ?? 0;
    expect(Math.abs(afterScrollLeft - beforeScrollLeft)).toBeLessThanOrEqual(2);

    // Auto-enter UX advances focus on Enter and caches customer history on save
    await customerInput.fill("PT Cache Test Nusantara");
    await customerInput.press("Enter");
    await expect(page.locator("#inv-date")).toBeFocused();

    const productInput = page.locator('input[aria-label="Product"]').first();
    await productInput.fill("Fiber Switch 24P");
    await productInput.press("Enter");
    await expect(page.locator('input[aria-label="Description"]').first()).toBeFocused();

    const unitPriceInput = page.locator('input[aria-label="Unit Price"]').first();
    await unitPriceInput.fill("2500000");

    await page.getByRole("button", { name: "Save" }).first().click();
    await expect(page.getByRole("status")).toContainText("PT Cache Test Nusantara");

    const cachedHistory = await page.evaluate(() =>
      window.localStorage.getItem("itcom-portal-customer-history-cache")
    );
    expect(cachedHistory).toContain("PT Cache Test Nusantara");

    // Reload preserves cached customer history & newly saved invoice
    await page.reload();
    const persisted = await page.evaluate(() =>
      window.localStorage.getItem("itcom-portal-customer-history-cache")
    );
    expect(persisted).toContain("PT Cache Test Nusantara");
  });

  test("form login mendukung auto-enter dari email ke password", async ({ page }) => {
    await gotoSettled(page, "/login");
    const emailInput = page.locator("#login-email");
    await emailInput.fill("staff@indohadetama.co.id");
    await emailInput.press("Enter");
    await expect(page.locator("#login-password")).toBeFocused();
  });
});
}
