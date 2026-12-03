import { afterEach, describe, expect, it } from "vitest";
import { parseServerEnv } from "@/lib/env";
import { isPortalEnabled } from "@/lib/portal/feature";

const valid = {
  DATABASE_URL: "postgres://user:pass@localhost:5432/itcomnet",
  BETTER_AUTH_SECRET: "x".repeat(32),
  BETTER_AUTH_URL: "http://localhost:3000",
};

describe("parseServerEnv", () => {
  it("menerima environment lengkap", () => {
    expect(parseServerEnv(valid)).toEqual(valid);
  });

  it("menolak secret pendek tanpa membocorkan nilainya", () => {
    const secret = "short-secret-value";
    let message = "";
    try {
      parseServerEnv({ ...valid, BETTER_AUTH_SECRET: secret });
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toContain("BETTER_AUTH_SECRET");
    expect(message).not.toContain(secret);
  });

  it("menolak DATABASE_URL non-PostgreSQL", () => {
    expect(() => parseServerEnv({ ...valid, DATABASE_URL: "mysql://localhost/db" })).toThrow(
      /DATABASE_URL/,
    );
  });

  it("menolak variabel yang hilang", () => {
    expect(() => parseServerEnv({})).toThrow(/DATABASE_URL/);
  });
});

describe("isPortalEnabled", () => {
  const originalValue = process.env.ENABLE_PORTAL;

  afterEach(() => {
    if (originalValue === undefined) {
      delete process.env.ENABLE_PORTAL;
    } else {
      process.env.ENABLE_PORTAL = originalValue;
    }
  });

  it("bernilai false saat unset atau false", () => {
    delete process.env.ENABLE_PORTAL;
    expect(isPortalEnabled()).toBe(false);

    process.env.ENABLE_PORTAL = "false";
    expect(isPortalEnabled()).toBe(false);
  });

  it("bernilai true hanya saat ENABLE_PORTAL=true", () => {
    process.env.ENABLE_PORTAL = "true";
    expect(isPortalEnabled()).toBe(true);

    process.env.ENABLE_PORTAL = " TRUE ";
    expect(isPortalEnabled()).toBe(true);
  });
});
