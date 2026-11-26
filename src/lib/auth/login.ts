import { z } from "zod";
import { loginCopy } from "@/content/pages";

/** Validasi input formulir login (AGENTS.md §7). */
export const loginSchema = z.object({
  email: z.string().trim().email(loginCopy.errors.invalidEmail),
  password: z.string().min(1, loginCopy.errors.passwordRequired),
});

export type LoginInput = z.infer<typeof loginSchema>;

/**
 * Parameter redirect hanya boleh menuju path internal di bawah /portal (BUILD_PLAN §3.5).
 * Menolak URL eksternal, protocol-relative ("//"), maupun path di luar /portal.
 */
export function safePortalRedirect(raw?: string | null): string {
  if (!raw) return "/portal";
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/portal") || trimmed.startsWith("//")) return "/portal";
  if (trimmed !== "/portal" && !trimmed.startsWith("/portal/") && !trimmed.startsWith("/portal?")) {
    return "/portal";
  }
  return trimmed;
}
