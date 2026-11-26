import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { javaViewBox, toPercent } from "@/components/map/geometry";
import { mapsHref } from "@/components/sections/OfficeCard";
import { allMediaPaths, getMedia } from "@/content/media";
import { offices, services } from "@/lib/content";
import { slugify } from "@/lib/content/text";

describe("peta", () => {
  it("file SVG peta < 120 KB (BUILD_PLAN §2.4) dan punya path #land untuk <use>", () => {
    const file = join(process.cwd(), "public/map/indonesia.svg");
    expect(statSync(file).size).toBeLessThan(120 * 1024);
    expect(readFileSync(file, "utf8")).toContain('id="land"');
  });

  it("ketiga kantor berada di dalam tampilan level Jawa", () => {
    const box = javaViewBox();
    for (const office of offices) {
      const { left, top } = toPercent(office, box);
      expect(left).toBeGreaterThan(5);
      expect(left).toBeLessThan(95);
      expect(top).toBeGreaterThan(5);
      expect(top).toBeLessThan(95);
    }
  });

  it("tautan Open in Maps memakai alamat (koordinat masih perkiraan)", () => {
    const href = mapsHref(offices[0]!);
    expect(href).toMatch(/^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/);
    expect(decodeURIComponent(href)).toContain(offices[0]!.address);
  });
});

describe("media", () => {
  it("setiap foto layanan punya ukuran dan alt", () => {
    for (const service of services) {
      const media = getMedia(service.image);
      expect(media.width).toBeGreaterThan(0);
      expect(media.alt.length).toBeGreaterThan(5);
    }
  });

  it("semua file di manifest ada", () => {
    const missing = allMediaPaths.filter((p) => !existsSync(join(process.cwd(), "public", p)));
    expect(missing).toEqual([]);
  });

  it("menolak path tanpa metadata", () => {
    expect(() => getMedia("/photos/unknown.jpg")).toThrow();
  });
});

describe("slugify", () => {
  it("menghasilkan id yang valid", () => {
    expect(slugify("PLN Nusantara Power")).toBe("pln-nusantara-power");
    expect(slugify("PT Len Industri (Persero)")).toBe("pt-len-industri-persero");
  });
});

describe("splitLegalName", () => {
  it("kata terakhir di baris kedua", async () => {
    const { splitLegalName } = await import("@/lib/content/text");
    expect(splitLegalName("PT. ITCOM NET INDOHADETAMA")).toEqual(["PT. ITCOM NET", "INDOHADETAMA"]);
    expect(splitLegalName("ITCOM")).toEqual(["ITCOM", ""]);
  });
});
