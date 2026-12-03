import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import raw from "@/content/company.json";
import {
  clients,
  company,
  content,
  getHeadOffice,
  legal,
  offices,
  services,
  technologyPartners,
  toMailHref,
  toTelHref,
} from "@/lib/content";
import { readPublicImageDimensions, withLogoDimensions } from "@/lib/content/logo-dimensions";
import { companyContentSchema } from "@/lib/content/schema";
import { splitHeroLines } from "@/lib/content/text";
import { getProportionalLogoStyle } from "@/components/ui/logo-sizing";

const publicDir = join(process.cwd(), "public");

describe("company.json", () => {
  it("lulus validasi skema", () => {
    expect(() => companyContentSchema.parse(raw)).not.toThrow();
  });

  it("memuat jumlah data sesuai company profile PDF", () => {
    expect(services).toHaveLength(8);
    expect(content.capabilities).toHaveLength(8);
    expect(clients).toHaveLength(35);
    expect(technologyPartners).toHaveLength(17);
    expect(offices.map((o) => o.id)).toEqual(["bandung", "cirebon", "yogyakarta"]);
    expect(legal.beforeJobCreationLaw).toHaveLength(2);
    expect(legal.riskBased).toHaveLength(12);
  });

  it("semua path aset ada di public/", () => {
    const paths = [
      ...services.map((s) => s.image),
      ...clients.map((c) => c.logo),
      ...technologyPartners.map((p) => p.logo),
    ];
    const missing = paths.filter((p) => !existsSync(join(publicDir, p)));
    expect(missing).toEqual([]);
  });

  it("tidak ada teks placeholder", () => {
    const text = readFileSync(join(process.cwd(), "src/content/company.json"), "utf8");
    expect(text).not.toMatch(/lorem|ipsum|TODO|TBD/i);
  });

  it("head office adalah Bandung dan PIC/nomor cabang sesuai", () => {
    expect(getHeadOffice().city).toBe("Bandung");
    expect(offices.map((o) => o.contactPerson)).toEqual(["Ardian", "Luthfi", "Azhar"]);
    expect(offices.map((o) => o.phone)).toEqual([
      "+62 821-2002-2242",
      "+62 812-6655-4263",
      "+62 856-2420-5868",
    ]);
  });

  it("PLN Nusantara Power memiliki 5 lokasi", () => {
    const pln = clients.find((c) => c.name === "PLN Nusantara Power");
    expect(pln?.sites).toHaveLength(5);
  });

  it("membaca dimensi PNG logo klien & partner serta menskalakan proporsional", () => {
    const dims = readPublicImageDimensions("/logos/clients/santosa-hospital.png");
    expect(dims).toEqual({ width: 700, height: 97 });

    const enrichedClients = withLogoDimensions(clients);
    const enrichedPartners = withLogoDimensions(technologyPartners);
    expect(enrichedClients.every((c) => c.width && c.height)).toBe(true);
    expect(enrichedPartners.every((p) => p.width && p.height)).toBe(true);

    const style = getProportionalLogoStyle(dims?.width, dims?.height) as Record<string, string>;
    expect(style["--logo-w-sm"]).toBe("140px");
    expect(style["--logo-w-md"]).toBe("168px");
  });
});

describe("toTelHref", () => {
  it("mengubah nomor tampilan menjadi tautan tel:", () => {
    expect(toTelHref(company.contact.phone)).toBe("tel:+6282120022242");
    expect(toTelHref("+62 22 5441 8755")).toBe("tel:+622254418755");
  });

  it("menolak nomor tidak valid", () => {
    expect(() => toTelHref("call us")).toThrow();
  });
});

describe("toMailHref", () => {
  it("membuat tautan mailto:", () => {
    expect(toMailHref("a@b.co")).toBe("mailto:a@b.co");
  });
});

describe("splitHeroLines", () => {
  it("memecah tagline menjadi tiga baris hero", () => {
    expect(splitHeroLines(company.tagline)).toEqual(["ICT Solutions", "& Systems", "Integration"]);
  });
});
