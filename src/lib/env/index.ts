import { z } from "zod";

/**
 * Variabel lingkungan server. Dibaca malas (lazy) agar halaman publik bisa
 * di-build tanpa database; auth/db (Fase 3) memanggil getServerEnv().
 * Jangan pernah mencatat nilai hasil parse ke log.
 */
export const serverEnvSchema = z.object({
  DATABASE_URL: z.url().refine((value) => /^postgres(ql)?:\/\//.test(value), {
    message: "DATABASE_URL harus berupa URL PostgreSQL",
  }),
  BETTER_AUTH_SECRET: z.string().min(32, "BETTER_AUTH_SECRET minimal 32 karakter"),
  BETTER_AUTH_URL: z.url(),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cached: ServerEnv | undefined;

export function parseServerEnv(source: Record<string, string | undefined>): ServerEnv {
  const result = serverEnvSchema.safeParse(source);
  if (!result.success) {
    // Hanya nama variabel yang disebut, tidak pernah nilainya.
    const names = result.error.issues.map((issue) => issue.path.join(".")).join(", ");
    throw new Error(`Environment tidak valid: ${names}`);
  }
  return result.data;
}

export function getServerEnv(): ServerEnv {
  cached ??= parseServerEnv(process.env);
  return cached;
}
