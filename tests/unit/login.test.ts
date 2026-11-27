import { describe, expect, it } from "vitest";
import { loginSchema, safePortalRedirect } from "@/lib/auth/login";

describe("loginSchema", () => {
  it("menerima email valid dan kata sandi terisi", () => {
    const result = loginSchema.safeParse({
      email: "staff@indohadetama.co.id",
      password: "example-password",
    });
    expect(result.success).toBe(true);
  });

  it("menolak email tidak valid", () => {
    const result = loginSchema.safeParse({
      email: "bukan-email",
      password: "example-password",
    });
    expect(result.success).toBe(false);
  });

  it("menolak kata sandi kosong", () => {
    const result = loginSchema.safeParse({
      email: "staff@indohadetama.co.id",
      password: "",
    });
    expect(result.success).toBe(false);
  });
});

describe("safePortalRedirect", () => {
  it("default ke /portal", () => {
    expect(safePortalRedirect(undefined)).toBe("/portal");
    expect(safePortalRedirect("")).toBe("/portal");
  });

  it("menerima path internal di bawah /portal", () => {
    expect(safePortalRedirect("/portal")).toBe("/portal");
    expect(safePortalRedirect("/portal/users")).toBe("/portal/users");
    expect(safePortalRedirect("/portal?tab=security")).toBe("/portal?tab=security");
  });

  it("menolak domain eksternal dan path di luar /portal (AGENTS.md §7)", () => {
    expect(safePortalRedirect("https://evil.example/portal")).toBe("/portal");
    expect(safePortalRedirect("//evil.example/portal")).toBe("/portal");
    expect(safePortalRedirect("/portal-fake")).toBe("/portal");
    expect(safePortalRedirect("/about")).toBe("/portal");
  });
});
