import { describe, expect, it } from "vitest";
import { content } from "@/lib/content";
import { contentSecurityPolicy, securityHeaders } from "@/lib/security/headers";
import { organizationJsonLd, serializeJsonLd } from "@/lib/seo/organization";
import { resolveSiteUrl } from "@/lib/site";

const prod = { isDev: false, isHttps: true };

describe("header keamanan (AGENTS.md §7)", () => {
  it("memuat header wajib", () => {
    const keys = securityHeaders(prod).map((h) => h.key);
    expect(keys).toEqual(
      expect.arrayContaining([
        "Content-Security-Policy",
        "Strict-Transport-Security",
        "X-Content-Type-Options",
        "Referrer-Policy",
      ]),
    );
  });

  it("CSP melarang framing dan plugin", () => {
    const csp = contentSecurityPolicy(prod);
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("base-uri 'self'");
    expect(csp).toContain("upgrade-insecure-requests");
  });

  it("unsafe-eval hanya di development", () => {
    expect(contentSecurityPolicy(prod)).not.toContain("unsafe-eval");
    expect(contentSecurityPolicy({ isDev: true, isHttps: false })).toContain("unsafe-eval");
  });

  it("HSTS hanya di HTTPS", () => {
    const keys = securityHeaders({ isDev: false, isHttps: false }).map((h) => h.key);
    expect(keys).not.toContain("Strict-Transport-Security");
  });
});

describe("resolveSiteUrl", () => {
  it("default ke localhost untuk pengembangan", () => {
    expect(resolveSiteUrl(undefined).toString()).toBe("http://localhost:3000/");
  });

  it("membuang path, query, dan hash", () => {
    expect(resolveSiteUrl("https://example.co.id/a?b=1#c").toString()).toBe("https://example.co.id/");
  });

  it("menolak nilai tidak valid", () => {
    expect(() => resolveSiteUrl("bukan url")).toThrow();
  });
});

describe("JSON-LD Organization", () => {
  const data = organizationJsonLd(content, "https://example.co.id/");

  it("memuat nama resmi, kontak, dan tiga kantor", () => {
    expect(data.name).toBe(content.company.legalName);
    expect(data.telephone).toBe(content.company.contact.phone);
    expect(data.location).toHaveLength(3);
    expect(data.address?.postalCode).toBe("40239");
  });

  it("tidak mencantumkan koordinat perkiraan", () => {
    expect(JSON.stringify(data)).not.toMatch(/latitude|longitude|geo/);
  });

  it("serialisasi aman terhadap penutupan tag script", () => {
    expect(serializeJsonLd({ a: "</script><script>alert(1)</script>" })).not.toContain("</script>");
  });
});
