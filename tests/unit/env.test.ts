import { describe, expect, it } from "vitest";
import { parseServerEnv } from "@/lib/env";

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
