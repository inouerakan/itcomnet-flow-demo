import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { duration, staggerEach } from "@/lib/gsap/tokens";
import { colorTokens } from "@/lib/tokens";

const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");

const kebab = (name: string) => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

describe("token warna", () => {
  it.each(Object.entries(colorTokens))("%s sama di globals.css dan lib/tokens.ts", (name, hex) => {
    expect(css).toContain(`--color-${kebab(name)}: ${hex};`);
  });
});

describe("token motion", () => {
  it("durasi CSS sama dengan token GSAP", () => {
    expect(css).toContain(`--dur-fast: ${duration.fast * 1000}ms;`);
    expect(css).toContain(`--dur-base: ${duration.base * 1000}ms;`);
    expect(css).toContain(`--dur-slow: ${duration.slow * 1000}ms;`);
  });

  it("stagger total tidak melebihi 0.6s", () => {
    expect(staggerEach(1)).toBe(0);
    expect(staggerEach(5)).toBe(0.06);
    expect(staggerEach(35) * 34).toBeLessThanOrEqual(0.6 + 1e-9);
  });
});

describe("komponen tanpa hex lepas", () => {
  it("tidak ada warna hex di src/components dan src/app (kecuali globals.css)", async () => {
    const { globSync } = await import("node:fs");
    const files = globSync("src/{components,app}/**/*.tsx", { cwd: process.cwd() });
    const offenders = files.filter((file) =>
      /#[0-9a-fA-F]{3,8}\b/.test(readFileSync(join(process.cwd(), file), "utf8")),
    );
    expect(offenders).toEqual([]);
  });
});
