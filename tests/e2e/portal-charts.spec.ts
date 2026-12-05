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

async function openSidebarTab(page: Page, labelRegex: RegExp) {
  if (isDesktop(page)) {
    await page
      .getByRole("navigation", { name: "Portal main menu" })
      .getByRole("button", { name: labelRegex })
      .click();
  } else {
    await page
      .getByRole("button", { name: "Open portal navigation menu" })
      .click();
    await page
      .getByRole("navigation", { name: "Portal main menu" })
      .getByRole("button", { name: labelRegex })
      .click();
  }
}

if (process.env.ENABLE_PORTAL === "true") {
  test.describe("portal charts, salesperson alignment & focus mode", () => {
    test("salesperson card spacing tight, sales detail period filter, and dynamic chart granularity", async ({
      page,
    }) => {
      const errors = trackConsoleErrors(page);
      await gotoSettled(page, "/portal");

      // 1. Navigate to Sales & Targets and verify no blank gap above Salesperson #1
      await openSidebarTab(page, /Sales/);
      const subtitle = page.getByText(
        "Ordered by target fulfillment · Click any rep for details"
      );
      const firstRepBtn = page.getByRole("button", {
        name: "View sales detail for Luthfi Humaidi A., S.T",
      });
      await expect(subtitle).toBeVisible();
      await expect(firstRepBtn).toBeVisible();

      const subtitleBox = await subtitle.boundingBox();
      const firstRepBox = await firstRepBtn.boundingBox();
      expect(subtitleBox).not.toBeNull();
      expect(firstRepBox).not.toBeNull();
      const topGap =
        (firstRepBox?.y ?? 0) - ((subtitleBox?.y ?? 0) + (subtitleBox?.height ?? 0));
      expect(topGap).toBeLessThan(32);

      // 2. Open Sales Detail and confirm PeriodFilterBar is visible & synced
      const periodBar = page.getByRole("region", { name: "Time period filter" });
      await periodBar.getByRole("button", { name: "Q4", exact: true }).click();
      await firstRepBtn.click();

      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        "Sales Detail"
      );
      await expect(periodBar).toBeVisible();
      await expect(
        periodBar.getByRole("button", { name: "Q4", exact: true })
      ).toHaveAttribute("data-active", "true");

      // Sales Activity in Q4 shows exactly 3 bars (Oct, Nov, Dec)
      const salesActivity = page.getByRole("region", {
        name: "Monthly sales activity",
      });
      await expect(
        salesActivity.locator('button[aria-label*=": Rp"]')
      ).toHaveCount(3);
      await expect(salesActivity).toContainText("Oct");
      await expect(salesActivity).toContainText("Dec");
      await expect(salesActivity).not.toContainText("Jan");

      // Switch to Oct 2026 inside Sales Detail -> Daily granularity (31 bars)
      await page.locator("#portal-month-filter").selectOption("2026-10");
      const dailyActivity = page.getByRole("region", {
        name: "Daily sales activity",
      });
      const dayBars = dailyActivity.locator('button[aria-label*=": Rp"]');
      await expect(dayBars).toHaveCount(31);

      // Clicking a daily bar pins/inspects that day without shrinking to 1 bar
      await dailyActivity
        .locator('button[aria-label^="15 Oct 2026:"]')
        .first()
        .click();
      await expect(dayBars).toHaveCount(31);
      await expect(dailyActivity).toContainText("15 Oct 2026");

      // Navigate back to Dashboard -> test Dashboard Q1 & Custom <= 7 days & Fullscreen Focus Mode
      await page.getByRole("button", { name: "Back from sales detail" }).click();
      await openSidebarTab(page, /Dashboard/);

      await periodBar.getByRole("button", { name: "Q1", exact: true }).click();
      await expect(
        page
          .getByRole("region", { name: "Monthly sales activity" })
          .locator('button[aria-label*=": Rp"]')
      ).toHaveCount(3);
      await expect(
        page
          .getByRole("region", { name: "Sales team activity matrix" })
          .getByText("Monthly sales revenue")
      ).toBeVisible();

      // Custom 7-day range -> 7 daily bars, then click "1 Day" button to sync end = start
      await periodBar.getByRole("button", { name: "Custom", exact: true }).click();
      await periodBar.getByLabel("Start date").fill("2026-05-01");
      await periodBar.getByLabel("End date").fill("2026-05-07");
      await expect(
        page
          .getByRole("region", { name: "Daily sales activity" })
          .locator('button[aria-label*=": Rp"]')
      ).toHaveCount(7);

      const oneDayBtn = periodBar.getByRole("button", {
        name: "Single day (use left date for both)",
      });
      await oneDayBtn.click();
      await expect(periodBar.getByLabel("End date")).toHaveValue("2026-05-01");
      await expect(oneDayBtn).toHaveAttribute("data-active", "true");
      await expect(
        page
          .getByRole("region", { name: "Daily sales activity" })
          .locator('button[aria-label*=": Rp"]')
      ).toHaveCount(1);

      // Reset to All (2026) -> 12 bars
      await periodBar.getByRole("button", { name: "All (2026)" }).click();
      await expect(
        page
          .getByRole("region", { name: "Monthly sales activity" })
          .locator('button[aria-label*=": Rp"]')
      ).toHaveCount(12);

      // 3. Fullscreen Focus Mode keeps desktop sidebar visible & exits with Esc
      const expandBtn = page.getByRole("button", {
        name: "Expand Sales Activity",
      });
      await expandBtn.click();

      const expandedSection = page.locator('section[data-chart-expanded="true"]');
      await expect(expandedSection).toBeVisible();
      const expandedBox = await expandedSection.boundingBox();
      const firstExpandedBarBox = await expandedSection
        .locator('button[aria-label*=": Rp"]')
        .first()
        .boundingBox();
      expect(expandedBox).not.toBeNull();
      expect(firstExpandedBarBox).not.toBeNull();
      expect(firstExpandedBarBox!.x - expandedBox!.x).toBeLessThan(120);
      if (isDesktop(page)) {
        const aside = page.locator("aside.p-sidebar").first();
        await expect(aside).toBeVisible();
        const asideBox = await aside.boundingBox();
        expect(asideBox).not.toBeNull();
        expect(expandedBox!.x).toBeGreaterThanOrEqual(
          asideBox!.x + asideBox!.width - 2
        );
      }

      await page.keyboard.press("Escape");
      await expect(
        page.locator('section[data-chart-expanded="true"]')
      ).toHaveCount(0);

      // 4. Finance view scoped Cash Flow + Fullscreen
      await openSidebarTab(page, /Finance/);
      await periodBar.getByRole("button", { name: "Q4", exact: true }).click();
      const cashFlowRegion = page.getByRole("region", {
        name: "Cash flow performance chart",
      });
      await expect(
        cashFlowRegion.locator('button[aria-label*="Cash In"]')
      ).toHaveCount(3);
      await expect(cashFlowRegion).not.toContainText("Jan");

      await page.getByRole("button", { name: "Expand Cash Flow Performance" }).click();
      await expect(
        page.locator('section[data-chart-expanded="true"]')
      ).toBeVisible();
      await page.getByRole("button", { name: "Exit focus mode for Cash Flow Performance" }).click();

      // 5. Client sub-tab under Sales -> chart focus mode
      await openSidebarTab(page, /Sales/);
      await page.getByRole("tab", { name: "Client" }).click();
      await page.getByRole("button", { name: "Expand Top Client Revenue Distribution" }).click();
      await expect(
        page.locator('section[data-chart-expanded="true"]')
      ).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(
        page.locator('section[data-chart-expanded="true"]')
      ).toHaveCount(0);

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth
      );
      expect(overflow).toBeLessThanOrEqual(0);
      expect(errors).toEqual([]);
    });
  });
}
