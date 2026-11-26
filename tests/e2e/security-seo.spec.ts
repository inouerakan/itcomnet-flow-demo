import { expect, test } from "@playwright/test";

test.describe("header keamanan dan SEO", () => {
  test("halaman publik mengirim header keamanan", async ({ request }) => {
    const response = await request.get("/");
    const headers = response.headers();
    expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["x-powered-by"]).toBeUndefined();
  });

  test("/login dan /portal diberi noindex", async ({ request }) => {
    for (const path of ["/login", "/portal"]) {
      const response = await request.get(path);
      expect(response.headers()["x-robots-tag"], path).toContain("noindex");
    }
    expect((await request.get("/portal")).headers()["cache-control"]).toContain("no-store");
  });

  test("robots.txt dan sitemap.xml", async ({ request }) => {
    const robots = await (await request.get("/robots.txt")).text();
    expect(robots).toContain("Disallow: /login");
    expect(robots).toContain("Disallow: /portal");
    expect(robots).toMatch(/Sitemap: .*\/sitemap\.xml/);

    const sitemap = await (await request.get("/sitemap.xml")).text();
    for (const path of ["/about", "/services", "/offices", "/experience", "/partners", "/contact"]) {
      expect(sitemap).toContain(`${path}</loc>`);
    }
    expect(sitemap).not.toContain("/login");
    expect(sitemap).not.toContain("/portal");
  });

  test("metadata per halaman: title, description, canonical, Open Graph", async ({ page }) => {
    for (const [path, title] of [
      ["/", /IT-Com Net/],
      ["/about", /About us · IT-Com Net/],
      ["/offices", /Our Office · IT-Com Net/],
    ] as const) {
      await page.goto(path);
      await expect(page).toHaveTitle(title);
      await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /.{20,}/);
      const canonical = await page.locator('link[rel="canonical"]').getAttribute("href");
      expect(new URL(canonical ?? "").pathname).toBe(path);
      await expect(page.locator('meta[property="og:image"]').first()).toHaveAttribute("content", /opengraph-image/);
    }
  });

  test("gambar Open Graph tersedia", async ({ request }) => {
    const response = await request.get("/opengraph-image");
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain("image/png");
  });

  test("JSON-LD Organization di Home berisi tiga kantor", async ({ page }) => {
    await page.goto("/");
    const raw = await page.locator('script[type="application/ld+json"]').textContent();
    const data = JSON.parse(raw ?? "{}");
    expect(data["@type"]).toBe("Organization");
    expect(data.location).toHaveLength(3);
  });
});
