import checks from "@/supabase/migration-checks.json";
import type { Q } from "./types";

export const MIGRATION_CHECKS = checks.migrations as [file: string, sql: string][];

/** Nombres de las migraciones que faltan en la base de datos, en orden. Solo lee el catálogo. */
export async function missingMigrations(q: Q): Promise<string[]> {
  const missing: string[] = [];
  for (const [file, sql] of MIGRATION_CHECKS) {
    const [row] = await q<{ ok: boolean }>(sql);
    if (!row?.ok) missing.push(file);
  }
  return missing;
}
